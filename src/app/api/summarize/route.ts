import { NextRequest, NextResponse } from "next/server";
import { SummarizeRequestSchema, SummaryResponseSchema } from "@/lib/schemas";
import { buildSummaryPrompt } from "@/lib/prompts";
import { generateTextWithGemini } from "@/lib/gemini";
import { generateTextWithGroq, isGroqConfigured } from "@/lib/groq";
import { bannerTemplates } from "@/lib/bannerTemplates";
import { verifyBannerTranslation } from "@/lib/bannerCheck";
import { verifyLanguageScript } from "@/lib/langcheck";
import languages from "@/lib/languages.json";
import guidanceConfig from "@/lib/guidance.config.json";
import type { LanguageEntry, Level } from "@/lib/types";

export const maxDuration = 60;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  fallbackMsg: string
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(fallbackMsg)), ms)
    ),
  ]);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = SummarizeRequestSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: validated.error.issues },
        { status: 400 }
      );
    }

    const { report, guidance, languageCode, country } = validated.data;

    // Find language
    const langEntry = (languages as LanguageEntry[]).find(
      (l) => l.code === languageCode
    );
    const langName = langEntry ? langEntry.englishName : "English";

    // Prepare banner template with timeframe and emergency number
    const level = guidance.level as Level;
    const template = bannerTemplates[level];
    const emergencyNumber =
      guidanceConfig.emergency.numbers[
        country as keyof typeof guidanceConfig.emergency.numbers
      ] || "112";

    const timeframe =
      guidanceConfig.timeframes[
        `level${level}` as keyof typeof guidanceConfig.timeframes
      ] || "soon";

    const preparedTemplate = {
      headline: template.headline,
      doctorVisit: template.doctorVisit,
      meaning: template.meaning,
      steps: template.steps.map((s) =>
        s
          .replace("{{emergency_number}}", emergencyNumber)
          .replace(`{{level${level}_timeframe}}`, timeframe)
      ),
      symptomsTitle: template.symptomsTitle,
      symptoms: template.symptoms,
      footer: template.footer,
    };

    const systemPrompt = buildSummaryPrompt(langName, languageCode);

    const userPayload = {
      tests: report.tests.map((t) => ({
        name: t.name,
        value: t.value !== null ? t.value : t.result_text,
        unit: t.unit,
        ref_low: t.ref_low,
        ref_high: t.ref_high,
        status: t.status,
      })),
      narratives: report.narratives?.map((n) => ({
        modality: n.modality,
        section: n.section,
        assessment: n.assessment,
        text: n.text,
      })),
      cultures: report.cultures?.map((c) => ({
        specimen: c.specimen,
        growth: c.growth,
        organism: c.organism,
      })),
      guidance: {
        level: guidance.level,
        levelName: guidance.levelName,
        triggers: guidance.triggers,
        unassessed: guidance.unassessed,
      },
      bannerTemplate: preparedTemplate,
    };

    const userPrompt = `Here is the laboratory report data and guidance. Generate the translated banner, plain-language patient summary, doctor questions, and lifestyle pointers strictly in ${langName} (${languageCode}):\n\n${JSON.stringify(
      userPayload
    )}`;

    // Attempt generation with Groq LPU (or Gemini fallback) protected by a 10s ceiling
    let summaryData: unknown = null;
    let attempts = 0;

    while (attempts < 2) {
      attempts++;
      let rawResponse = "";

      // Try Groq LPU first if configured, with failover to Gemini
      if (isGroqConfigured()) {
        try {
          rawResponse = await withTimeout(
            generateTextWithGroq(systemPrompt, userPrompt),
            10000,
            "Groq inference timeout"
          );
        } catch (groqErr) {
          console.warn("Groq summarization failed or timed out, falling back to Gemini:", groqErr);
          try {
            rawResponse = await withTimeout(
              generateTextWithGemini(systemPrompt, userPrompt),
              10000,
              "Gemini inference timeout"
            );
          } catch (geminiErr) {
            console.warn("Gemini fallback also failed:", geminiErr);
            break; // Stop and serve prepared template immediately
          }
        }
      } else {
        try {
          rawResponse = await withTimeout(
            generateTextWithGemini(systemPrompt, userPrompt),
            12000,
            "Gemini inference timeout"
          );
        } catch (geminiErr) {
          console.warn("Gemini summarization failed:", geminiErr);
          break;
        }
      }

      try {
        const parsed = JSON.parse(rawResponse);
        const validatedSummary = SummaryResponseSchema.safeParse(parsed);

        if (validatedSummary.success) {
          const candidate = validatedSummary.data;

          // Check banner translation integrity
          const bannerCheck = verifyBannerTranslation(
            candidate.banner,
            level,
            emergencyNumber
          );

          // Check language script
          const scriptCheck = verifyLanguageScript(
            candidate.summary,
            languageCode
          );

          if (bannerCheck.isValid && scriptCheck) {
            summaryData = candidate;
            break;
          } else {
            console.warn(
              `Attempt ${attempts} failed validation for ${languageCode}: bannerValid=${bannerCheck.isValid} (${bannerCheck.errors.join(", ")}), scriptValid=${scriptCheck}`
            );
          }
        }
      } catch (e) {
        console.warn(`Summary parse attempt ${attempts} failed:`, e);
      }
    }

    if (!summaryData) {
      // Graceful fallback to English template banner if translation failed
      return NextResponse.json({
        banner: preparedTemplate,
        summary:
          "All tests have been evaluated according to standard clinical ranges. Please consult your physician with this report for full medical diagnosis.",
        doctor_questions: [
          "What do these results mean for my overall health?",
          "Do any of these values require further follow-up or retesting?",
          "Are there any dietary or daily lifestyle changes you recommend?",
        ],
        lifestyle_tips: [
          "Stay hydrated and maintain regular sleep patterns.",
          "Keep an updated list of your current medications for your doctor.",
        ],
        ui_labels: {
          play: "Play",
          pause: "Pause",
          summaryTitle: "Summary",
          doctorQuestionsTitle: "Questions for your doctor",
          disclaimer:
            "This app explains your report. It does not diagnose. A doctor must confirm.",
        },
        languageCode,
        fallback: true,
      });
    }

    return NextResponse.json({
      ...(summaryData as object),
      languageCode,
    });
  } catch (err: unknown) {
    console.error("Summarize error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to generate summary";
    return NextResponse.json(
      { error: "SUMMARIZE_FAILED", message },
      { status: 500 }
    );
  }
}

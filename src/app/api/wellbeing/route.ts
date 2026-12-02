import { NextRequest, NextResponse } from "next/server";
import { buildWellbeingBase, checkAllergenMatch, expandAllergies } from "@/lib/wellbeing/engine";
import { generateTextWithGroq, isGroqConfigured } from "@/lib/groq";
import { generateTextWithGemini } from "@/lib/gemini";
import languages from "@/lib/languages.json";
import type { ExtractedReport, GuidanceResult, LanguageEntry } from "@/lib/types";

export const maxDuration = 45;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      report,
      guidance,
      allergies = [],
      customAllergies = [],
      languageCode = "en-IN",
    } = body as {
      report: ExtractedReport;
      guidance: GuidanceResult;
      allergies: string[];
      customAllergies: string[];
      languageCode: string;
    };

    if (!report || !guidance) {
      return NextResponse.json(
        { error: "MISSING_REPORT", message: "Report and guidance are required." },
        { status: 400 }
      );
    }

    // Step 1-3: Deterministic rules, safety gates, and hard allergen exclusion
    const basePlan = buildWellbeingBase(report, guidance, allergies, customAllergies);

    // If emergency, narrative-only, or specialist-guided, return immediately without AI food generation
    if (
      basePlan.safetyGate === "LEVEL_4_EMERGENCY" ||
      basePlan.safetyGate === "NARRATIVE_ONLY"
    ) {
      return NextResponse.json({
        ...basePlan,
        sampleDay: null,
        wellbeingHabits: [],
        languageCode,
      });
    }

    const langEntry = (languages as LanguageEntry[]).find((l) => l.code === languageCode);
    const langName = langEntry ? langEntry.englishName : "English";

    // Build compact allowed pool for LLM
    const allowedFoodIds = new Set<string>();
    const allowedFoodsList: { id: string; name: string; category: string; group: "eat_more" | "limit"; why: string }[] = [];

    for (const cat of ["fruits", "vegetables", "grains_proteins", "hydration"] as const) {
      for (const f of basePlan.allowedEatMore[cat].slice(0, 5)) {
        allowedFoodIds.add(f.id);
        allowedFoodsList.push({ id: f.id, name: f.name, category: cat, group: "eat_more", why: f.why });
      }
      for (const f of basePlan.allowedLimit[cat].slice(0, 4)) {
        allowedFoodIds.add(f.id);
        allowedFoodsList.push({ id: f.id, name: f.name, category: cat, group: "limit", why: f.why });
      }
    }

    const allowedExerciseIds = new Set(basePlan.allowedExercises.map((e) => e.id));

    // Step 4: LLM localises wording & composes Sample Day strictly from allowed IDs
    const systemPrompt = `You are a careful health-literacy assistant.
OUTPUT LANGUAGE: ${langName} (${languageCode}). Write all user-facing text in ${langName}.
STRICT RULES:
1. You MUST ONLY use food IDs from the provided allowedFoods list and exercise IDs from allowedExercises. NEVER invent or add any food, ingredient, or exercise outside those lists.
2. In localizedFoods, translate every food name into ${langName} (${languageCode}) native script (e.g. native common name, NOT English).
3. Never give supplement doses, calorie targets, or medicine advice.
3. Return ONLY valid JSON:
{
  "localizedFoods": { "<food_id>": { "name": string, "why": string } },
  "localizedLabels": {
    "eatMore": string,
    "limit": string,
    "fruits": string,
    "vegetables": string,
    "grains_proteins": string,
    "hydration": string
  },
  "sampleDay": {
    "breakfast": string,
    "midMorning": string,
    "lunch": string,
    "eveningSnack": string,
    "dinner": string
  },
  "wellbeingHabits": string[]
}`;

    const userPrompt = JSON.stringify({
      safetyGate: basePlan.safetyGate,
      focusAreas: basePlan.focusAreas,
      allowedFoods: allowedFoodsList,
      allowedExercises: basePlan.allowedExercises.map((e) => ({ id: e.id, name: e.name })),
    });

    let sampleDay: Record<string, string> | null = null;
    let localizedFoods: Record<string, { name: string; why: string }> = {};
    let localizedLabels: Record<string, string> = {};
    let wellbeingHabits: string[] = [
      "Aim for 7–8 hours of regular sleep each night.",
      "Stay hydrated with plain water throughout the day.",
      "Manage daily stress with light breathing or quiet breaks.",
      "Avoid tobacco and limit alcohol.",
      "Keep up with regular doctor check-ups.",
    ];

    const { expandedIds, customTerms } = expandAllergies(allergies, customAllergies);

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        let raw = "";
        if (isGroqConfigured()) {
          raw = await generateTextWithGroq(systemPrompt, userPrompt);
        } else {
          raw = await generateTextWithGemini(systemPrompt, userPrompt);
        }

        const parsed = JSON.parse(raw) as {
          localizedFoods?: Record<string, { name: string; why: string }>;
          localizedLabels?: Record<string, string>;
          sampleDay?: Record<string, string>;
          wellbeingHabits?: string[];
        };

        if (parsed.localizedFoods) {
          localizedFoods = parsed.localizedFoods;
        }
        if (parsed.localizedLabels) {
          localizedLabels = parsed.localizedLabels;
        }

        // Server-side allergen re-validation on AI-generated sampleDay text
        if (parsed.sampleDay) {
          const combinedSample = Object.values(parsed.sampleDay).join(" ");
          const violation = checkAllergenMatch(
            { name: combinedSample, ingredientKeywords: [combinedSample] },
            expandedIds,
            customTerms
          );
          if (violation) {
            console.warn(`Wellbeing AI allergen violation on attempt ${attempt}: ${violation}`);
            continue; // Retry once
          }
          sampleDay = parsed.sampleDay;
        }
        if (Array.isArray(parsed.wellbeingHabits) && parsed.wellbeingHabits.length > 0) {
          wellbeingHabits = parsed.wellbeingHabits.slice(0, 5);
        }
        break;
      } catch (err) {
        console.warn(`Wellbeing AI attempt ${attempt} failed:`, err);
      }
    }

    // Code-built fallback Sample Day if AI failed or violated allergens
    if (!sampleDay && basePlan.safetyGate !== "SPECIALIST_GUIDED_DIET") {
      const eatFruits = basePlan.allowedEatMore.fruits.map((f) => f.name).slice(0, 2).join(" or ") || "fresh seasonal fruit";
      const eatVeg = basePlan.allowedEatMore.vegetables.map((f) => f.name).slice(0, 2).join(" with ") || "steamed vegetables";
      const eatGrain = basePlan.allowedEatMore.grains_proteins.map((f) => f.name).slice(0, 2).join(" and ") || "whole grains";
      const eatHydration = basePlan.allowedEatMore.hydration[0]?.name || "plain water";

      sampleDay = {
        breakfast: `${eatGrain} with ${eatHydration}.`,
        midMorning: `${eatFruits}.`,
        lunch: `${eatVeg} paired with ${eatGrain}.`,
        eveningSnack: `${eatHydration} and a small portion of ${eatFruits}.`,
        dinner: `Light meal of ${eatVeg} and ${eatGrain}.`,
      };
    }

    return NextResponse.json({
      ...basePlan,
      allowedFoodIds: Array.from(allowedFoodIds),
      allowedExerciseIds: Array.from(allowedExerciseIds),
      localizedFoods,
      localizedLabels,
      sampleDay,
      wellbeingHabits,
      languageCode,
    });
  } catch (err) {
    console.error("Wellbeing route error:", err);
    return NextResponse.json(
      { error: "WELLBEING_FAILED", message: "Could not generate diet and wellbeing plan." },
      { status: 500 }
    );
  }
}

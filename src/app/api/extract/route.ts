import { NextRequest, NextResponse } from "next/server";
import { EXTRACTION_SYSTEM_PROMPT } from "@/lib/prompts";
import { extractWithGemini } from "@/lib/gemini";
import { extractWithGroqVision, isGroqConfigured } from "@/lib/groq";
import { ExtractionResponseSchema, ExtractionErrorSchema } from "@/lib/schemas";
import { computeTestStatus } from "@/lib/flags";
import { matchCatalogTest } from "@/lib/catalog";
import { performQualityChecks } from "@/lib/completeness";
import { computeGuidance } from "@/lib/guidance";
import type { ExtractedReport, ExtractedTest } from "@/lib/types";

export const maxDuration = 60; // Allow sufficient time for vision extraction

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided. Please upload a lab report." },
        { status: 400 }
      );
    }

    // Size check (10MB default)
    const maxMb = Number(process.env.MAX_FILE_SIZE_MB || 10);
    if (file.size > maxMb * 1024 * 1024) {
      return NextResponse.json(
        { error: `File size exceeds the ${maxMb}MB limit.` },
        { status: 400 }
      );
    }

    // MIME type check
    const validMimes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];
    if (!validMimes.includes(file.type)) {
      return NextResponse.json(
        {
          error:
            "Invalid file format. Please upload a PDF, JPG, PNG or WebP file.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    // Extract with Groq Vision (for images) or Gemini Vision (for PDF / fallback)
    let rawJson = "";
    const isImage = file.type.startsWith("image/");

    if (isImage && isGroqConfigured()) {
      try {
        rawJson = await extractWithGroqVision(
          fileBuffer,
          file.type,
          EXTRACTION_SYSTEM_PROMPT
        );
      } catch (groqErr) {
        console.warn("Groq Vision extraction failed, falling back to Gemini:", groqErr);
        rawJson = await extractWithGemini(
          fileBuffer,
          file.type,
          EXTRACTION_SYSTEM_PROMPT
        );
      }
    } else {
      rawJson = await extractWithGemini(
        fileBuffer,
        file.type,
        EXTRACTION_SYSTEM_PROMPT
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return NextResponse.json(
        { error: "UNREADABLE", message: "Failed to parse model response" },
        { status: 422 }
      );
    }

    // Check if error response returned from prompt
    const errorCheck = ExtractionErrorSchema.safeParse(parsed);
    if (errorCheck.success) {
      return NextResponse.json(
        {
          error: errorCheck.data.error,
          message:
            errorCheck.data.error === "NOT_A_TEST_REPORT"
              ? "The uploaded file does not appear to be a medical test report."
              : "The report is too blurry or unreadable. Please upload a clearer photo.",
        },
        { status: 422 }
      );
    }

    // Validate structured output
    const validated = ExtractionResponseSchema.safeParse(parsed);
    if (!validated.success) {
      return NextResponse.json(
        {
          error: "SCHEMA_VALIDATION_ERROR",
          details: validated.error.issues,
        },
        { status: 422 }
      );
    }

    const data = validated.data;

    // Match catalog and compute status in code for each test
    const processedTests: ExtractedTest[] = data.tests.map((t) => {
      const catalogEntry = matchCatalogTest(t.name);

      const status = computeTestStatus({
        result_type: t.result_type,
        value: t.value ?? null,
        result_text: t.result_text ?? null,
        ref_low: t.ref_low ?? null,
        ref_high: t.ref_high ?? null,
        ref_text: t.ref_text ?? null,
        unreadable: t.unreadable ?? false,
      });

      return {
        name: catalogEntry ? catalogEntry.displayName : t.name,
        canonical_key: catalogEntry?.key ?? null,
        panel: t.panel || catalogEntry?.panels[0] || null,
        result_type: t.result_type,
        value: t.value ?? null,
        result_text: t.result_text ?? null,
        unit: t.unit ?? null,
        ref_low: t.ref_low ?? null,
        ref_high: t.ref_high ?? null,
        ref_text: t.ref_text ?? null,
        bands: t.bands ?? null,
        printed_flag: t.printed_flag ?? null,
        unreadable: t.unreadable ?? false,
        status,
      };
    });

    // Run completeness and physiological sanity bounds checks
    const qualityResult = performQualityChecks(processedTests, data.rows_seen);

    // Compute deterministic clinical guidance level (0–4)
    const guidance = computeGuidance({
      report_type: data.report_type,
      report_category: data.report_category ?? null,
      report_date: data.report_date ?? null,
      lab_name: data.lab_name ?? null,
      report_language: data.report_language,
      page_count: data.page_count,
      rows_seen: data.rows_seen,
      tests: processedTests,
      narratives: data.narratives.map((n) => ({
        modality: n.modality ?? null,
        section: n.section,
        text: n.text,
        assessment: n.assessment,
        supporting_quote: n.supporting_quote ?? null,
        critical_stated: n.critical_stated ?? false,
      })),
      cultures: data.cultures.map((c) => ({
        specimen: c.specimen,
        growth: c.growth,
        organism: c.organism ?? null,
        colony_count: c.colony_count ?? null,
        susceptibility: c.susceptibility,
      })),
      catalogVersion: "0.1-seed",
      promptVersion: "0.1",
    });

    const report: ExtractedReport = {
      report_type: data.report_type,
      report_category: data.report_category ?? null,
      report_date: data.report_date ?? null,
      lab_name: data.lab_name ?? null,
      report_language: data.report_language,
      page_count: data.page_count,
      rows_seen: data.rows_seen,
      tests: processedTests,
      narratives: data.narratives.map((n) => ({
        modality: n.modality ?? null,
        section: n.section,
        text: n.text,
        assessment: n.assessment,
        supporting_quote: n.supporting_quote ?? null,
        critical_stated: n.critical_stated ?? false,
      })),
      cultures: data.cultures.map((c) => ({
        specimen: c.specimen,
        growth: c.growth,
        organism: c.organism ?? null,
        colony_count: c.colony_count ?? null,
        susceptibility: c.susceptibility,
      })),
      catalogVersion: "0.1-seed",
      promptVersion: "0.1",
    };

    return NextResponse.json({ report, guidance, qualityResult });
  } catch (err: unknown) {
    console.error("Extraction error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to extract report data";
    return NextResponse.json(
      { error: "EXTRACTION_FAILED", message },
      { status: 500 }
    );
  }
}

import { z } from "zod";

// ===========================
// Extraction schema (validates LLM output)
// ===========================

const BandSchema = z.object({
  label: z.string(),
  low: z.number().nullable(),
  high: z.number().nullable(),
});

const ExtractedTestSchema = z.object({
  name: z.string(),
  panel: z.string().nullable().optional().default(null),
  result_type: z.enum([
    "NUMERIC_RANGE",
    "NUMERIC_BANDS",
    "QUALITATIVE",
    "TITER_RATIO",
    "MICROSCOPY_COUNT",
    "TRACING_PHYSIOLOGY",
    "MOLECULAR_GENETIC",
    "OTHER",
  ]),
  value: z.number().nullable().optional().default(null),
  result_text: z.string().nullable().optional().default(null),
  unit: z.string().nullable().optional().default(null),
  ref_low: z.number().nullable().optional().default(null),
  ref_high: z.number().nullable().optional().default(null),
  ref_text: z.string().nullable().optional().default(null),
  bands: z.array(BandSchema).nullable().optional().default(null),
  printed_flag: z
    .enum(["H", "L", "critical"])
    .nullable()
    .optional()
    .default(null),
  unreadable: z.boolean().optional().default(false),
  status: z
    .enum(["LOW", "NORMAL", "HIGH", "ABNORMAL", "NO_RANGE", "UNREADABLE"])
    .optional()
    .default("NORMAL"),
});

const NarrativeSchema = z.object({
  modality: z.string().nullable().optional().default(null),
  section: z.string(),
  text: z.string(),
  assessment: z.enum(["NORMAL", "ABNORMAL", "UNCLEAR"]),
  supporting_quote: z.string().nullable().optional().default(null),
  critical_stated: z.boolean().optional().default(false),
});

const SusceptibilitySchema = z.object({
  antibiotic: z.string(),
  result: z.enum(["S", "I", "R"]),
});

const CultureSchema = z.object({
  specimen: z.string(),
  growth: z.string(),
  organism: z.string().nullable().optional().default(null),
  colony_count: z.string().nullable().optional().default(null),
  susceptibility: z.array(SusceptibilitySchema).optional().default([]),
});

export const ExtractionResponseSchema = z.object({
  report_type: z.string(),
  report_category: z.string().nullable().optional().default(null),
  report_date: z.string().nullable().optional().default(null),
  lab_name: z.string().nullable().optional().default(null),
  report_language: z.string().optional().default("en"),
  page_count: z.number().optional().default(1),
  rows_seen: z.number().optional().default(0),
  tests: z.array(ExtractedTestSchema).default([]),
  narratives: z.array(NarrativeSchema).optional().default([]),
  cultures: z.array(CultureSchema).optional().default([]),
});

export const ExtractionErrorSchema = z.object({
  error: z.enum(["NOT_A_TEST_REPORT", "UNREADABLE"]),
});

// ===========================
// Summary response schema
// ===========================

export const BannerTranslationSchema = z.object({
  headline: z.string(),
  doctorVisit: z.string(),
  meaning: z.string(),
  steps: z.array(z.string()),
  symptomsTitle: z.string().optional().default(""),
  symptoms: z.array(z.string()).optional().default([]),
  unassessedTitle: z.string().optional().default(""),
  footer: z.string(),
});

export const SummaryResponseSchema = z.object({
  banner: BannerTranslationSchema,
  summary: z.string(),
  doctor_questions: z.array(z.string()),
  lifestyle_tips: z.array(z.string()).optional().default([]),
  ui_labels: z
    .object({
      play: z.string().optional().default("Play"),
      pause: z.string().optional().default("Pause"),
      summaryTitle: z.string().optional().default("Summary"),
      doctorQuestionsTitle: z
        .string()
        .optional()
        .default("Questions for your doctor"),
      disclaimer: z.string().optional().default(
        "This app explains your report. It does not diagnose. A doctor must confirm."
      ),
      tabTriggers: z.string().optional().default("Triggers & What to Do"),
      tabDoctor: z.string().optional().default("Questions for Doctor"),
      tabTable: z.string().optional().default("Complete Lab Table"),
      tabDoctorVisit: z.string().optional().default("Doctor Visit"),
      tabWellbeing: z.string().optional().default("Diet & Wellbeing"),
      wellbeingTitle: z.string().optional().default("Your Diet & Wellbeing Plan"),
      allergyTitle: z.string().optional().default("If you have any allergy, please select"),
      recommendedSpecialistTitle: z.string().optional().default("Recommended Specialist"),
    })
    .optional()
    .default({
      play: "Play",
      pause: "Pause",
      summaryTitle: "Summary",
      doctorQuestionsTitle: "Questions for your doctor",
      disclaimer:
        "This app explains your report. It does not diagnose. A doctor must confirm.",
      tabTriggers: "Triggers & What to Do",
      tabDoctor: "Questions for Doctor",
      tabTable: "Complete Lab Table",
      tabDoctorVisit: "Doctor Visit",
      tabWellbeing: "Diet & Wellbeing",
      wellbeingTitle: "Your Diet & Wellbeing Plan",
      allergyTitle: "If you have any allergy, please select",
      recommendedSpecialistTitle: "Recommended Specialist",
    }),
});

// ===========================
// API request schemas
// ===========================

export const SummarizeRequestSchema = z.object({
  report: ExtractionResponseSchema,
  guidance: z.object({
    level: z.number().min(0).max(4),
    levelName: z.string(),
    triggers: z.array(
      z.object({
        test: z.string(),
        value: z.union([z.number(), z.string()]).nullable(),
        unit: z.string().nullable(),
        status: z.string(),
        level: z.number(),
        deviationPct: z.number().nullable(),
        reason: z.string(),
      })
    ),
    unassessed: z.array(
      z.object({ test: z.string(), reason: z.string() })
    ),
    ruleSetVersion: z.string(),
  }),
  languageCode: z.string(),
  country: z.string().optional().default("IN"),
});

export const SpeakRequestSchema = z.object({
  text: z.string().min(1),
  languageCode: z.string(),
});

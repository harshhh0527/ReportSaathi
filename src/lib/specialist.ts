import type { ExtractedReport, GuidanceResult } from "./types";

export interface SpecialistRecommendation {
  primarySpecialty: string;
  secondarySpecialty: string;
  reason: string;
}

const SPECIALTY_RULES: {
  keywords: string[];
  specialty: string;
  secondary: string;
}[] = [
  {
    keywords: ["troponin", "ck-mb", "bnp", "nt-probnp", "ecg", "echo", "cardiac", "cholesterol", "ldl", "triglyceride"],
    specialty: "Cardiologist",
    secondary: "General Physician",
  },
  {
    keywords: ["glucose", "hba1c", "insulin", "tsh", "t3", "t4", "thyroid", "vitamin d", "calcium", "parathyroid"],
    specialty: "Endocrinologist",
    secondary: "General Physician",
  },
  {
    keywords: ["platelet", "hemoglobin", "hb", "wbc", "rbc", "ferritin", "iron", "b12", "esr", "pt", "inr", "aptt"],
    specialty: "Hematologist",
    secondary: "General Physician",
  },
  {
    keywords: ["creatinine", "urea", "bun", "egfr", "uric acid", "sodium", "potassium", "microalbumin"],
    specialty: "Nephrologist",
    secondary: "General Physician",
  },
  {
    keywords: ["bilirubin", "sgpt", "sgot", "alt", "ast", "alp", "ggt", "albumin", "amylase", "lipase", "liver"],
    specialty: "Hepatologist / Gastroenterologist",
    secondary: "General Physician",
  },
  {
    keywords: ["eye", "vision", "ophthalm", "retina", "glaucoma", "cataract", "oct", "iop", "fundus", "cornea"],
    specialty: "Ophthalmologist",
    secondary: "Optometrist / General Physician",
  },
  {
    keywords: ["urine", "pus cell", "culture", "uti"],
    specialty: "Urologist",
    secondary: "General Physician",
  },
];

/**
 * Deterministically maps abnormal report triggers and category to the most relevant medical specialist.
 */
export function recommendSpecialist(
  report: ExtractedReport,
  guidance: GuidanceResult
): SpecialistRecommendation {
  const triggerNames = guidance.triggers.map((t) => t.test.toLowerCase());
  const combinedText = [
    ...triggerNames,
    report.report_type.toLowerCase(),
    (report.report_category || "").toLowerCase(),
  ].join(" ");

  for (const rule of SPECIALTY_RULES) {
    const matched = rule.keywords.find((kw) => combinedText.includes(kw));
    if (matched) {
      const triggerList = guidance.triggers
        .slice(0, 2)
        .map((t) => t.test)
        .join(", ");
      return {
        primarySpecialty: rule.specialty,
        secondarySpecialty: rule.secondary,
        reason: triggerList
          ? `Recommended based on findings in: ${triggerList}.`
          : `Recommended based on your ${report.report_type}.`,
      };
    }
  }

  return {
    primarySpecialty: "General Physician",
    secondarySpecialty: "Internal Medicine Specialist",
    reason:
      guidance.triggers.length > 0
        ? `A General Physician can evaluate your ${guidance.triggers[0].test} and overall report.`
        : "Recommended for a complete review of your laboratory report.",
  };
}

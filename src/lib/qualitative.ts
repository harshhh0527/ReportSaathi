import type { Level } from "./types";
import guidanceConfig from "./guidance.config.json";

export interface QualitativeEvaluation {
  level: Level;
  isAbnormal: boolean;
  isUnassessed: boolean;
  reason: string;
}

/**
 * Normalizes and evaluates qualitative lab results (HIV, Dengue, Urine Protein, etc.)
 * Strictly based on printed references and configurable thresholds.
 */
export function evaluateQualitativeResult(
  resultText: string | null,
  refText: string | null,
  qualitativeNormal: string | null
): QualitativeEvaluation {
  if (!resultText) {
    return {
      level: guidanceConfig.thresholds.unassessedMinLevel as Level,
      isAbnormal: false,
      isUnassessed: true,
      reason: "No result text found",
    };
  }

  const res = resultText.trim().toLowerCase();
  const ref = (refText || qualitativeNormal || "").trim().toLowerCase();

  // Negative terms
  const negativeTerms = [
    "negative",
    "non-reactive",
    "non reactive",
    "not detected",
    "absent",
    "nil",
    "normal",
  ];

  // Semi-quantitative symbols (+, ++, +++)
  const semiQuant = guidanceConfig.qualitative.semiQuantLevels as Record<
    string,
    number
  >;
  for (const [grade, lvl] of Object.entries(semiQuant)) {
    if (res === grade.toLowerCase() || res.startsWith(grade.toLowerCase())) {
      return {
        level: lvl as Level,
        isAbnormal: lvl > 0,
        isUnassessed: false,
        reason: `Grade ${grade} detected`,
      };
    }
  }

  // Equivocal / Borderline
  const equivocalTerms = ["equivocal", "borderline", "indeterminate", "inconclusive"];
  if (equivocalTerms.some((term) => res.includes(term))) {
    return {
      level: guidanceConfig.qualitative.equivocalLevel as Level,
      isAbnormal: true,
      isUnassessed: false,
      reason: "Equivocal or borderline result; repeat testing may be required",
    };
  }

  // If explicit reference exists
  if (ref) {
    if (res === ref || (negativeTerms.includes(res) && negativeTerms.includes(ref))) {
      return {
        level: 0,
        isAbnormal: false,
        isUnassessed: false,
        reason: "Within printed reference standard",
      };
    }
    return {
      level: guidanceConfig.qualitative.abnormalLevel as Level,
      isAbnormal: true,
      isUnassessed: false,
      reason: `Result (${resultText}) differs from expected normal (${refText || qualitativeNormal})`,
    };
  }

  // Common negative fallback
  if (negativeTerms.includes(res)) {
    return {
      level: 0,
      isAbnormal: false,
      isUnassessed: false,
      reason: "Negative/normal finding",
    };
  }

  // Unassessed if no reference and non-standard text
  return {
    level: guidanceConfig.thresholds.unassessedMinLevel as Level,
    isAbnormal: false,
    isUnassessed: true,
    reason: "No reference range printed for qualitative evaluation",
  };
}

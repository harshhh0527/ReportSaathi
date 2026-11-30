import type { Level, NarrativeSection } from "./types";
import guidanceConfig from "./guidance.config.json";

export interface NarrativeEvaluation {
  level: Level;
  reason: string;
}

/**
 * Evaluates narrative imaging and pathology findings (Ultrasound, X-ray, CT, Biopsy, Histopathology).
 * Conservative safety design: ambiguity or pathology automatically mandates doctor review (at least Level 2).
 */
export function evaluateNarrative(narrative: NarrativeSection): NarrativeEvaluation {
  // If report states critical result was communicated
  if (narrative.critical_stated) {
    return {
      level: 4,
      reason: "Critical or urgent finding explicitly stated on the report",
    };
  }

  const textLower = narrative.text.toLowerCase();

  // Check clinician-approved escalation terms
  const level4Terms = (guidanceConfig.narrative.escalationTerms.level4 as string[]) || [];
  for (const term of level4Terms) {
    if (term && textLower.includes(term.toLowerCase())) {
      return {
        level: 4,
        reason: `Urgent clinical term identified: ${term}`,
      };
    }
  }

  const level3Terms = (guidanceConfig.narrative.escalationTerms.level3 as string[]) || [];
  for (const term of level3Terms) {
    if (term && textLower.includes(term.toLowerCase())) {
      return {
        level: 3,
        reason: `Escalation clinical term identified: ${term}`,
      };
    }
  }

  // Pathology or biopsy is always at least level 2
  const isPathology =
    narrative.modality?.toLowerCase().includes("pathology") ||
    narrative.modality?.toLowerCase().includes("biopsy") ||
    narrative.modality?.toLowerCase().includes("cytology") ||
    narrative.modality?.toLowerCase().includes("fnac") ||
    narrative.modality?.toLowerCase().includes("histopathology");

  if (isPathology) {
    return {
      level: Math.max(
        guidanceConfig.narrative.pathologyMinLevel as Level,
        narrative.assessment === "ABNORMAL" ? 2 : 2
      ) as Level,
      reason: "Pathology/biopsy report requires clinical review by your physician",
    };
  }

  // Assessment logic
  if (narrative.assessment === "NORMAL" && narrative.supporting_quote) {
    return {
      level: guidanceConfig.narrative.normalLevel as Level,
      reason: "Findings reported as within normal limits",
    };
  }

  if (narrative.assessment === "ABNORMAL") {
    return {
      level: guidanceConfig.narrative.abnormalLevel as Level,
      reason: "Findings noted on report requiring physician consultation",
    };
  }

  // Default / UNCLEAR
  return {
    level: guidanceConfig.narrative.unclearLevel as Level,
    reason: "Report findings require physician review to evaluate normality",
  };
}

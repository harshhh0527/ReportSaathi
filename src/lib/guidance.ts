import type {
  ExtractedReport,
  ExtractedTest,
  GuidanceResult,
  Level,
  Trigger,
} from "./types";
import guidanceConfig from "./guidance.config.json";
import { evaluateQualitativeResult } from "./qualitative";
import { evaluateNarrative } from "./narrative";
import { matchCatalogTest } from "./catalog";

const LEVEL_NAMES: Record<Level, string> = {
  0: "WITHIN_RANGE",
  1: "DISCUSS_AT_NEXT_VISIT",
  2: "SEE_DOCTOR_SOON",
  3: "SEE_DOCTOR_PROMPTLY",
  4: "SEEK_MEDICAL_CARE_NOW",
};

/**
 * Computes deviation percentage outside the printed reference range.
 */
function computeDeviationPct(
  value: number,
  refLow: number | null,
  refHigh: number | null
): number {
  if (refHigh !== null && value > refHigh) {
    if (refHigh === 0) return 100;
    return ((value - refHigh) / refHigh) * 100;
  }
  if (refLow !== null && value < refLow) {
    if (refLow === 0) return 100;
    return ((refLow - value) / refLow) * 100;
  }
  return 0;
}

/**
 * Deterministically computes the patient guidance level (0–4), triggers, and unassessed items.
 * Strictly in code per Section 6 of the implementation plan.
 */
export function computeGuidance(report: ExtractedReport): GuidanceResult {
  let level: Level = 0;
  let abnormalCount = 0;
  const triggers: Trigger[] = [];
  const unassessed: { test: string; reason: string }[] = [];

  // Step A: Process structured lab tests
  for (const test of report.tests) {
    // 1. Critical flag on paper report
    if (test.printed_flag === "critical") {
      level = Math.max(level, 4) as Level;
      triggers.push({
        test: test.name,
        value: test.value,
        unit: test.unit,
        status: test.status,
        level: 4,
        deviationPct: null,
        reason: "Marked critical or panic value on the laboratory report",
      });
      abnormalCount++;
      continue;
    }

    // 2. Unreadable or missing value
    if (test.unreadable || (test.value === null && !test.result_text)) {
      unassessed.push({ test: test.name, reason: "Unreadable or missing result" });
      continue;
    }

    // 3. Result Type: Qualitative
    if (test.result_type === "QUALITATIVE") {
      const catalogEntry = test.canonical_key
        ? matchCatalogTest(test.canonical_key)
        : matchCatalogTest(test.name);

      const qual = evaluateQualitativeResult(
        test.result_text,
        test.ref_text,
        catalogEntry?.qualitativeNormal ?? null
      );

      if (qual.isUnassessed) {
        unassessed.push({ test: test.name, reason: qual.reason });
      } else if (qual.isAbnormal) {
        abnormalCount++;
        level = Math.max(level, qual.level) as Level;
        triggers.push({
          test: test.name,
          value: test.result_text,
          unit: test.unit,
          status: "ABNORMAL",
          level: qual.level,
          deviationPct: null,
          reason: qual.reason,
        });
      }
      continue;
    }

    // 4. Result Type: Bands
    if (test.result_type === "NUMERIC_BANDS" && test.bands && test.bands.length > 0) {
      if (typeof test.value === "number") {
        let matchedBandLabel: string | null = null;
        for (const band of test.bands) {
          const meetsLow = band.low === null || test.value >= band.low;
          const meetsHigh = band.high === null || test.value <= band.high;
          if (meetsLow && meetsHigh) {
            matchedBandLabel = band.label.toLowerCase();
            break;
          }
        }

        const bandLevels = guidanceConfig.bandLabelLevels as Record<string, number>;
        const bandLevel = matchedBandLabel
          ? (bandLevels[matchedBandLabel] ?? guidanceConfig.unmappedBandLevel)
          : guidanceConfig.unmappedBandLevel;

        if (bandLevel > 0) {
          abnormalCount++;
          level = Math.max(level, bandLevel as Level) as Level;
          triggers.push({
            test: test.name,
            value: test.value,
            unit: test.unit,
            status: bandLevel >= 2 ? "HIGH" : "NORMAL",
            level: bandLevel as Level,
            deviationPct: null,
            reason: `Result falls in '${matchedBandLabel || "unspecified"}' band`,
          });
        }
        continue;
      }
    }

    // 5. Result Type: Numeric Range
    if (typeof test.value === "number") {
      // Check if reference range was printed
      if (test.ref_low === null && test.ref_high === null) {
        unassessed.push({ test: test.name, reason: "No reference range printed" });
        continue;
      }

      const devPct = computeDeviationPct(test.value, test.ref_low, test.ref_high);

      if (devPct > 0) {
        abnormalCount++;

        let testLevel: Level = 1;
        if (devPct <= guidanceConfig.thresholds.mildMaxPct) {
          testLevel = 1;
        } else if (devPct <= guidanceConfig.thresholds.moderateMaxPct) {
          testLevel = 2;
        } else {
          testLevel = 3;
        }

        // Check critical overrides if configured for this test
        const override = test.canonical_key
          ? (guidanceConfig.criticalOverrides as Record<
              string,
              { criticalLow: number | null; criticalHigh: number | null }
            >)[test.canonical_key]
          : null;

        if (override) {
          if (
            (override.criticalLow !== null && test.value <= override.criticalLow) ||
            (override.criticalHigh !== null && test.value >= override.criticalHigh)
          ) {
            testLevel = 4;
          }
        }

        level = Math.max(level, testLevel) as Level;
        triggers.push({
          test: test.name,
          value: test.value,
          unit: test.unit,
          status: test.status,
          level: testLevel,
          deviationPct: Math.round(devPct),
          reason: `${Math.round(devPct)}% outside printed reference range`,
        });
      }
      continue;
    }

    // Non-numeric with no qualitative evaluation
    unassessed.push({ test: test.name, reason: "Non-numeric result without range" });
  }

  // Step B: Process Microbiology Cultures
  if (report.cultures) {
    for (const culture of report.cultures) {
      const growthLower = culture.growth.toLowerCase();
      if (!growthLower.includes("no growth") && !growthLower.includes("sterile")) {
        const cultLevel = guidanceConfig.microbiology.growthMinLevel as Level;
        level = Math.max(level, cultLevel) as Level;
        triggers.push({
          test: `Culture: ${culture.specimen}`,
          value: culture.growth,
          unit: null,
          status: "ABNORMAL",
          level: cultLevel,
          deviationPct: null,
          reason: `Microbial growth observed (${culture.organism || "organism detected"}). Medical prescription required.`,
        });
      }
    }
  }

  // Step C: Process Narrative Reports (Imaging / Pathology)
  if (report.narratives) {
    for (const narrative of report.narratives) {
      const narrEval = evaluateNarrative(narrative);
      if (narrEval.level > 0) {
        level = Math.max(level, narrEval.level) as Level;
        triggers.push({
          test: `${narrative.modality || "Report"}: ${narrative.section}`,
          value: narrative.assessment,
          unit: null,
          status: narrEval.level >= 2 ? "ABNORMAL" : "NORMAL",
          level: narrEval.level,
          deviationPct: null,
          reason: narrEval.reason,
        });
      }
    }
  }

  // Step D: Compound abnormal count escalation
  if (abnormalCount >= guidanceConfig.thresholds.manyAbnormalCount) {
    level = Math.max(level, 2) as Level;
  }

  // Step E: Uncertainty escalation
  if (
    unassessed.length > 0 &&
    level < guidanceConfig.thresholds.unassessedMinLevel
  ) {
    level = guidanceConfig.thresholds.unassessedMinLevel as Level;
  }

  // Sort triggers by severity level descending, then deviation descending
  triggers.sort((a, b) => {
    if (b.level !== a.level) return b.level - a.level;
    return (b.deviationPct ?? 0) - (a.deviationPct ?? 0);
  });

  return {
    level,
    levelName: LEVEL_NAMES[level],
    triggers: triggers.slice(0, 5), // top triggers
    unassessed,
    ruleSetVersion: guidanceConfig.ruleSetVersion,
  };
}

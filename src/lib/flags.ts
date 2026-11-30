import type { ExtractedTest, TestStatus } from "./types";

/**
 * Computes the per-test clinical status based on the value and printed reference range or reference text.
 * Strictly deterministic in code per Section 5.2 of the specification.
 */
export function computeTestStatus(test: {
  result_type: ExtractedTest["result_type"];
  value: number | null;
  result_text: string | null;
  ref_low: number | null;
  ref_high: number | null;
  ref_text: string | null;
  unreadable?: boolean;
}): TestStatus {
  if (test.unreadable) {
    return "UNREADABLE";
  }

  // 1. Numeric Range type
  if (test.result_type === "NUMERIC_RANGE") {
    if (test.value === null || typeof test.value !== "number") {
      return "UNREADABLE";
    }
    if (test.ref_low === null && test.ref_high === null) {
      return "NO_RANGE";
    }

    if (test.ref_low !== null && test.value < test.ref_low) {
      return "LOW";
    }
    if (test.ref_high !== null && test.value > test.ref_high) {
      return "HIGH";
    }
    return "NORMAL";
  }

  // 2. Qualitative type
  if (test.result_type === "QUALITATIVE") {
    if (!test.result_text) {
      return "UNREADABLE";
    }
    const res = test.result_text.trim().toLowerCase();
    const ref = (test.ref_text || "").trim().toLowerCase();

    // If explicit printed reference exists
    if (ref) {
      if (res === ref) {
        return "NORMAL";
      }
      return "ABNORMAL";
    }

    // Common standard norms if no printed reference
    const negativeTerms = [
      "negative",
      "non-reactive",
      "non reactive",
      "not detected",
      "absent",
      "nil",
      "normal",
    ];
    const positiveTerms = [
      "positive",
      "reactive",
      "detected",
      "present",
      "+",
      "++",
      "+++",
      "++++",
    ];

    if (negativeTerms.includes(res)) {
      return "NORMAL";
    }
    if (positiveTerms.some((t) => res.includes(t))) {
      return "ABNORMAL";
    }
    return "NO_RANGE";
  }

  // 3. Microscopy count
  if (test.result_type === "MICROSCOPY_COUNT") {
    if (test.value !== null && typeof test.value === "number") {
      if (test.ref_high !== null && test.value > test.ref_high) {
        return "HIGH";
      }
      if (test.ref_low !== null && test.value < test.ref_low) {
        return "LOW";
      }
      return "NORMAL";
    }
    // Fallback to text check if qualitative description used
    if (test.result_text) {
      const lower = test.result_text.toLowerCase();
      if (lower.includes("plenty") || lower.includes("numerous") || lower.includes("many")) {
        return "ABNORMAL";
      }
      if (lower.includes("nil") || lower.includes("occasional") || lower.includes("few")) {
        return "NORMAL";
      }
    }
    return "NO_RANGE";
  }

  // 4. Default for other types
  if (test.value !== null && typeof test.value === "number") {
    if (test.ref_low !== null && test.value < test.ref_low) return "LOW";
    if (test.ref_high !== null && test.value > test.ref_high) return "HIGH";
    if (test.ref_low !== null || test.ref_high !== null) return "NORMAL";
  }

  return test.ref_text ? "NORMAL" : "NO_RANGE";
}

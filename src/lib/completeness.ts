import type { ExtractedTest } from "./types";
import { matchCatalogTest } from "./catalog";

export interface QualityCheckResult {
  hasCountMismatch: boolean;
  countMismatchWarning: string | null;
  sanityWarnings: { test: string; message: string }[];
}

/**
 * Checks for data completeness and physiological sanity bounds.
 * Protects against optical character recognition decimal misreads (e.g. 100 instead of 10.0).
 */
export function performQualityChecks(
  tests: ExtractedTest[],
  rowsSeen: number
): QualityCheckResult {
  const sanityWarnings: { test: string; message: string }[] = [];

  // 1. Completeness check
  const extractedCount = tests.length;
  let hasCountMismatch = false;
  let countMismatchWarning: string | null = null;

  if (rowsSeen > 0 && Math.abs(rowsSeen - extractedCount) > 2) {
    hasCountMismatch = true;
    countMismatchWarning = `The report appears to have ${rowsSeen} test rows, but only ${extractedCount} were extracted. Some results may be missing.`;
  }

  // 2. Physiological Sanity bounds check
  for (const test of tests) {
    if (test.value === null || typeof test.value !== "number") continue;

    const catalogEntry = test.canonical_key
      ? matchCatalogTest(test.canonical_key)
      : matchCatalogTest(test.name);

    if (catalogEntry?.sanityBounds) {
      const { min, max } = catalogEntry.sanityBounds;
      if (
        (min !== null && test.value < min) ||
        (max !== null && test.value > max)
      ) {
        test.status = "UNREADABLE";
        sanityWarnings.push({
          test: test.name,
          message: `The value (${test.value} ${test.unit || ""}) looks unusually high or low for standard lab measurements. Please check against your paper report.`,
        });
      }
    }
  }

  return {
    hasCountMismatch,
    countMismatchWarning,
    sanityWarnings,
  };
}

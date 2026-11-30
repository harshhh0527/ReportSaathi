import type { BannerTranslation, Level } from "./types";
import { bannerTemplates } from "./bannerTemplates";

export interface BannerCheckResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validates translated banner output before displaying to the patient.
 * Ensures emergency numbers are intact and step counts are strictly preserved.
 */
export function verifyBannerTranslation(
  translated: BannerTranslation,
  level: Level,
  expectedEmergencyNumber: string
): BannerCheckResult {
  const errors: string[] = [];
  const template = bannerTemplates[level];

  // 1. Check step count
  if (translated.steps.length !== template.steps.length) {
    errors.push(
      `Step count mismatch: expected ${template.steps.length} steps, got ${translated.steps.length}`
    );
  }

  // 2. For Level 4, verify emergency number digits are present
  if (level === 4) {
    const combinedText = [
      translated.headline,
      translated.meaning,
      ...translated.steps,
    ].join(" ");

    // Check if the exact emergency digits appear
    if (!combinedText.includes(expectedEmergencyNumber)) {
      errors.push(
        `Emergency number "${expectedEmergencyNumber}" was not preserved in translated text`
      );
    }
  }

  // 3. Check for empty strings in critical fields
  if (!translated.headline?.trim()) {
    errors.push("Translated headline is empty");
  }
  if (!translated.meaning?.trim()) {
    errors.push("Translated meaning is empty");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

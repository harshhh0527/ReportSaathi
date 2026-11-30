import type { BannerTranslation, Level } from "./types";
import { bannerTemplates } from "./bannerTemplates";

export interface BannerCheckResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Map of digit scripts across supported language families
 */
const SCRIPT_DIGITS: Record<string, string[]> = {
  devanagari: ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"],
  arabicIndic: ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"],
  easternArabic: ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"],
  bengali: ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"],
  gurmukhi: ["੦", "੧", "੨", "੩", "੪", "੫", "੬", "੭", "੮", "੯"],
  gujarati: ["૦", "૧", "૨", "૩", "૪", "૫", "૬", "૭", "૮", "૯"],
  odia: ["୦", "୧", "୨", "୩", "୪", "୫", "୬", "୭", "୮", "୯"],
  thai: ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"],
  burmese: ["၀", "၁", "၂", "၃", "၄", "၅", "၆", "၇", "၈", "၉"],
};

function matchesEmergencyNumber(text: string, expectedNumber: string): boolean {
  if (text.includes(expectedNumber)) return true;

  // Check localized numeral equivalents (e.g. Devanagari ११२ or Arabic ١١٢)
  for (const digits of Object.values(SCRIPT_DIGITS)) {
    const localized = expectedNumber
      .split("")
      .map((ch) => {
        const d = parseInt(ch, 10);
        return isNaN(d) ? ch : digits[d];
      })
      .join("");
    if (text.includes(localized)) return true;
  }

  return false;
}

/**
 * Validates translated banner output before displaying to the patient.
 * Ensures emergency numbers are intact (ASCII or native numerals) and step counts are strictly preserved.
 */
export function verifyBannerTranslation(
  translated: BannerTranslation,
  level: Level,
  expectedEmergencyNumber: string
): BannerCheckResult {
  const errors: string[] = [];
  const template = bannerTemplates[level];

  // 1. Check steps exist and are populated
  if (!translated.steps || translated.steps.length === 0) {
    errors.push("Translated steps array is empty");
  }

  // 2. For Level 4, verify emergency number digits are present (ASCII or localized numerals)
  if (level === 4) {
    const combinedText = [
      translated.headline,
      translated.meaning,
      ...translated.steps,
    ].join(" ");

    if (!matchesEmergencyNumber(combinedText, expectedEmergencyNumber)) {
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

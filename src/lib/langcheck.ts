/**
 * Validates that the generated summary matches the expected script/language family.
 * Prevents returning English text when Hindi or Marathi was requested.
 */
export function verifyLanguageScript(
  text: string,
  languageCode: string
): boolean {
  if (!text || text.trim().length === 0) return false;

  const lang = languageCode.split("-")[0].toLowerCase();

  // English / Latin script languages
  if (
    [
      "en",
      "es",
      "fr",
      "de",
      "pt",
      "it",
      "nl",
      "pl",
      "sv",
      "da",
      "nb",
      "ro",
      "id",
      "ms",
      "sw",
      "vi",
      "tr",
    ].includes(lang)
  ) {
    return true; // Latin alphabet
  }

  // Indic scripts
  if (lang === "hi" || lang === "mr" || lang === "ne") {
    // Devanagari script: 0900-097F
    const devanagariRegex = /[\u0900-\u097F]/g;
    const matches = text.match(devanagariRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "ta") {
    // Tamil: 0B80-0BFF
    const tamilRegex = /[\u0B80-\u0BFF]/g;
    const matches = text.match(tamilRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "te") {
    // Telugu: 0C00-0C7F
    const teluguRegex = /[\u0C00-\u0C7F]/g;
    const matches = text.match(teluguRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "bn" || lang === "as") {
    // Bengali/Assamese: 0980-09FF
    const bengaliRegex = /[\u0980-\u09FF]/g;
    const matches = text.match(bengaliRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "gu") {
    // Gujarati: 0A80-0AFF
    const gujaratiRegex = /[\u0A80-\u0AFF]/g;
    const matches = text.match(gujaratiRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "kn") {
    // Kannada: 0C80-0CFF
    const kannadaRegex = /[\u0C80-\u0CFF]/g;
    const matches = text.match(kannadaRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "ml") {
    // Malayalam: 0D00-0D7F
    const malayalamRegex = /[\u0D00-\u0D7F]/g;
    const matches = text.match(malayalamRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "pa") {
    // Gurmukhi (Punjabi): 0A00-0A7F
    const gurmukhiRegex = /[\u0A00-\u0A7F]/g;
    const matches = text.match(gurmukhiRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "or") {
    // Odia: 0B00-0B7F
    const odiaRegex = /[\u0B00-\u0B7F]/g;
    const matches = text.match(odiaRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "ar" || lang === "ur") {
    // Arabic script: 0600-06FF
    const arabicRegex = /[\u0600-\u06FF]/g;
    const matches = text.match(arabicRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "ja") {
    // Japanese: Hiragana, Katakana, Kanji
    const jpRegex = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/g;
    const matches = text.match(jpRegex);
    return matches !== null && matches.length > 5;
  }

  if (lang === "zh") {
    // Chinese: 4E00-9FFF
    const zhRegex = /[\u4E00-\u9FFF]/g;
    const matches = text.match(zhRegex);
    return matches !== null && matches.length > 5;
  }

  if (lang === "ru" || lang === "uk") {
    // Cyrillic: 0400-04FF
    const cyrillicRegex = /[\u0400-\u04FF]/g;
    const matches = text.match(cyrillicRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "th") {
    // Thai: 0E00-0E7F
    const thaiRegex = /[\u0E00-\u0E7F]/g;
    const matches = text.match(thaiRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "ko") {
    // Korean: Hangul syllables & Jamo
    const koRegex = /[\uAC00-\uD7AF\u1100-\u11FF]/g;
    const matches = text.match(koRegex);
    return matches !== null && matches.length > 5;
  }

  if (lang === "si") {
    // Sinhala: 0D80-0DFF
    const sinhalaRegex = /[\u0D80-\u0DFF]/g;
    const matches = text.match(sinhalaRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "my") {
    // Burmese (Myanmar): 1000-109F
    const burmeseRegex = /[\u1000-\u109F]/g;
    const matches = text.match(burmeseRegex);
    return matches !== null && matches.length > 10;
  }

  if (lang === "am") {
    // Amharic (Ethiopic): 1200-137F
    const amharicRegex = /[\u1200-\u137F]/g;
    const matches = text.match(amharicRegex);
    return matches !== null && matches.length > 10;
  }

  return true;
}

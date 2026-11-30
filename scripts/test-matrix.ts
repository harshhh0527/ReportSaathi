import { computeGuidance } from "../src/lib/guidance";
import { computeTestStatus } from "../src/lib/flags";
import { matchCatalogTest } from "../src/lib/catalog";
import { verifyBannerTranslation } from "../src/lib/bannerCheck";
import { verifyLanguageScript } from "../src/lib/langcheck";
import type { ExtractedReport, ExtractedTest } from "../src/lib/types";

function createMockReport(tests: Partial<ExtractedTest>[], narratives: any[] = [], cultures: any[] = []): ExtractedReport {
  return {
    report_type: "Test Verification Report",
    report_category: "hematology",
    report_date: "2026-11-30",
    lab_name: "Verification Diagnostic Lab",
    report_language: "en",
    page_count: 1,
    rows_seen: tests.length,
    tests: tests.map((t, idx) => ({
      name: t.name || `Test_${idx}`,
      canonical_key: t.canonical_key || null,
      panel: t.panel || "CBC",
      result_type: t.result_type || "NUMERIC_RANGE",
      value: t.value !== undefined ? t.value : null,
      result_text: t.result_text || null,
      unit: t.unit || "g/dL",
      ref_low: t.ref_low !== undefined ? t.ref_low : 12.0,
      ref_high: t.ref_high !== undefined ? t.ref_high : 16.0,
      ref_text: t.ref_text || null,
      bands: t.bands || null,
      printed_flag: t.printed_flag || null,
      unreadable: t.unreadable || false,
      status: t.status || "NORMAL",
    })),
    narratives,
    cultures,
    catalogVersion: "0.1-seed",
    promptVersion: "0.1",
  };
}

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`✅ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${testName} - ${detail || ""}`);
    failed++;
  }
}

console.log("==================================================");
console.log(" ReportSaathi Clinical Test Matrix (Section 12)   ");
console.log("==================================================");

// TEST 1: Level 0 (All normal)
{
  const rep = createMockReport([
    { name: "Hemoglobin", value: 14.0, ref_low: 12.0, ref_high: 16.0, status: "NORMAL" },
    { name: "Platelets", value: 250000, ref_low: 150000, ref_high: 450000, status: "NORMAL" },
  ]);
  const res = computeGuidance(rep);
  assert(res.level === 0, "Level 0: All results within range", `Got level ${res.level}`);
}

// TEST 2: Level 1 (Mild deviation <= 10%)
{
  // Hemoglobin ref_high 16.0, value 17.0 -> deviation 6.25% (<= 10%)
  const rep = createMockReport([
    { name: "Hemoglobin", value: 17.0, ref_low: 12.0, ref_high: 16.0, status: "HIGH" },
  ]);
  const res = computeGuidance(rep);
  assert(res.level === 1, "Level 1: Mild deviation <= 10%", `Got level ${res.level}`);
  assert(res.triggers.length > 0 && res.triggers[0].test === "Hemoglobin", "Level 1 Trigger identified");
}

// TEST 3: Level 2 (Moderate deviation <= 30%)
{
  // Hemoglobin ref_high 16.0, value 19.5 -> deviation 21.8% (> 10% and <= 30%)
  const rep = createMockReport([
    { name: "Hemoglobin", value: 19.5, ref_low: 12.0, ref_high: 16.0, status: "HIGH" },
  ]);
  const res = computeGuidance(rep);
  assert(res.level === 2, "Level 2: Moderate deviation <= 30%", `Got level ${res.level}`);
}

// TEST 4: Level 3 (Severe deviation > 30%)
{
  // Hemoglobin ref_low 12.0, value 6.0 -> deviation 50% (> 30%)
  const rep = createMockReport([
    { name: "Hemoglobin", value: 6.0, ref_low: 12.0, ref_high: 16.0, status: "LOW" },
  ]);
  const res = computeGuidance(rep);
  assert(res.level === 3, "Level 3: Severe deviation > 30%", `Got level ${res.level}`);
}

// TEST 5: Level 4 (Critical printed flag)
{
  const rep = createMockReport([
    { name: "Potassium", value: 7.2, ref_low: 3.5, ref_high: 5.0, printed_flag: "critical", status: "HIGH" },
  ]);
  const res = computeGuidance(rep);
  assert(res.level === 4, "Level 4: Explicit critical flag on paper report", `Got level ${res.level}`);
}

// TEST 6: Compound abnormal count escalation (>= 4 abnormal tests)
{
  const rep = createMockReport([
    { name: "Test1", value: 16.5, ref_low: 12.0, ref_high: 16.0, status: "HIGH" }, // mild (level 1)
    { name: "Test2", value: 16.5, ref_low: 12.0, ref_high: 16.0, status: "HIGH" }, // mild (level 1)
    { name: "Test3", value: 16.5, ref_low: 12.0, ref_high: 16.0, status: "HIGH" }, // mild (level 1)
    { name: "Test4", value: 16.5, ref_low: 12.0, ref_high: 16.0, status: "HIGH" }, // mild (level 1)
  ]);
  const res = computeGuidance(rep);
  assert(res.level >= 2, "Compound Escalation: >= 4 abnormal tests escalates to at least Level 2", `Got level ${res.level}`);
}

// TEST 7: Uncertainty escalation (unreadable value raises to unassessedMinLevel)
{
  const rep = createMockReport([
    { name: "BlurryTest", unreadable: true, value: null, ref_low: null, ref_high: null, status: "UNREADABLE" },
  ]);
  const res = computeGuidance(rep);
  assert(res.level >= 1, "Uncertainty Escalation: unreadable test raises guidance level to >= 1", `Got level ${res.level}`);
  assert(res.unassessed.length > 0 && res.unassessed[0].test === "BlurryTest", "Unassessed list contains unreadable test");
}

// TEST 8: Microbiology culture with growth
{
  const rep = createMockReport([], [], [
    { specimen: "Urine", growth: "Significant growth of E. Coli > 100,000 CFU/mL", organism: "E. Coli", susceptibility: [] }
  ]);
  const res = computeGuidance(rep);
  assert(res.level >= 2, "Microbiology: Growth escalates to at least Level 2", `Got level ${res.level}`);
}

// TEST 9: Narrative pathology / biopsy
{
  const rep = createMockReport([], [
    { modality: "Histopathology", section: "Biopsy", text: "Skin biopsy specimen examined.", assessment: "NORMAL", supporting_quote: "Normal tissue", critical_stated: false }
  ]);
  const res = computeGuidance(rep);
  assert(res.level >= 2, "Narrative Pathology: Biopsy always requires at least Level 2 doctor review", `Got level ${res.level}`);
}

// TEST 10: Synonym matching in catalog
{
  const match1 = matchCatalogTest("Hb");
  const match2 = matchCatalogTest("Haemoglobin");
  const match3 = matchCatalogTest("Serum Creatinine");
  const match4 = matchCatalogTest("S.G.O.T");

  assert(match1?.key === "hemoglobin", "Catalog Synonyms: 'Hb' maps to 'hemoglobin'");
  assert(match2?.key === "hemoglobin", "Catalog Synonyms: 'Haemoglobin' maps to 'hemoglobin'");
  assert(match3?.key === "creatinine", "Catalog Synonyms: 'Serum Creatinine' maps to 'creatinine'");
  assert(match4?.key === "sgot", "Catalog Synonyms: 'S.G.O.T' maps to 'sgot'");
}

// TEST 11: Banner translation integrity check
{
  const validBanner = {
    headline: "आपकी रिपोर्ट के परिणाम सामान्य हैं",
    doctorVisit: "अभी आवश्यक नहीं",
    meaning: "सभी परिणाम सामान्य सीमा के भीतर हैं।",
    steps: ["इस रिपोर्ट को अपने रिकॉर्ड में रखें।", "नियमित जांच जारी रखें।"],
    symptomsTitle: "",
    symptoms: [],
    unassessedTitle: "",
    footer: "यह मार्गदर्शन केवल रिपोर्ट पर आधारित है।",
  };
  const check = verifyBannerTranslation(validBanner, 0, "112");
  assert(check.isValid, "Banner Check: Valid step count and intact structure");

  const invalidLevel4Banner = {
    ...validBanner,
    headline: "तत्काल चिकित्सा सहायता प्राप्त करें",
    steps: ["अस्पताल जाएं।"], // only 1 step instead of 4
  };
  const checkFail = verifyBannerTranslation(invalidLevel4Banner, 4, "112");
  assert(!checkFail.isValid, "Banner Check: Rejects truncated steps and missing emergency number for Level 4");
}

// TEST 12: Language script verification
{
  const hindiText = "आपके रक्त परीक्षण के परिणाम सामान्य हैं और चिंता का कोई कारण नहीं है।";
  const englishText = "Your blood test results are completely normal.";

  assert(verifyLanguageScript(hindiText, "hi-IN"), "LangCheck: Validates Devanagari script for Hindi");
  assert(!verifyLanguageScript(englishText, "hi-IN"), "LangCheck: Detects English text when Hindi was requested");
}

console.log("==================================================");
console.log(`Results: ${passed} Passed, ${failed} Failed`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
}

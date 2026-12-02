// ===========================
// Core domain types
// ===========================

export type Level = 0 | 1 | 2 | 3 | 4;

export type ResultType =
  | "NUMERIC_RANGE"
  | "NUMERIC_BANDS"
  | "QUALITATIVE"
  | "TITER_RATIO"
  | "MICROSCOPY_COUNT"
  | "MICROBIOLOGY"
  | "NARRATIVE_IMAGING"
  | "NARRATIVE_PATHOLOGY"
  | "TRACING_PHYSIOLOGY"
  | "MOLECULAR_GENETIC"
  | "OTHER";

export type TestStatus =
  | "LOW"
  | "NORMAL"
  | "HIGH"
  | "ABNORMAL"
  | "NO_RANGE"
  | "UNREADABLE";

// ===========================
// Extracted report types
// ===========================

export interface ExtractedTest {
  name: string;
  canonical_key: string | null;
  panel: string | null;
  result_type: ResultType;
  value: number | null;
  result_text: string | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  ref_text: string | null;
  bands: Band[] | null;
  printed_flag: "H" | "L" | "critical" | null;
  unreadable: boolean;
  status: TestStatus;
}

export interface Band {
  label: string;
  low: number | null;
  high: number | null;
}

export interface NarrativeSection {
  modality: string | null;
  section: string;
  text: string;
  assessment: "NORMAL" | "ABNORMAL" | "UNCLEAR";
  supporting_quote: string | null;
  critical_stated: boolean;
}

export interface CultureResult {
  specimen: string;
  growth: string;
  organism: string | null;
  colony_count: string | null;
  susceptibility: { antibiotic: string; result: "S" | "I" | "R" }[];
}

export interface ExtractedReport {
  report_type: string;
  report_category: string | null;
  report_date: string | null;
  lab_name: string | null;
  report_language: string;
  page_count: number;
  rows_seen: number;
  tests: ExtractedTest[];
  narratives: NarrativeSection[];
  cultures: CultureResult[];
  catalogVersion: string;
  promptVersion: string;
}

// ===========================
// Guidance types
// ===========================

export interface Trigger {
  test: string;
  value: number | string | null;
  unit: string | null;
  status: TestStatus;
  level: Level;
  deviationPct: number | null;
  reason: string;
}

export interface GuidanceResult {
  level: Level;
  levelName: string;
  triggers: Trigger[];
  unassessed: { test: string; reason: string }[];
  ruleSetVersion: string;
}

// ===========================
// Summary response types
// ===========================

export interface BannerTranslation {
  headline: string;
  doctorVisit: string;
  meaning: string;
  steps: string[];
  symptomsTitle: string;
  symptoms: string[];
  unassessedTitle: string;
  footer: string;
}

export interface SummaryResponse {
  banner: BannerTranslation;
  summary: string;
  doctor_questions: string[];
  lifestyle_tips: string[];
  ui_labels: {
    play: string;
    pause: string;
    summaryTitle: string;
    doctorQuestionsTitle: string;
    disclaimer: string;
    tabTriggers?: string;
    tabDoctor?: string;
    tabTable?: string;
    tabDoctorVisit?: string;
    tabWellbeing?: string;
    wellbeingTitle?: string;
    allergyTitle?: string;
    recommendedSpecialistTitle?: string;
  };
  languageCode: string;
}

// ===========================
// Language types
// ===========================

export interface LanguageEntry {
  code: string;
  englishName: string;
  nativeName: string;
  rtl: boolean;
  voice: {
    provider: "polly" | "sarvam" | "browser";
    voiceId: string;
  } | null;
}

// ===========================
// Guidance config types
// ===========================

export interface GuidanceConfig {
  ruleSetVersion: string;
  thresholds: {
    mildMaxPct: number;
    moderateMaxPct: number;
    manyAbnormalCount: number;
    unassessedMinLevel: Level;
  };
  criticalOverrides: Record<
    string,
    { criticalLow: number | null; criticalHigh: number | null }
  >;
  qualitative: {
    abnormalLevel: Level;
    equivocalLevel: Level;
    semiQuantLevels: Record<string, Level>;
  };
  bandLabelLevels: Record<string, Level>;
  unmappedBandLevel: Level;
  microbiology: { growthMinLevel: Level };
  narrative: {
    normalLevel: Level;
    abnormalLevel: Level;
    unclearLevel: Level;
    pathologyMinLevel: Level;
    escalationTerms: { level3: string[]; level4: string[] };
  };
  completeness: { mismatchMinLevel: Level };
  timeframes: {
    level2: string;
    level3: string;
    level4: string;
  };
  emergency: {
    defaultCountry: string;
    numbers: Record<string, string>;
  };
}

// ===========================
// App state
// ===========================

export type AppStage =
  | "idle"
  | "uploading"
  | "extracting"
  | "checking"
  | "summarizing"
  | "ready"
  | "error";

export interface AppState {
  stage: AppStage;
  languageCode: string;
  country: string;
  report: ExtractedReport | null;
  guidance: GuidanceResult | null;
  summaryResponse: SummaryResponse | null;
  audioUrl: string | null;
  error: string | null;
  progressMessage: string;
}

"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import type {
  ExtractedReport,
  ExtractedTest,
  GuidanceResult,
  SummaryResponse,
  AppStage,
} from "@/lib/types";
import { computeGuidance } from "@/lib/guidance";
import { LanguageSelect } from "@/components/LanguageSelect";
import { CountrySelect } from "@/components/CountrySelect";
import { UploadZone } from "@/components/UploadZone";
import { GuidanceBanner, GuidanceTriggersAndSteps } from "@/components/GuidanceBanner";
import { ExecutiveSummary } from "@/components/ExecutiveSummary";
import { SummaryCard } from "@/components/SummaryCard";
import { AudioPlayer } from "@/components/AudioPlayer";
import { ResultsTable } from "@/components/ResultsTable";
import { DoctorCard } from "@/components/DoctorCard";
import { DoctorVisitTab } from "@/components/DoctorVisitTab";
import { DietWellbeingTab } from "@/components/DietWellbeingTab";
import { ProgressStepper, StepKey } from "@/components/ProgressStepper";
import languages from "@/lib/languages.json";
import {
  Activity,
  ShieldCheck,
  RefreshCw,
  Trash2,
  AlertCircle,
  FileText,
  AlertTriangle,
  HelpCircle,
  TableProperties,
  ArrowLeft,
  Stethoscope,
  MapPin,
  Navigation,
  Apple,
  Sun,
  Moon,
} from "lucide-react";

export default function Home() {
  const [stage, setStage] = useState<AppStage>("idle");
  const [languageCode, setLanguageCode] = useState<string>("en-IN");
  const [country, setCountry] = useState<string>("IN");
  const [hasConsent, setHasConsent] = useState<boolean>(true);

  const [report, setReport] = useState<ExtractedReport | null>(null);
  const [guidance, setGuidance] = useState<GuidanceResult | null>(null);
  const [summaryResponse, setSummaryResponse] = useState<SummaryResponse | null>(null);

  const [stepperStep, setStepperStep] = useState<StepKey>("reading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"triggers" | "doctor" | "table" | "doctors" | "wellbeing">("triggers");
  const [patientAddress, setPatientAddress] = useState<string>("");
  const [patientCoords, setPatientCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>([]);
  const [customAllergies, setCustomAllergies] = useState<string[]>([]);
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(null);
  const [uploadedFileType, setUploadedFileType] = useState<string>("");
  const [isDark, setIsDark] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("reportsaathi_theme");
      const dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
      setIsDark(dark);
      document.documentElement.classList.toggle("dark", dark);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        document.documentElement.classList.toggle("dark", next);
        localStorage.setItem("reportsaathi_theme", next ? "dark" : "light");
      }
      return next;
    });
  }, []);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  const currentLang = useMemo(
    () =>
      (
        languages as {
          code: string;
          englishName: string;
          nativeName: string;
          rtl: boolean;
        }[]
      ).find((l) => l.code === languageCode),
    [languageCode]
  );

  // Request summary generation for a specific language with abort controller
  const requestSummary = useCallback(
    async (rep: ExtractedReport, guid: GuidanceResult, langCode: string, countryCode: string) => {
      // Abort any existing in-flight translation request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsTranslating(true);
      setTranslationError(null);
      try {
        const res = await fetch("/api/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            report: rep,
            guidance: guid,
            languageCode: langCode,
            country: countryCode,
          }),
        });

        if (!res.ok) {
          throw new Error("Failed to generate language summary");
        }

        const data: SummaryResponse = await res.json();
        setSummaryResponse(data);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return; // Intentionally aborted; new language is being fetched
        }
        console.warn("Summary generation error:", err);
        setTranslationError("Could not translate report into the selected language. Please try again.");
      } finally {
        if (abortControllerRef.current === controller) {
          setIsTranslating(false);
        }
      }
    },
    []
  );

  // Handle uploaded file
  const handleFileSelected = async (file: File) => {
    if (!hasConsent) {
      setErrorMessage("Please accept the privacy consent checkbox to process your report.");
      return;
    }

    setErrorMessage(null);
    setStage("extracting");
    setStepperStep("reading");

    if (typeof window !== "undefined") {
      if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
      setUploadedFileUrl(URL.createObjectURL(file));
      setUploadedFileType(file.type);
    }

    try {
      const formData = new FormData();
      formData.append("file", file);

      // 1. Vision extraction & clinical flags
      const extractRes = await fetch("/api/extract", {
        method: "POST",
        body: formData,
      });

      const extractData = await extractRes.json();

      if (!extractRes.ok) {
        throw new Error(extractData.message || extractData.error || "Failed to process report");
      }

      setStepperStep("checking");
      const extractedReport: ExtractedReport = extractData.report;
      const extractedGuidance: GuidanceResult = extractData.guidance;

      setReport(extractedReport);
      setGuidance(extractedGuidance);

      // 2. Multilingual summary and banner translation
      setStepperStep("translating");
      await requestSummary(extractedReport, extractedGuidance, languageCode, country);

      setStage("ready");
      if (typeof window !== "undefined") {
        window.history.pushState({ stage: "ready" }, "", "#report");
      }
    } catch (err: unknown) {
      console.error("Workflow error:", err);
      setStage("error");
      setErrorMessage(
        err instanceof Error ? err.message : "An error occurred while analyzing the report."
      );
    }
  };

  // Clear all data from page state & return to upload landing (privacy by design)
  const handleClear = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (typeof window !== "undefined" && window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    setStage("idle");
    setReport(null);
    setGuidance(null);
    setSummaryResponse(null);
    setErrorMessage(null);
    setTranslationError(null);
    setIsTranslating(false);
    setSelectedAllergies([]);
    setCustomAllergies([]);
    if (uploadedFileUrl) {
      URL.revokeObjectURL(uploadedFileUrl);
    }
    setUploadedFileUrl(null);
    setUploadedFileType("");
  }, []);

  // Listen to browser native Back button (popstate) to return smoothly to upload screen
  useEffect(() => {
    const handlePopState = () => {
      if (stage !== "idle") {
        handleClear();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [stage, handleClear]);

  // Mid-session inline edit of extracted lab value/range
  const handleUpdateTest = useCallback(
    (testIndex: number, updatedTest: ExtractedTest) => {
      if (!report) return;
      const nextTests = [...report.tests];
      nextTests[testIndex] = updatedTest;
      const nextReport: ExtractedReport = { ...report, tests: nextTests };
      const nextGuidance = computeGuidance(nextReport);
      setReport(nextReport);
      setGuidance(nextGuidance);
    },
    [report]
  );

  // Mid-session language switch without re-uploading (memoized to prevent render loops)
  const handleLanguageChange = useCallback(
    (newCode: string) => {
      setLanguageCode(newCode);
      if (report && guidance && stage === "ready") {
        requestSummary(report, guidance, newCode, country);
      }
    },
    [report, guidance, stage, country, requestSummary]
  );

  // Compose 100% native speech text without hardcoded English prefixes
  const speechText = useMemo(() => {
    if (!summaryResponse || !guidance) return "";
    const parts: string[] = [];

    // 1. Authoritative Clinical Guidance Headline & Meaning (localized)
    if (summaryResponse.banner) {
      if (summaryResponse.banner.headline) {
        parts.push(summaryResponse.banner.headline);
      }
      if (summaryResponse.banner.meaning) {
        parts.push(summaryResponse.banner.meaning);
      }
    }

    // 2. Executive Plain-Language Summary of the Patient's Report (localized)
    if (summaryResponse.summary) {
      parts.push(summaryResponse.summary);
    }

    // 3. Recommended Action Steps (localized)
    if (summaryResponse.banner?.steps && summaryResponse.banner.steps.length > 0) {
      parts.push(summaryResponse.banner.steps.join(". "));
    }

    return parts.join(". ");
  }, [summaryResponse, guidance]);

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans antialiased">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600 flex items-center justify-center text-white shadow-xs">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
                  ReportSaathi
                </span>
                <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-full">
                  AIMM 2026
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                AI Lab Report Explainer with Multilingual Voice & Clinical Guidance
              </p>
            </div>
          </div>

          <div className="flex items-end gap-3 ml-auto">
            {stage !== "idle" && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-2xs transition-all shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Upload New Report</span>
                <span className="sm:hidden">Back</span>
              </button>
            )}
            <LanguageSelect
              selectedCode={languageCode}
              onSelect={handleLanguageChange}
              disabled={stage === "extracting"}
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="h-[42px] w-[42px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-2xs transition-colors shrink-0"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {/* Landing state */}
        {stage === "idle" && (
          <div className="space-y-8 max-w-2xl mx-auto text-center">
            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Understand your lab report in your own language.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                Upload any medical test (blood, urine, imaging, culture, pathology). Get an instant{" "}
                <strong className="text-slate-900 dark:text-white font-semibold">color-coded guidance banner</strong>{" "}
                telling you whether to see a doctor, and hear your results explained in{" "}
                <span className="text-sky-600 dark:text-sky-400 font-semibold">{currentLang?.nativeName}</span>.
              </p>
            </div>

            {/* Upload Zone */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
              <UploadZone
                onFileSelected={handleFileSelected}
                disabled={!hasConsent}
              />

              {/* Optional Patient Location for Nearest Doctor Recommendation */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={patientAddress}
                    onChange={(e) => {
                      setPatientAddress(e.target.value);
                      setPatientCoords(null);
                    }}
                    placeholder="Optional: Enter your city, area, or pincode for nearest doctor"
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof navigator !== "undefined" && navigator.geolocation) {
                      navigator.geolocation.getCurrentPosition(
                        (pos) => {
                          setPatientCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                          setPatientAddress("Current GPS Location");
                        },
                        () => { }
                      );
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0"
                >
                  <Navigation className="w-3.5 h-3.5 text-sky-600" />
                  <span>Use My Location</span>
                </button>
              </div>

              {/* Consent Checkbox */}
              <label className="flex items-start gap-2.5 text-left text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasConsent}
                  onChange={(e) => setHasConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>
                  I consent to processing my test report. Patient names, IDs, and personal records are{" "}
                  <strong className="text-slate-800 dark:text-slate-200">never stored or tracked</strong> on servers.
                </span>
              </label>
            </div>
          </div>
        )}

        {/* Processing State */}
        {stage === "extracting" && (
          <div className="py-12 space-y-4">
            <ProgressStepper
              currentStep={stepperStep}
              languageName={currentLang?.nativeName}
            />
            <div className="text-center">
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
              >
                Cancel processing
              </button>
            </div>
          </div>
        )}

        {/* Error State */}
        {stage === "error" && (
          <div className="max-w-lg mx-auto p-6 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-rose-900 dark:text-rose-100">
                Could Not Process Report
              </h3>
              <p className="text-xs text-rose-700 dark:text-rose-300">
                {errorMessage || "An unexpected error occurred."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-xs hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try another report
            </button>
          </div>
        )}

        {/* Results Screen */}
        {stage === "ready" && report && guidance && (
          <div className="space-y-6">
            {/* Top Toolbar: Clear / Re-upload */}
            <div className="flex items-center justify-between text-xs pb-1">
              <span className="text-slate-500 font-medium">
                Report for: <strong className="text-slate-900 dark:text-white">{report.report_type}</strong>
              </span>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-slate-800 shadow-2xs transition-colors font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Upload Another Report</span>
              </button>
            </div>

            {/* 1. Compact Result-Based Guidance Banner */}
            <GuidanceBanner
              guidance={guidance}
              translatedBanner={summaryResponse?.banner}
              country={country}
              compact={true}
            />

            {/* Translation Error Notice with Retry */}
            {translationError && (
              <div className="flex items-center justify-between p-3.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200">
                <span>{translationError}</span>
                <button
                  type="button"
                  onClick={() => requestSummary(report, guidance, languageCode, country)}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold transition-colors shrink-0 ml-3"
                >
                  Retry
                </button>
              </div>
            )}

            {/* 2. Executive 1-Paragraph Summary & Integrated Voice Player (Visible upfront without scrolling) */}
            <ExecutiveSummary
              summaryResponse={summaryResponse}
              speechText={speechText}
              languageCode={languageCode}
              isLoading={isTranslating}
            />

            {/* 3. Zero-Scroll Segmented Navigation Tabs */}
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("triggers")}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === "triggers"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>
                    {summaryResponse?.ui_labels?.tabTriggers || "Triggers & What to Do"}
                    {!languageCode.startsWith("en") && summaryResponse?.ui_labels?.tabTriggers && summaryResponse.ui_labels.tabTriggers !== "Triggers & What to Do" ? " (Triggers)" : ""} ({guidance.triggers.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("doctor")}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === "doctor"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>
                    {summaryResponse?.ui_labels?.tabDoctor || "Questions for Doctor"} ({summaryResponse?.doctor_questions?.length || 0})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("table")}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === "table"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                >
                  <TableProperties className="w-3.5 h-3.5" />
                  <span>
                    {summaryResponse?.ui_labels?.tabTable || "Complete Lab Table"} ({report.tests.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("doctors")}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === "doctors"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span>{summaryResponse?.ui_labels?.tabDoctorVisit || "Doctor Visit"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("wellbeing")}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeTab === "wellbeing"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                >
                  <Apple className="w-3.5 h-3.5" />
                  <span>
                    {summaryResponse?.ui_labels?.tabWellbeing || "Diet & Wellbeing"} ({guidance.triggers.length})
                  </span>
                </button>
              </div>

              {/* Tab 1: Triggers & Guidance Steps */}
              {activeTab === "triggers" && (
                <div className="animate-in fade-in duration-200">
                  <GuidanceTriggersAndSteps
                    guidance={guidance}
                    translatedBanner={summaryResponse?.banner}
                    country={country}
                  />
                </div>
              )}

              {/* Tab 2: Questions for Doctor & Lifestyle Tips */}
              {activeTab === "doctor" && (
                <div className="animate-in fade-in duration-200">
                  <DoctorCard
                    summaryResponse={summaryResponse}
                    languageCode={languageCode}
                  />
                </div>
              )}

              {/* Tab 3: Complete Structured Lab Results Table */}
              {activeTab === "table" && (
                <div className="animate-in fade-in duration-200">
                  <ResultsTable
                    report={report}
                    uploadedFileUrl={uploadedFileUrl}
                    uploadedFileType={uploadedFileType}
                    onUpdateTest={handleUpdateTest}
                  />
                </div>
              )}

              {/* Tab 4: Doctor Visit & Nearest Specialist */}
              {activeTab === "doctors" && (
                <div className="animate-in fade-in duration-200">
                  <DoctorVisitTab
                    report={report}
                    guidance={guidance}
                    country={country}
                    languageCode={languageCode}
                    uiLabels={summaryResponse?.ui_labels}
                    patientAddress={patientAddress}
                    onAddressChange={setPatientAddress}
                    patientCoords={patientCoords}
                    onCoordsChange={setPatientCoords}
                  />
                </div>
              )}

              {/* Tab 5: Diet & Wellbeing */}
              {activeTab === "wellbeing" && (
                <div className="animate-in fade-in duration-200">
                  <DietWellbeingTab
                    report={report}
                    guidance={guidance}
                    translatedBanner={summaryResponse?.banner}
                    uiLabels={summaryResponse?.ui_labels}
                    languageCode={languageCode}
                    country={country}
                    selectedAllergies={selectedAllergies}
                    onChangeAllergies={setSelectedAllergies}
                    customAllergies={customAllergies}
                    onChangeCustomAllergies={setCustomAllergies}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Persistent Disclaimer Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 mt-16 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
        <div className="flex items-center justify-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>ReportSaathi — Artificial Intelligence for Manufacturing and Mankind (AIMM 2026)</span>
        </div>
        <p className="max-w-2xl mx-auto px-4 text-[11px] leading-relaxed">
          Important Disclaimer: ReportSaathi provides informational explanations based strictly on values printed on your report. It does not provide medical diagnosis, treatment, or prescription advice. Always consult a licensed healthcare professional for any health concerns.
        </p>
      </footer>
    </div>
  );
}

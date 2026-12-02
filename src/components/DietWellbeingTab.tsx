"use client";

import React, { useState, useEffect, useMemo } from "react";
import type { ExtractedReport, GuidanceResult, BannerTranslation, SummaryResponse } from "@/lib/types";
import type { WellbeingPlanBase } from "@/lib/wellbeing/engine";
import { AllergySelect } from "./AllergySelect";
import { GuidanceBanner } from "./GuidanceBanner";
import { AudioPlayer } from "./AudioPlayer";
import languages from "@/lib/languages.json";
import {
  Apple,
  Dumbbell,
  HeartHandshake,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  Utensils,
} from "lucide-react";

interface WellbeingResponse extends WellbeingPlanBase {
  localizedFoods?: Record<string, { name: string; why: string }>;
  localizedLabels?: Record<string, string>;
  sampleDay: Record<string, string> | null;
  wellbeingHabits: string[];
  languageCode: string;
}

interface DietWellbeingTabProps {
  report: ExtractedReport;
  guidance: GuidanceResult;
  translatedBanner?: BannerTranslation | null;
  uiLabels?: SummaryResponse["ui_labels"];
  languageCode: string;
  country: string;
  selectedAllergies: string[];
  onChangeAllergies: (next: string[]) => void;
  customAllergies: string[];
  onChangeCustomAllergies: (next: string[]) => void;
}

export function DietWellbeingTab({
  report,
  guidance,
  translatedBanner,
  uiLabels,
  languageCode,
  country,
  selectedAllergies,
  onChangeAllergies,
  customAllergies,
  onChangeCustomAllergies,
}: DietWellbeingTabProps) {
  const [plan, setPlan] = useState<WellbeingResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showHidden, setShowHidden] = useState<boolean>(false);

  const currentLang = (languages as { code: string; rtl: boolean }[]).find(
    (l) => l.code === languageCode
  );
  const isRtl = currentLang?.rtl ?? false;

  // Debounced fetch (400ms) whenever allergies or language change
  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/wellbeing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            report,
            guidance,
            allergies: selectedAllergies,
            customAllergies,
            languageCode,
          }),
        });
        if (res.ok) {
          const data: WellbeingResponse = await res.json();
          setPlan(data);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.warn("Wellbeing fetch error:", err);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [report, guidance, selectedAllergies, customAllergies, languageCode]);

  const speechText = useMemo(() => {
    if (!plan) return "";
    if (plan.safetyGate === "LEVEL_4_EMERGENCY") {
      return "Please get medical care first. No diet or exercise plan is shown for emergency results.";
    }
    if (plan.safetyGate === "NARRATIVE_ONLY") {
      return "Diet and exercise suggestions need lab values, which this report does not contain.";
    }
    const parts: string[] = [];
    if (plan.focusAreas.length > 0) {
      parts.push(`Your Diet and Wellbeing Plan focuses on: ${plan.focusAreas.join(", ")}.`);
    }
    if (plan.sampleDay) {
      parts.push(`Sample day: Breakfast: ${plan.sampleDay.breakfast}. Lunch: ${plan.sampleDay.lunch}. Dinner: ${plan.sampleDay.dinner}.`);
    }
    if (plan.wellbeingHabits.length > 0) {
      parts.push(plan.wellbeingHabits.join(" "));
    }
    return parts.join(" ");
  }, [plan]);

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-5">
      {/* 1. Basis Card */}
      <div className="rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/60 dark:bg-sky-950/30 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Apple className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                PERSONALISED FOR YOUR REPORT
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {uiLabels?.wellbeingTitle &&
                !languageCode.startsWith("en") &&
                uiLabels.wellbeingTitle.toLowerCase() !== "your diet & wellbeing plan"
                  ? `${uiLabels.wellbeingTitle} (Your Diet & Wellbeing Plan)`
                  : "Your Diet & Wellbeing Plan"}
              </h3>
            </div>
          </div>
        </div>

        {/* Report-driven basis chips */}
        {guidance.triggers.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {guidance.triggers.map((t, idx) => (
              <span
                key={`${t.test}-${idx}`}
                className="text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800"
              >
                {t.status}: {t.test}
              </span>
            ))}
          </div>
        )}

        {/* Compact Guidance Banner if Level >= 2 */}
        {guidance.level >= 2 && (
          <div className="pt-1">
            <GuidanceBanner
              guidance={guidance}
              translatedBanner={translatedBanner}
              country={country}
              compact={true}
            />
          </div>
        )}
      </div>

      {/* 2. Allergy Card */}
      <AllergySelect
        languageCode={languageCode}
        title={uiLabels?.allergyTitle}
        selectedAllergies={selectedAllergies}
        onChangeAllergies={onChangeAllergies}
        customAllergies={customAllergies}
        onChangeCustomAllergies={onChangeCustomAllergies}
      />

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 animate-pulse">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-600">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Updating your personalised plan...</span>
          </div>
          <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
          <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
        </div>
      )}

      {/* Plan Content */}
      {!isLoading && plan && (
        <>
          {/* Safety Gate: Level 4 */}
          {plan.safetyGate === "LEVEL_4_EMERGENCY" && (
            <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-5 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-rose-900 dark:text-rose-100">
                  Please get medical care first
                </h4>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Your report shows critical findings. No diet or exercise plan is shown—please seek immediate medical attention.
                </p>
              </div>
            </div>
          )}

          {/* Safety Gate: Narrative Only */}
          {plan.safetyGate === "NARRATIVE_ONLY" && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs text-slate-600 dark:text-slate-300">
              Diet and exercise suggestions need lab values, which this report does not contain.
            </div>
          )}

          {/* Collapsible Hidden Items */}
          {plan.hiddenItems.length > 0 && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-2">
              <button
                type="button"
                onClick={() => setShowHidden(!showHidden)}
                className="w-full flex items-center justify-between text-xs font-semibold text-amber-900 dark:text-amber-200"
              >
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  Hidden because of your allergies ({plan.hiddenItems.length})
                </span>
                {showHidden ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showHidden && (
                <ul className="space-y-1 pt-2 border-t border-amber-200/60 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300">
                  {plan.hiddenItems.map((h) => (
                    <li key={`${h.kind}-${h.id}`}>
                      <strong>{h.name}</strong> — {h.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Safety Gate: Specialist-Guided Diet (Kidney/Liver) */}
          {plan.safetyGate === "SPECIALIST_GUIDED_DIET" && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-5 space-y-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Specialist-guided diet
              </h4>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Your report includes kidney or liver markers. Please ask your doctor or a registered dietitian for a tailored diet plan before making food changes.
              </p>
            </div>
          )}

          {/* 3. Diet Section */}
          {plan.safetyGate !== "LEVEL_4_EMERGENCY" &&
            plan.safetyGate !== "NARRATIVE_ONLY" &&
            plan.safetyGate !== "SPECIALIST_GUIDED_DIET" && (
              <div className="space-y-4">
                {(
                  [
                    { key: "fruits", label: "Fruits" },
                    { key: "vegetables", label: "Vegetables" },
                    { key: "grains_proteins", label: "Whole Grains & Proteins" },
                    { key: "hydration", label: "Hydration" },
                  ] as const
                ).map(({ key, label }) => {
                  const eatMore = plan.allowedEatMore[key] || [];
                  const limit = plan.allowedLimit[key] || [];
                  if (eatMore.length === 0 && limit.length === 0) return null;

                  return (
                    <div
                      key={key}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3"
                    >
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {plan.localizedLabels?.[key] &&
                        !languageCode.startsWith("en") &&
                        plan.localizedLabels[key].trim().toLowerCase() !== label.toLowerCase()
                          ? `${plan.localizedLabels[key]} (${label})`
                          : label}
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {eatMore.length > 0 && (
                          <div className="space-y-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                              {plan.localizedLabels?.eatMore &&
                              !languageCode.startsWith("en") &&
                              plan.localizedLabels.eatMore.trim().toLowerCase() !== "eat more"
                                ? `${plan.localizedLabels.eatMore} (Eat More)`
                                : "Eat More"}
                            </span>
                            <div className="space-y-2">
                              {eatMore.slice(0, 5).map((item) => {
                                const loc = plan.localizedFoods?.[item.id];
                                const englishName = item.name.replace(/\s*\([^)]*\)/g, "").trim();
                                const showEnglish =
                                  !languageCode.startsWith("en") &&
                                  loc?.name &&
                                  loc.name.trim().toLowerCase() !== englishName.toLowerCase();
                                const showWhyEnglish =
                                  !languageCode.startsWith("en") &&
                                  loc?.why &&
                                  loc.why.trim().toLowerCase() !== item.why.trim().toLowerCase();
                                return (
                                  <div
                                    key={item.id}
                                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-0.5"
                                  >
                                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                                      {showEnglish ? `${loc.name} (${englishName})` : englishName}
                                    </div>
                                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                      {showWhyEnglish ? loc.why : item.why}
                                    </div>
                                    {showWhyEnglish && (
                                      <div className="text-[10px] text-slate-400 dark:text-slate-500">
                                        {item.why}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {limit.length > 0 && (
                          <div className="space-y-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                              {plan.localizedLabels?.limit &&
                              !languageCode.startsWith("en") &&
                              plan.localizedLabels.limit.trim().toLowerCase() !== "limit"
                                ? `${plan.localizedLabels.limit} (Limit)`
                                : "Limit"}
                            </span>
                            <div className="space-y-2">
                              {limit.slice(0, 4).map((item) => {
                                const loc = plan.localizedFoods?.[item.id];
                                const englishName = item.name.replace(/\s*\([^)]*\)/g, "").trim();
                                const showEnglish =
                                  !languageCode.startsWith("en") &&
                                  loc?.name &&
                                  loc.name.trim().toLowerCase() !== englishName.toLowerCase();
                                const showWhyEnglish =
                                  !languageCode.startsWith("en") &&
                                  loc?.why &&
                                  loc.why.trim().toLowerCase() !== item.why.trim().toLowerCase();
                                return (
                                  <div
                                    key={item.id}
                                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-0.5"
                                  >
                                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                                      {showEnglish ? `${loc.name} (${englishName})` : englishName}
                                    </div>
                                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                      {showWhyEnglish ? loc.why : item.why}
                                    </div>
                                    {showWhyEnglish && (
                                      <div className="text-[10px] text-slate-400 dark:text-slate-500">
                                        {item.why}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Sample Day */}
                {plan.sampleDay && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-sky-600" />
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Sample Day (Built from Allowed Foods)
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                      {[
                        { label: "Breakfast", val: plan.sampleDay.breakfast },
                        { label: "Mid-Morning", val: plan.sampleDay.midMorning },
                        { label: "Lunch", val: plan.sampleDay.lunch },
                        { label: "Evening Snack", val: plan.sampleDay.eveningSnack },
                        { label: "Dinner", val: plan.sampleDay.dinner },
                      ].map(
                        (m) =>
                          m.val && (
                            <div
                              key={m.label}
                              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-1"
                            >
                              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                                {m.label}
                              </div>
                              <p className="text-slate-700 dark:text-slate-300">{m.val}</p>
                            </div>
                          )
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* 4. Exercise Section */}
          {plan.safetyGate !== "LEVEL_4_EMERGENCY" &&
            plan.safetyGate !== "NARRATIVE_ONLY" &&
            plan.safetyGate !== "SPECIALIST_GUIDED_DIET" && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-sky-600" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Exercise Suggestions
                  </h4>
                </div>

                {plan.safetyGate === "NO_EXERCISE_CARDIAC_OR_L3" ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                    Talk to your doctor before starting any exercise.
                  </p>
                ) : (
                  <>
                    {plan.safetyGate === "LIGHT_MODERATE_EXERCISE_L2" && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Light-to-moderate activity only. Stop and seek medical help if you feel chest pain, breathlessness, dizziness, or fainting.
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {plan.allowedExercises.slice(0, 6).map((ex) => (
                        <div
                          key={ex.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {ex.name}
                            </span>
                            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                              {ex.intensity}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            {ex.type} • {ex.duration} • {ex.frequency}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {ex.precautions}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

          {/* 5. Wellbeing Habits & Audio Player */}
          {plan.safetyGate !== "LEVEL_4_EMERGENCY" && plan.safetyGate !== "NARRATIVE_ONLY" && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-sky-600" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Daily Wellbeing Habits
                </h4>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {plan.wellbeingHabits.map((habit, i) => (
                  <li key={i}>{habit}</li>
                ))}
              </ul>
              {speechText && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Listen to this plan
                  </div>
                  <AudioPlayer speechText={speechText} languageCode={languageCode} />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* 6. Fixed Medicine, Healthcare Camp & Wellness Footer Notes */}
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5">
        <p className="font-semibold text-amber-900 dark:text-amber-200">
          Suggestion Disclaimer (For Patients & Healthcare Camps):
        </p>
        <p>
          These diet, allergy-filtered, and exercise suggestions are for general informational guidance only and are not a medical prescription. If you are at a healthcare camp, please confirm all food and care decisions with the camp doctor, dietitian, or person in charge.
        </p>
        <p>
          If you take regular medicines (for example blood thinners), check with your doctor before big diet changes. Always check food labels—allergy filtering depends on what you select.
        </p>
      </div>
    </div>
  );
}

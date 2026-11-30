"use client";

import React, { useState } from "react";
import type { BannerTranslation, GuidanceResult, Level } from "@/lib/types";
import { bannerTemplates } from "@/lib/bannerTemplates";
import guidanceConfig from "@/lib/guidance.config.json";
import {
  CheckCircle2,
  Info,
  AlertTriangle,
  AlertCircle,
  PhoneCall,
  ChevronDown,
  ChevronUp,
  X,
  ShieldAlert,
} from "lucide-react";

interface GuidanceBannerProps {
  guidance: GuidanceResult;
  translatedBanner?: BannerTranslation | null;
  country?: string;
  compact?: boolean;
}

const LEVEL_STYLES: Record<
  Level,
  {
    bg: string;
    border: string;
    text: string;
    badge: string;
    icon: React.ElementType;
  }
> = {
  0: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    border: "border-emerald-200 dark:border-emerald-800/80",
    text: "text-emerald-950 dark:text-emerald-100",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
    icon: CheckCircle2,
  },
  1: {
    bg: "bg-sky-50 dark:bg-sky-950/40",
    border: "border-sky-200 dark:border-sky-800/80",
    text: "text-sky-950 dark:text-sky-100",
    badge: "bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200",
    icon: Info,
  },
  2: {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    border: "border-amber-200 dark:border-amber-800/80",
    text: "text-amber-950 dark:text-amber-100",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
    icon: AlertTriangle,
  },
  3: {
    bg: "bg-orange-50 dark:bg-orange-950/50",
    border: "border-orange-300 dark:border-orange-700",
    text: "text-orange-950 dark:text-orange-100",
    badge: "bg-orange-200 text-orange-900 dark:bg-orange-900 dark:text-orange-100 font-bold",
    icon: AlertCircle,
  },
  4: {
    bg: "bg-rose-50 dark:bg-rose-950/60",
    border: "border-rose-400 dark:border-rose-600",
    text: "text-rose-950 dark:text-rose-100",
    badge: "bg-rose-200 text-rose-900 dark:bg-rose-900 dark:text-rose-100 font-extrabold animate-pulse",
    icon: ShieldAlert,
  },
};

export function GuidanceBanner({
  guidance,
  translatedBanner,
  country = "IN",
  compact = false,
}: GuidanceBannerProps) {
  const [isDismissed, setIsDismissed] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const level = guidance.level;
  const style = LEVEL_STYLES[level];
  const Icon = style.icon;

  const emergencyNumber =
    guidanceConfig.emergency.numbers[
      country as keyof typeof guidanceConfig.emergency.numbers
    ] || "112";

  // Use translated banner if available, otherwise fallback to English template
  const englishTemplate = bannerTemplates[level];
  const headline = translatedBanner?.headline || englishTemplate.headline;
  const doctorVisit = translatedBanner?.doctorVisit || englishTemplate.doctorVisit;
  const meaning = translatedBanner?.meaning || englishTemplate.meaning;
  const steps = translatedBanner?.steps || englishTemplate.steps;
  const symptoms = translatedBanner?.symptoms || englishTemplate.symptoms;
  const symptomsTitle =
    translatedBanner?.symptomsTitle ||
    englishTemplate.symptomsTitle ||
    "Get emergency help right away if you have:";
  const footer = translatedBanner?.footer || englishTemplate.footer;

  // Level 3 & 4 are sticky and cannot be dismissed
  const isSticky = level >= 3 && !compact;
  const isDismissible = level <= 1;

  if (isDismissed && isDismissible) {
    return (
      <div className="w-full flex justify-end">
        <button
          onClick={() => setIsDismissed(false)}
          className="text-xs px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors"
        >
          Show Guidance Banner ({guidance.levelName})
        </button>
      </div>
    );
  }

  // Compact Mode for Zero-Scroll Dashboard
  if (compact) {
    return (
      <div
        role={level >= 3 ? "alert" : "region"}
        aria-live={level >= 3 ? "assertive" : "polite"}
        className={`w-full rounded-2xl border ${style.border} ${style.bg} ${style.text} p-4 sm:p-5 shadow-xs transition-all`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 shadow-xs shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-md ${style.badge}`}>
                  Level {level} • {guidance.levelName.replace(/_/g, " ")}
                </span>
                <span className="text-xs font-semibold opacity-90">
                  Doctor visit: <strong className="underline underline-offset-2">{doctorVisit}</strong>
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight mt-0.5">
                {headline}
              </h2>
              <p className="text-xs opacity-90 mt-0.5 max-w-2xl">{meaning}</p>
            </div>
          </div>

          {level === 4 && (
            <a
              href={`tel:${emergencyNumber}`}
              className="px-4 py-2 bg-rose-600 text-white font-bold rounded-xl text-xs shadow-xs hover:bg-rose-700 transition-colors shrink-0 flex items-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Dial {emergencyNumber} Now</span>
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role={level >= 3 ? "alert" : "region"}
      aria-live={level >= 3 ? "assertive" : "polite"}
      className={`w-full rounded-2xl border ${style.border} ${style.bg} ${
        style.text
      } p-4 sm:p-6 shadow-sm transition-all ${
        isSticky ? "sticky top-4 z-40 shadow-lg backdrop-blur-xs" : ""
      }`}
    >
      {/* Header section */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 shadow-xs shrink-0">
            <Icon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-md ${style.badge}`}>
                Level {level} • {guidance.levelName.replace(/_/g, " ")}
              </span>
              <span className="text-xs font-semibold opacity-90">
                Doctor visit: <strong className="underline underline-offset-2">{doctorVisit}</strong>
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight mt-1">
              {headline}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {level === 2 && (
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              aria-label={isCollapsed ? "Expand banner" : "Collapse banner"}
            >
              {isCollapsed ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </button>
          )}
          {isDismissible && (
            <button
              onClick={() => setIsDismissed(true)}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              aria-label="Dismiss banner"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible body */}
      {!isCollapsed && (
        <div className="mt-4 space-y-4 text-xs sm:text-sm">
          {/* Plain meaning */}
          <p className="leading-relaxed opacity-90">{meaning}</p>

          {/* Level 4 Emergency call to action button */}
          {level === 4 && (
            <div className="p-3.5 rounded-xl bg-rose-600 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-2.5">
                <PhoneCall className="w-5 h-5 shrink-0" />
                <div>
                  <span className="font-bold block text-sm">Emergency Medical Attention Needed</span>
                  <span className="text-xs text-rose-100">
                    Call emergency services or reach the nearest hospital immediately
                  </span>
                </div>
              </div>
              <a
                href={`tel:${emergencyNumber}`}
                className="px-4 py-2 bg-white text-rose-700 font-bold rounded-lg text-xs shadow-xs hover:bg-rose-50 transition-colors shrink-0"
              >
                Dial {emergencyNumber} Now
              </a>
            </div>
          )}

          {/* What to do steps */}
          {steps.length > 0 && (
            <div className="p-3.5 rounded-xl bg-white/60 dark:bg-slate-900/60 border border-black/5 dark:border-white/5">
              <h4 className="font-bold text-xs uppercase tracking-wider mb-2">
                What you should do:
              </h4>
              <ol className="list-decimal list-inside space-y-1 text-xs opacity-90">
                {steps.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step.replace("{{emergency_number}}", emergencyNumber).replace("{{level2_timeframe}}", "within the next few days").replace("{{level3_timeframe}}", "today or tomorrow")}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Triggering results from data */}
          {guidance.triggers.length > 0 && (
            <div>
              <h4 className="font-bold text-xs uppercase tracking-wider mb-1.5 opacity-80">
                Results that triggered this guidance:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {guidance.triggers.map((trig, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-black/5 dark:border-white/5 flex items-center justify-between"
                  >
                    <div>
                      <span className="font-semibold block">{trig.test}</span>
                      <span className="text-[11px] opacity-75">{trig.reason}</span>
                    </div>
                    <div className="text-right ml-2 shrink-0">
                      <span className="font-bold">
                        {trig.value} {trig.unit || ""}
                      </span>
                      <span className="block text-[10px] uppercase font-semibold">
                        {trig.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Unassessed items */}
          {guidance.unassessed.length > 0 && (
            <div className="text-xs p-2.5 rounded-lg bg-black/5 dark:bg-white/5">
              <span className="font-semibold block mb-0.5">Could not be fully checked:</span>
              <ul className="list-disc list-inside text-[11px] opacity-80 space-y-0.5">
                {guidance.unassessed.map((un, idx) => (
                  <li key={idx}>
                    {un.test}: {un.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Red flag symptoms */}
          {symptoms && symptoms.length > 0 && (
            <div className="pt-1 text-[11px] opacity-75">
              <span className="font-semibold">{symptomsTitle} </span>
              <span>{symptoms.join(", ")}.</span>
            </div>
          )}

          {/* Footer disclaimer */}
          <div className="pt-2 border-t border-black/10 dark:border-white/10 text-[10px] opacity-60">
            {footer} (Rule set version: {guidance.ruleSetVersion})
          </div>
        </div>
      )}
    </div>
  );
}

interface GuidanceTriggersAndStepsProps {
  guidance: GuidanceResult;
  translatedBanner?: BannerTranslation | null;
  country?: string;
}

export function GuidanceTriggersAndSteps({
  guidance,
  translatedBanner,
  country = "IN",
}: GuidanceTriggersAndStepsProps) {
  const level = guidance.level;
  const englishTemplate = bannerTemplates[level];
  const steps = translatedBanner?.steps || englishTemplate.steps;
  const symptoms = translatedBanner?.symptoms || englishTemplate.symptoms;
  const symptomsTitle =
    translatedBanner?.symptomsTitle ||
    englishTemplate.symptomsTitle ||
    "Get emergency help right away if you have:";

  const emergencyNumber =
    guidanceConfig.emergency.numbers[
      country as keyof typeof guidanceConfig.emergency.numbers
    ] || "112";

  return (
    <div className="space-y-4">
      {/* What to do steps */}
      {steps.length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
            What you should do:
          </h4>
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            {steps.map((step, idx) => (
              <li key={idx} className="leading-relaxed">
                {step
                  .replace("{{emergency_number}}", emergencyNumber)
                  .replace("{{level2_timeframe}}", "within the next few days")
                  .replace("{{level3_timeframe}}", "today or tomorrow")}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Triggering results from data */}
      {guidance.triggers.length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
            Results that triggered this guidance ({guidance.triggers.length}):
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {guidance.triggers.map((trig, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between"
              >
                <div>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                    {trig.test}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {trig.reason}
                  </span>
                </div>
                <div className="text-right ml-2 shrink-0">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {trig.value} {trig.unit || ""}
                  </span>
                  <span className="block text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400">
                    {trig.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unassessed items */}
      {guidance.unassessed.length > 0 && (
        <div className="text-xs p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200">
          <span className="font-semibold block mb-1">Could not be fully checked:</span>
          <ul className="list-disc list-inside text-[11px] opacity-90 space-y-0.5">
            {guidance.unassessed.map((un, idx) => (
              <li key={idx}>
                {un.test}: {un.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Red flag symptoms */}
      {symptoms && symptoms.length > 0 && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {symptomsTitle}{" "}
          </span>
          <span>{symptoms.join(", ")}.</span>
        </div>
      )}
    </div>
  );
}

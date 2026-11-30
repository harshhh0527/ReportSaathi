"use client";

import React from "react";
import type { SummaryResponse } from "@/lib/types";
import languages from "@/lib/languages.json";
import { Sparkles, Globe } from "lucide-react";

interface SummaryCardProps {
  summaryResponse: SummaryResponse | null;
  languageCode: string;
  isLoading?: boolean;
}

export function SummaryCard({
  summaryResponse,
  languageCode,
  isLoading = false,
}: SummaryCardProps) {
  const currentLang = (languages as { code: string; englishName: string; nativeName: string; rtl: boolean }[]).find(
    (l) => l.code === languageCode
  );
  const isRtl = currentLang?.rtl ?? false;

  if (isLoading) {
    return (
      <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs animate-pulse space-y-4">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-800" />
          <div className="w-32 h-4 rounded-md bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="space-y-2">
          <div className="w-full h-3.5 rounded-md bg-slate-100 dark:bg-slate-800" />
          <div className="w-5/6 h-3.5 rounded-md bg-slate-100 dark:bg-slate-800" />
          <div className="w-4/6 h-3.5 rounded-md bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (!summaryResponse) return null;

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4 transition-all"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400 font-bold text-sm">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{summaryResponse.ui_labels.summaryTitle || "AI Report Explanation"}</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 rounded-lg">
          <Globe className="w-3.5 h-3.5" />
          <span>
            {currentLang?.nativeName} ({currentLang?.englishName})
          </span>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line font-normal">
        {summaryResponse.summary}
      </p>

      <div className="pt-2 text-[11px] text-slate-400 border-t border-slate-100 dark:border-slate-800 italic">
        {summaryResponse.ui_labels.disclaimer}
      </div>
    </div>
  );
}

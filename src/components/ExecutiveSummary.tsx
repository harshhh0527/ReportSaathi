"use client";

import React from "react";
import type { SummaryResponse } from "@/lib/types";
import languages from "@/lib/languages.json";
import { Sparkles, Globe, FileText, Loader2 } from "lucide-react";
import { AudioPlayer } from "./AudioPlayer";

interface ExecutiveSummaryProps {
  summaryResponse: SummaryResponse | null;
  speechText: string;
  languageCode: string;
  isLoading?: boolean;
}

export function ExecutiveSummary({
  summaryResponse,
  speechText,
  languageCode,
  isLoading = false,
}: ExecutiveSummaryProps) {
  const currentLang = (
    languages as {
      code: string;
      englishName: string;
      nativeName: string;
      rtl: boolean;
    }[]
  ).find((l) => l.code === languageCode);

  const isRtl = currentLang?.rtl ?? false;

  if (isLoading) {
    return (
      <div className="w-full rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 p-5 shadow-xs space-y-3 animate-in fade-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 text-sky-600 dark:text-sky-400 animate-spin" />
            <span className="text-xs font-semibold text-sky-900 dark:text-sky-200">
              Translating report summary to {currentLang?.nativeName || "selected language"} ({currentLang?.englishName || languageCode})...
            </span>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-wider text-sky-500">
            Translating
          </span>
        </div>
        <div className="space-y-2 animate-pulse pt-1">
          <div className="w-full h-3 rounded-md bg-slate-200 dark:bg-slate-800" />
          <div className="w-11/12 h-3 rounded-md bg-slate-200 dark:bg-slate-800" />
          <div className="w-4/5 h-3 rounded-md bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (!summaryResponse) return null;

  return (
    <section
      dir={isRtl ? "rtl" : "ltr"}
      aria-label="Executive Summary and Voice Player"
      className="w-full rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-4 transition-all"
    >
      {/* Header bar: Title + Language Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <span>{summaryResponse.ui_labels.summaryTitle || "Report Summary"}</span>
              <span className="text-[10px] font-semibold tracking-wide uppercase px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                1-Min Read
              </span>
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 rounded-lg">
          <Globe className="w-3.5 h-3.5" />
          <span className="font-medium">
            {currentLang?.nativeName} ({currentLang?.englishName})
          </span>
        </div>
      </div>

      {/* The 1-Paragraph Executive Summary */}
      <div className="relative">
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 font-normal">
          {summaryResponse.summary}
        </p>
      </div>

      {/* Integrated Audio Voice Player */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
        <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-sky-500" />
          <span>Listen to Voice Explanation</span>
        </div>
        <AudioPlayer
          speechText={speechText}
          languageCode={languageCode}
          disabled={isLoading}
        />
      </div>
    </section>
  );
}

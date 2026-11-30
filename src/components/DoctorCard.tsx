"use client";

import React from "react";
import type { SummaryResponse } from "@/lib/types";
import { HelpCircle, HeartPulse } from "lucide-react";
import languages from "@/lib/languages.json";

interface DoctorCardProps {
  summaryResponse: SummaryResponse | null;
  languageCode: string;
}

export function DoctorCard({
  summaryResponse,
  languageCode,
}: DoctorCardProps) {
  if (!summaryResponse) return null;

  const currentLang = (languages as { code: string; rtl: boolean }[]).find(
    (l) => l.code === languageCode
  );
  const isRtl = currentLang?.rtl ?? false;

  const questions = summaryResponse.doctor_questions || [];
  const tips = summaryResponse.lifestyle_tips || [];

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs"
    >
      {/* Questions for doctor */}
      {questions.length > 0 && (
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <HelpCircle className="w-4 h-4 text-sky-500 shrink-0" />
            <span>
              {summaryResponse.ui_labels.doctorQuestionsTitle ||
                "Questions to ask your doctor"}
            </span>
          </div>
          <ul className="space-y-2 text-slate-700 dark:text-slate-300">
            {questions.map((q, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40"
              >
                <span className="font-semibold text-sky-600 dark:text-sky-400">
                  {idx + 1}.
                </span>
                <span className="leading-relaxed">{q}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* General non-medicinal lifestyle pointers */}
      {tips.length > 0 && (
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <HeartPulse className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>General Lifestyle & Wellness Pointers</span>
          </div>
          <ul className="space-y-2 text-slate-700 dark:text-slate-300">
            {tips.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40"
              >
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  •
                </span>
                <span className="leading-relaxed">{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

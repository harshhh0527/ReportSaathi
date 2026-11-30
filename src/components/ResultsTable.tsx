"use client";

import React, { useMemo } from "react";
import type { ExtractedReport, ExtractedTest, TestStatus } from "@/lib/types";
import { CheckCircle2, AlertTriangle, ArrowDown, ArrowUp, HelpCircle } from "lucide-react";

interface ResultsTableProps {
  report: ExtractedReport;
}

function StatusBadge({ status }: { status: TestStatus }) {
  switch (status) {
    case "NORMAL":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
          <CheckCircle2 className="w-3 h-3" />
          Normal
        </span>
      );
    case "LOW":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
          <ArrowDown className="w-3 h-3" />
          Low
        </span>
      );
    case "HIGH":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
          <ArrowUp className="w-3 h-3" />
          High
        </span>
      );
    case "ABNORMAL":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
          <AlertTriangle className="w-3 h-3" />
          Abnormal
        </span>
      );
    case "NO_RANGE":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
          <HelpCircle className="w-3 h-3" />
          No range
        </span>
      );
    case "UNREADABLE":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
          Unreadable
        </span>
      );
    default:
      return null;
  }
}

export function ResultsTable({ report }: ResultsTableProps) {
  // Group tests by panel or category
  const groupedPanels = useMemo(() => {
    const map = new Map<string, ExtractedTest[]>();

    for (const test of report.tests) {
      const panel = test.panel || report.report_category || "Other tests";
      if (!map.has(panel)) {
        map.set(panel, []);
      }
      map.get(panel)!.push(test);
    }

    return Array.from(map.entries());
  }, [report.tests, report.report_category]);

  return (
    <div className="space-y-6">
      {/* Report metadata header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
        <div>
          <span className="text-slate-400 block">Report Type</span>
          <span className="font-semibold text-slate-900 dark:text-white text-sm">
            {report.report_type}
          </span>
        </div>
        {report.lab_name && (
          <div>
            <span className="text-slate-400 block">Laboratory</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {report.lab_name}
            </span>
          </div>
        )}
        {report.report_date && (
          <div>
            <span className="text-slate-400 block">Report Date</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {report.report_date}
            </span>
          </div>
        )}
        <div>
          <span className="text-slate-400 block">Results Extracted</span>
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {report.tests.length} tests {report.rows_seen > 0 ? `(${report.rows_seen} rows seen)` : ""}
          </span>
        </div>
      </div>

      {/* Structured Lab Tests Groups */}
      {groupedPanels.map(([panelName, tests]) => (
        <div
          key={panelName}
          className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900"
        >
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {panelName}
            </h3>
            <span className="text-xs text-slate-400">{tests.length} tests</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                  <th className="py-2.5 px-4 font-semibold">Test Name</th>
                  <th className="py-2.5 px-4 font-semibold">Result</th>
                  <th className="py-2.5 px-4 font-semibold">Unit</th>
                  <th className="py-2.5 px-4 font-semibold">Reference Range</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {tests.map((t, idx) => (
                  <tr
                    key={`${t.name}-${idx}`}
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                      {t.name}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {t.value !== null
                        ? t.value
                        : t.result_text || (t.unreadable ? "—" : "—")}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">
                      {t.unit || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">
                      {t.ref_low !== null && t.ref_high !== null
                        ? `${t.ref_low} – ${t.ref_high}`
                        : t.ref_text || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <StatusBadge status={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {/* Narratives Section (Imaging / Pathology / ECG) */}
      {report.narratives && report.narratives.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Narrative Findings & Impression
          </h3>
          {report.narratives.map((narrative, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {narrative.modality || "Report"} — {narrative.section}
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-medium ${
                    narrative.assessment === "NORMAL"
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                      : narrative.assessment === "ABNORMAL"
                      ? "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {narrative.assessment}
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {narrative.text}
              </p>
              {narrative.supporting_quote && (
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-slate-500 italic border-l-2 border-slate-300 dark:border-slate-700">
                  &ldquo;{narrative.supporting_quote}&rdquo;
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Cultures Section (Microbiology) */}
      {report.cultures && report.cultures.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Microbiology Culture & Sensitivity
          </h3>
          {report.cultures.map((culture, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Specimen: {culture.specimen}
                  </span>
                  <p className="text-slate-500">
                    Growth: <span className="font-medium text-slate-800 dark:text-slate-200">{culture.growth}</span>
                    {culture.organism ? ` (${culture.organism})` : ""}
                  </p>
                </div>
              </div>

              {culture.susceptibility.length > 0 && (
                <div className="mt-2">
                  <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                    Antibiotic Sensitivity Table (Shown as printed, never modified)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {culture.susceptibility.map((s, sIdx) => (
                      <div
                        key={sIdx}
                        className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                      >
                        <span className="text-slate-700 dark:text-slate-300 truncate">
                          {s.antibiotic}
                        </span>
                        <span
                          className={`font-bold ml-1.5 px-1.5 py-0.5 rounded text-[10px] ${
                            s.result === "S"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : s.result === "R"
                              ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {s.result}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

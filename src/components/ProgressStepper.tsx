"use client";

import React from "react";
import { Loader2, CheckCircle2 } from "lucide-react";

export type StepKey = "reading" | "checking" | "translating";

interface ProgressStepperProps {
  currentStep: StepKey;
  languageName?: string;
}

export function ProgressStepper({
  currentStep,
  languageName = "selected language",
}: ProgressStepperProps) {
  const steps: { key: StepKey; label: string; desc: string }[] = [
    {
      key: "reading",
      label: "Reading report",
      desc: "Analyzing document image and extracting test results",
    },
    {
      key: "checking",
      label: "Checking clinical values",
      desc: "Computing severity levels, reference ranges and safety rules",
    },
    {
      key: "translating",
      label: `Preparing in ${languageName}`,
      desc: "Translating guidance banner and generating speech summary",
    },
  ];

  const getStepState = (stepKey: StepKey) => {
    if (currentStep === stepKey) return "active";
    if (
      (currentStep === "checking" && stepKey === "reading") ||
      (currentStep === "translating" &&
        (stepKey === "reading" || stepKey === "checking"))
    ) {
      return "completed";
    }
    return "pending";
  };

  return (
    <div className="w-full max-w-xl mx-auto p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-6">
      <div className="text-center space-y-1">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Processing Your Medical Report
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Please wait while our clinical rules evaluate your results
        </p>
      </div>

      <div className="space-y-4">
        {steps.map((step, idx) => {
          const state = getStepState(step.key);
          return (
            <div key={step.key} className="flex items-start gap-3.5">
              <div className="flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    state === "completed"
                      ? "bg-emerald-600 text-white"
                      : state === "active"
                      ? "bg-sky-600 text-white animate-pulse"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                  }`}
                >
                  {state === "completed" ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : state === "active" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    idx + 1
                  )}
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`w-0.5 h-6 my-1 transition-all ${
                      state === "completed"
                        ? "bg-emerald-500"
                        : "bg-slate-200 dark:bg-slate-800"
                    }`}
                  />
                )}
              </div>

              <div className="flex-1 pt-0.5">
                <p
                  className={`text-xs font-semibold ${
                    state === "active"
                      ? "text-sky-600 dark:text-sky-400 font-bold"
                      : state === "completed"
                      ? "text-slate-800 dark:text-slate-200"
                      : "text-slate-400"
                  }`}
                >
                  {step.label}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {step.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

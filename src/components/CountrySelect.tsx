"use client";

import React from "react";
import guidanceConfig from "@/lib/guidance.config.json";

interface CountrySelectProps {
  selectedCountry: string;
  onSelect: (country: string) => void;
  disabled?: boolean;
}

const COUNTRY_NAMES: Record<string, string> = {
  IN: "India (112)",
  US: "United States (911)",
  UK: "United Kingdom (999)",
  EU: "European Union (112)",
  AU: "Australia (000)",
  AE: "UAE (998)",
};

export function CountrySelect({
  selectedCountry,
  onSelect,
  disabled = false,
}: CountrySelectProps) {
  const countries = Object.keys(guidanceConfig.emergency.numbers);

  return (
    <div className="w-full sm:w-48">
      <label
        htmlFor="country-select"
        className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
      >
        Emergency / आपातकाल
      </label>
      <select
        id="country-select"
        value={selectedCountry}
        disabled={disabled}
        onChange={(e) => onSelect(e.target.value)}
        className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 focus:outline-hidden focus:ring-2 focus:ring-sky-500 transition-all disabled:opacity-50"
      >
        {countries.map((code) => (
          <option key={code} value={code}>
            {COUNTRY_NAMES[code] || `${code} (${guidanceConfig.emergency.numbers[code as keyof typeof guidanceConfig.emergency.numbers]})`}
          </option>
        ))}
      </select>
    </div>
  );
}

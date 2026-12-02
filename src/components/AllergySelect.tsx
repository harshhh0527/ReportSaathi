"use client";

import React, { useState, useMemo, useEffect } from "react";
import allergensData from "@/lib/wellbeing/allergens.json";
import { Search, X, Plus, ShieldAlert } from "lucide-react";

interface AllergySelectProps {
  languageCode?: string;
  title?: string;
  selectedAllergies: string[];
  onChangeAllergies: (next: string[]) => void;
  customAllergies: string[];
  onChangeCustomAllergies: (next: string[]) => void;
}

export function AllergySelect({
  languageCode = "en-IN",
  title,
  selectedAllergies,
  onChangeAllergies,
  customAllergies,
  onChangeCustomAllergies,
}: AllergySelectProps) {
  const [search, setSearch] = useState("");
  const [customInput, setCustomInput] = useState("");
  const [translatedLabels, setTranslatedLabels] = useState<Record<string, string>>({});

  useEffect(() => {
    if (languageCode.startsWith("en")) {
      setTranslatedLabels({});
      return;
    }
    const controller = new AbortController();
    fetch("/api/allergies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ languageCode }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.labels) setTranslatedLabels(d.labels);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [languageCode]);

  const formatLabel = (id: string, englishLabel: string) => {
    const loc = translatedLabels[id];
    if (loc && !languageCode.startsWith("en") && loc.trim().toLowerCase() !== englishLabel.trim().toLowerCase()) {
      return `${loc} (${englishLabel})`;
    }
    return englishLabel;
  };

  const isNoneSelected = selectedAllergies.includes("none");

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allergensData.groups;
    return allergensData.groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.id.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [search]);

  const toggleAllergy = (id: string) => {
    if (id === "none") {
      onChangeAllergies(isNoneSelected ? [] : ["none"]);
      onChangeCustomAllergies([]);
      return;
    }

    const withoutNone = selectedAllergies.filter((a) => a !== "none");
    if (withoutNone.includes(id)) {
      onChangeAllergies(withoutNone.filter((a) => a !== id));
    } else {
      onChangeAllergies([...withoutNone, id]);
    }
  };

  const addCustomAllergy = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (isNoneSelected) {
      onChangeAllergies([]);
    }
    if (!customAllergies.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      onChangeCustomAllergies([...customAllergies, trimmed]);
    }
    setCustomInput("");
  };

  const handleClear = () => {
    onChangeAllergies([]);
    onChangeCustomAllergies([]);
    setSearch("");
    setCustomInput("");
  };

  const allLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of allergensData.groups) {
      for (const item of g.items) {
        map.set(item.id, item.label);
      }
    }
    return map;
  }, []);

  return (
    <div
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4"
      role="region"
      aria-label="Allergy selection"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {title && !languageCode.startsWith("en") && title.toLowerCase() !== "if you have any allergy, please select"
              ? `${title} (If you have any allergy, please select)`
              : "If you have any allergy, please select"}
          </h3>
        </div>
        {(selectedAllergies.length > 0 || customAllergies.length > 0) && (
          <button
            type="button"
            onClick={handleClear}
            className="text-xs font-semibold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Selected Chips */}
      {(selectedAllergies.length > 0 || customAllergies.length > 0) && (
        <div className="flex flex-wrap gap-1.5" aria-live="polite">
          {selectedAllergies.map((id) => (
            <span
              key={id}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-xs font-medium text-sky-800 dark:text-sky-200"
            >
              <span>{id === "none" ? "None" : allLabelMap.get(id) || id}</span>
              <button
                type="button"
                onClick={() => toggleAllergy(id)}
                aria-label={`Remove ${id}`}
                className="hover:text-rose-500"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {customAllergies.map((term) => (
            <span
              key={term}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-200"
            >
              <span>{term}</span>
              <button
                type="button"
                onClick={() =>
                  onChangeCustomAllergies(customAllergies.filter((c) => c !== term))
                }
                aria-label={`Remove custom allergy ${term}`}
                className="hover:text-rose-500"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search & None Option */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search allergies (e.g. peanut, milk, latex, banana)..."
            aria-label="Search allergies"
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={isNoneSelected}
            onChange={() => toggleAllergy("none")}
            className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
          />
          <span>None</span>
        </label>
      </div>

      {/* Grouped Checkboxes */}
      <div className="max-h-56 overflow-y-auto space-y-3 pr-1">
        {filteredGroups.map((group) => (
          <div key={group.id} className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {formatLabel(group.id, group.label)}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
              {group.items.map((item) => {
                const checked = selectedAllergies.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? "border-sky-500 bg-sky-50/70 dark:bg-sky-950/50 text-sky-900 dark:text-sky-100 font-medium"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAllergy(item.id)}
                      className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                    />
                    <span className="truncate">{formatLabel(item.id, item.label)}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Other Custom Free-Text Allergy */}
      <div className="flex gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustomAllergy();
            }
          }}
          placeholder="Other allergy (type & press Add)..."
          aria-label="Other custom allergy"
          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
        <button
          type="button"
          onClick={addCustomAllergy}
          disabled={!customInput.trim()}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-xs font-semibold text-white transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>
    </div>
  );
}

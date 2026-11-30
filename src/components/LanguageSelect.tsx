"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import type { LanguageResponseItem } from "@/app/api/languages/route";
import { Search, ChevronDown, Check, Volume2, FileText } from "lucide-react";

interface LanguageSelectProps {
  selectedCode: string;
  onSelect: (code: string) => void;
  disabled?: boolean;
}

export function LanguageSelect({
  selectedCode,
  onSelect,
  disabled = false,
}: LanguageSelectProps) {
  const [languages, setLanguages] = useState<LanguageResponseItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    fetch("/api/languages")
      .then((res) => res.json())
      .then((data: LanguageResponseItem[]) => {
        setLanguages(data);

        // Only initialize default or stored language once on mount
        if (!hasInitializedRef.current) {
          hasInitializedRef.current = true;
          const stored =
            typeof window !== "undefined"
              ? localStorage.getItem("reportsaathi_lang")
              : null;
          if (stored && data.some((l) => l.code === stored)) {
            onSelectRef.current(stored);
          } else if (!selectedCode) {
            const browserLang =
              typeof navigator !== "undefined" ? navigator.language : "en-IN";
            const match =
              data.find((l) => l.code === browserLang) ||
              data.find((l) => l.code.startsWith(browserLang.split("-")[0]));
            onSelectRef.current(match ? match.code : "en-IN");
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load languages:", err);
      });
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedLang = useMemo(
    () => languages.find((l) => l.code === selectedCode),
    [languages, selectedCode]
  );

  const filteredLanguages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      // Sort voice-enabled first, then alphabetical by English name
      return [...languages].sort((a, b) => {
        if (a.voiceEnabled !== b.voiceEnabled) {
          return a.voiceEnabled ? -1 : 1;
        }
        return a.englishName.localeCompare(b.englishName);
      });
    }
    return languages.filter(
      (l) =>
        l.englishName.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [languages, search]);

  const handleSelect = (code: string) => {
    onSelect(code);
    localStorage.setItem("reportsaathi_lang", code);
    setIsOpen(false);
    setSearch("");
  };

  return (
    <div className="relative w-full sm:w-72" ref={dropdownRef}>
      <label
        htmlFor="language-select"
        className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
      >
        Language / भाषा
      </label>
      <button
        id="language-select"
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium shadow-xs hover:border-slate-300 dark:hover:border-slate-700 focus:outline-hidden focus:ring-2 focus:ring-sky-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-2 truncate">
          {selectedLang ? (
            <>
              <span className="font-semibold text-slate-900 dark:text-white">
                {selectedLang.nativeName}
              </span>
              <span className="text-slate-400 dark:text-slate-500 text-xs">
                ({selectedLang.englishName})
              </span>
              {selectedLang.voiceEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
            </>
          ) : (
            <span className="text-slate-400">Select language...</span>
          )}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-1.5 w-full sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden animate-in fade-in-50 zoom-in-95">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search language / भाषा खोजें..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/60 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-sky-500"
              />
            </div>
          </div>

          <ul
            role="listbox"
            className="max-h-64 overflow-y-auto p-1.5 divide-y divide-slate-50 dark:divide-slate-800/40 text-xs"
          >
            {filteredLanguages.length === 0 ? (
              <li className="p-3 text-center text-slate-400">
                No matching language found
              </li>
            ) : (
              filteredLanguages.map((lang) => {
                const isSelected = lang.code === selectedCode;
                return (
                  <li
                    key={lang.code}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(lang.code)}
                    className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 font-semibold"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="text-sm">{lang.nativeName}</span>
                      <span className="text-slate-400 text-xs">
                        ({lang.englishName})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {lang.voiceEnabled ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <Volume2 className="w-2.5 h-2.5" />
                          Voice
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Text only
                        </span>
                      )}
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 ml-1" />
                      )}
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

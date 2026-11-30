import hematologyCatalog from "./catalog/hematology.json";
import chemistryCatalog from "./catalog/chemistry.json";
import type { ResultType } from "./types";

export interface CatalogEntry {
  key: string;
  displayName: string;
  synonyms: string[];
  category: string;
  panels: string[];
  resultType: ResultType;
  commonUnits: string[];
  sanityBounds: { min: number | null; max: number | null } | null;
  qualitativeNormal: string | null;
  escalationOverride: {
    criticalLow: number | null;
    criticalHigh: number | null;
  } | null;
}

// Combined catalog pool
const allEntries: CatalogEntry[] = [
  ...(hematologyCatalog as CatalogEntry[]),
  ...(chemistryCatalog as CatalogEntry[]),
];

/**
 * Normalizes test name string for resilient matching across lab formats.
 */
function normalizeName(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b(serum|total|s\.|blood)\b/g, "")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

// Pre-built normalized lookup map
const lookupMap = new Map<string, CatalogEntry>();

for (const entry of allEntries) {
  lookupMap.set(normalizeName(entry.key), entry);
  lookupMap.set(normalizeName(entry.displayName), entry);
  for (const syn of entry.synonyms) {
    lookupMap.set(normalizeName(syn), entry);
  }
}

/**
 * Matches a printed test name to its canonical Test Catalog entry.
 * Returns null if not in catalog (tests not in catalog are preserved as 'Other tests').
 */
export function matchCatalogTest(printedName: string): CatalogEntry | null {
  if (!printedName) return null;
  const norm = normalizeName(printedName);
  return lookupMap.get(norm) ?? null;
}

export function getAllCatalogEntries(): CatalogEntry[] {
  return allEntries;
}

import type { ExtractedReport, GuidanceResult } from "@/lib/types";
import allergensData from "./allergens.json";
import rulesData from "./wellbeing.rules.json";
import foodsData from "./foods.json";
import exercisesData from "./exercises.json";

export interface FoodItem {
  id: string;
  name: string;
  category: "fruits" | "vegetables" | "grains_proteins" | "hydration";
  ingredientKeywords: string[];
  allergenTags: string[];
  emphasiseTags: string[];
  limitTags: string[];
}

export interface ExerciseItem {
  id: string;
  name: string;
  type: string;
  duration: string;
  frequency: string;
  intensity: "light" | "moderate" | "vigorous";
  outdoor: boolean;
  exposureTags: string[];
  precautions: string;
}

export interface HiddenItem {
  id: string;
  name: string;
  kind: "food" | "exercise";
  reason: string;
}

export type SafetyGateMode =
  | "LEVEL_4_EMERGENCY"
  | "NARRATIVE_ONLY"
  | "SPECIALIST_GUIDED_DIET"
  | "NO_EXERCISE_CARDIAC_OR_L3"
  | "LIGHT_MODERATE_EXERCISE_L2"
  | "STANDARD";

export interface WellbeingPlanBase {
  safetyGate: SafetyGateMode;
  focusAreas: string[];
  basisChips: string[];
  unmappedAbnormal: string[];
  allowedEatMore: Record<FoodItem["category"], (FoodItem & { why: string })[]>;
  allowedLimit: Record<FoodItem["category"], (FoodItem & { why: string })[]>;
  allowedExercises: ExerciseItem[];
  hiddenItems: HiddenItem[];
  expandedAllergies: string[];
}

/**
 * Expands selected allergies + cross-reactive allergies + custom allergies into a normalized set
 */
export function expandAllergies(
  selectedAllergies: string[],
  customAllergies: string[]
): { expandedIds: Set<string>; customTerms: string[] } {
  const expandedIds = new Set<string>();
  const crossMap = allergensData.crossReactivity as Record<string, string[]>;

  for (const id of selectedAllergies) {
    if (id === "none") continue;
    expandedIds.add(id);
    const cross = crossMap[id] || [];
    for (const c of cross) {
      expandedIds.add(c);
    }
  }

  const customTerms = customAllergies
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);

  return { expandedIds, customTerms };
}

/**
 * Checks if a food or exercise matches any expanded allergy, synonym, or custom allergy
 */
export function checkAllergenMatch(
  item: { name: string; allergenTags?: string[]; ingredientKeywords?: string[]; exposureTags?: string[] },
  expandedIds: Set<string>,
  customTerms: string[]
): string | null {
  const itemTags = new Set([
    ...(item.allergenTags || []),
    ...(item.exposureTags || []),
  ]);

  // 1. Direct or cross-reactive ID match
  for (const id of expandedIds) {
    if (itemTags.has(id)) {
      return `Matches ${id.replace(/_/g, " ")} allergy / cross-reactivity`;
    }
  }

  // 2. Synonym match from allergens.json
  const allGroups = allergensData.groups;
  for (const group of allGroups) {
    for (const allergen of group.items) {
      if (!expandedIds.has(allergen.id)) continue;
      const keywords = item.ingredientKeywords || [];
      const textToScan = [item.name.toLowerCase(), ...keywords.map((k) => k.toLowerCase())].join(" ");
      for (const syn of allergen.synonyms) {
        const escaped = syn.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const wordRegex = new RegExp(`\\b${escaped}\\b`, "i");
        if (wordRegex.test(textToScan)) {
          return `Contains ${syn} (${allergen.label})`;
        }
      }
    }
  }

  // 3. Custom free-text allergy match
  if (customTerms.length > 0) {
    const textToScan = [
      item.name.toLowerCase(),
      ...(item.ingredientKeywords || []).map((k) => k.toLowerCase()),
      ...(item.exposureTags || []).map((t) => t.toLowerCase()),
    ].join(" ");
    for (const term of customTerms) {
      if (textToScan.includes(term)) {
        return `Matches custom allergy "${term}"`;
      }
    }
  }

  return null;
}

/**
 * Deterministic wellbeing engine: applies safety gates, maps abnormal tests, and hard-excludes allergens.
 */
export function buildWellbeingBase(
  report: ExtractedReport,
  guidance: GuidanceResult,
  selectedAllergies: string[],
  customAllergies: string[]
): WellbeingPlanBase {
  const { expandedIds, customTerms } = expandAllergies(selectedAllergies, customAllergies);

  // Basis chips directly from report data
  const basisChips = guidance.triggers.map((t) => `${t.status}: ${t.test}`);

  // Safety Gate 1: Level 4 Emergency
  if (guidance.level === 4) {
    return {
      safetyGate: "LEVEL_4_EMERGENCY",
      focusAreas: [],
      basisChips,
      unmappedAbnormal: [],
      allowedEatMore: { fruits: [], vegetables: [], grains_proteins: [], hydration: [] },
      allowedLimit: { fruits: [], vegetables: [], grains_proteins: [], hydration: [] },
      allowedExercises: [],
      hiddenItems: [],
      expandedAllergies: Array.from(expandedIds),
    };
  }

  // Safety Gate 2: Narrative-only or no lab values
  if (!report.tests || report.tests.length === 0) {
    return {
      safetyGate: "NARRATIVE_ONLY",
      focusAreas: [],
      basisChips,
      unmappedAbnormal: [],
      allowedEatMore: { fruits: [], vegetables: [], grains_proteins: [], hydration: [] },
      allowedLimit: { fruits: [], vegetables: [], grains_proteins: [], hydration: [] },
      allowedExercises: [],
      hiddenItems: [],
      expandedAllergies: Array.from(expandedIds),
    };
  }

  // Check abnormal tests for Kidney / Liver / Cardiac gates
  const abnormalTests = report.tests.filter(
    (t) => t.status === "HIGH" || t.status === "LOW" || t.status === "ABNORMAL"
  );
  const abnormalNames = abnormalTests.map((t) => t.name.toLowerCase());

  const hasKidneyOrLiver = abnormalNames.some(
    (n) =>
      rulesData.safetyGates.kidneyKeywords.some((kw) => n.includes(kw)) ||
      rulesData.safetyGates.liverKeywords.some((kw) => n.includes(kw))
  );

  const hasCardiac = abnormalNames.some((n) =>
    rulesData.safetyGates.cardiacKeywords.some((kw) => n.includes(kw))
  );

  let safetyGate: SafetyGateMode = "STANDARD";
  if (hasKidneyOrLiver) {
    safetyGate = "SPECIALIST_GUIDED_DIET";
  } else if (guidance.level === 3 || hasCardiac) {
    safetyGate = "NO_EXERCISE_CARDIAC_OR_L3";
  } else if (guidance.level === 2) {
    safetyGate = "LIGHT_MODERATE_EXERCISE_L2";
  }

  // Map abnormal tests to rules
  const emphasiseTagReasons = new Map<string, string>();
  const limitTagReasons = new Map<string, string>();
  const focusAreasSet = new Set<string>();
  const unmappedAbnormal: string[] = [];

  for (const test of abnormalTests) {
    const lowerName = test.name.toLowerCase();
    let matchedAnyRule = false;

    for (const rule of rulesData.rules) {
      const nameMatch = rule.keywords.some((kw) => lowerName.includes(kw));
      const statusMatch = rule.statuses.includes(test.status);
      if (nameMatch && statusMatch) {
        matchedAnyRule = true;
        focusAreasSet.add(rule.focusArea);
        const reason = `Because your ${test.name} is ${test.status.toLowerCase()}`;
        for (const tag of rule.emphasiseTags) {
          if (!emphasiseTagReasons.has(tag)) emphasiseTagReasons.set(tag, reason);
        }
        for (const tag of rule.limitTags) {
          if (!limitTagReasons.has(tag)) limitTagReasons.set(tag, reason);
        }
      }
    }

    if (!matchedAnyRule) {
      unmappedAbnormal.push(test.name);
    }
  }

  // If Level 0 (all normal) OR no abnormal test matched a specific rule, provide balanced nutrition focus
  if (abnormalTests.length === 0 || emphasiseTagReasons.size === 0) {
    if (focusAreasSet.size === 0) {
      focusAreasSet.add("General Balanced Nutrition & Activity");
    }
    const defaultReason =
      abnormalTests.length > 0
        ? `For balanced nutrition alongside your ${abnormalTests[0].name} result`
        : "For everyday digestive and heart wellness";
    if (!emphasiseTagReasons.has("high_fiber")) emphasiseTagReasons.set("high_fiber", defaultReason);
    if (!emphasiseTagReasons.has("antioxidant")) emphasiseTagReasons.set("antioxidant", defaultReason);
    if (!emphasiseTagReasons.has("whole_grain")) emphasiseTagReasons.set("whole_grain", defaultReason);
    if (!emphasiseTagReasons.has("hydration")) emphasiseTagReasons.set("hydration", "For daily hydration and energy");
  }

  const hiddenItems: HiddenItem[] = [];
  const allowedEatMore: Record<FoodItem["category"], (FoodItem & { why: string })[]> = {
    fruits: [],
    vegetables: [],
    grains_proteins: [],
    hydration: [],
  };
  const allowedLimit: Record<FoodItem["category"], (FoodItem & { why: string })[]> = {
    fruits: [],
    vegetables: [],
    grains_proteins: [],
    hydration: [],
  };

  // Hard-exclude allergens from foods & assign to Eat More vs Limit (Limit overrides Eat More)
  if (safetyGate !== "SPECIALIST_GUIDED_DIET") {
    for (const food of foodsData.foods as FoodItem[]) {
      const allergenReason = checkAllergenMatch(food, expandedIds, customTerms);
      if (allergenReason) {
        hiddenItems.push({
          id: food.id,
          name: food.name,
          kind: "food",
          reason: allergenReason,
        });
        continue;
      }

      const limitMatch = food.limitTags.find((t) => limitTagReasons.has(t));
      if (limitMatch) {
        allowedLimit[food.category].push({
          ...food,
          why: limitTagReasons.get(limitMatch)!,
        });
        continue;
      }

      const emphasiseMatch = food.emphasiseTags.find((t) => emphasiseTagReasons.has(t));
      if (emphasiseMatch) {
        allowedEatMore[food.category].push({
          ...food,
          why: emphasiseTagReasons.get(emphasiseMatch)!,
        });
      }
    }
  }

  // Hard-exclude allergens & safety-gate exercises
  const allowedExercises: ExerciseItem[] = [];
  if (
    safetyGate !== "NO_EXERCISE_CARDIAC_OR_L3" &&
    safetyGate !== "SPECIALIST_GUIDED_DIET"
  ) {
    for (const ex of exercisesData.exercises as ExerciseItem[]) {
      if (safetyGate === "LIGHT_MODERATE_EXERCISE_L2" && ex.intensity === "vigorous") {
        continue;
      }
      const allergenReason = checkAllergenMatch(
        {
          name: ex.name,
          exposureTags: ex.exposureTags,
          ingredientKeywords: [ex.type, ex.intensity, ex.outdoor ? "outdoor" : "indoor"],
        },
        expandedIds,
        customTerms
      );
      if (allergenReason) {
        hiddenItems.push({
          id: ex.id,
          name: ex.name,
          kind: "exercise",
          reason: allergenReason,
        });
        continue;
      }
      allowedExercises.push(ex);
    }
  }

  return {
    safetyGate,
    focusAreas: Array.from(focusAreasSet),
    basisChips,
    unmappedAbnormal,
    allowedEatMore,
    allowedLimit,
    allowedExercises,
    hiddenItems,
    expandedAllergies: Array.from(expandedIds),
  };
}

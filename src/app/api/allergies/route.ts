import { NextRequest, NextResponse } from "next/server";
import allergensData from "@/lib/wellbeing/allergens.json";
import { generateTextWithGroq, isGroqConfigured } from "@/lib/groq";
import { generateTextWithGemini } from "@/lib/gemini";
import languages from "@/lib/languages.json";
import type { LanguageEntry } from "@/lib/types";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const { languageCode = "en-IN" } = (await req.json()) as { languageCode?: string };
    if (languageCode.startsWith("en")) {
      return NextResponse.json({ labels: {} });
    }

    const langEntry = (languages as LanguageEntry[]).find((l) => l.code === languageCode);
    const langName = langEntry ? langEntry.englishName : languageCode;

    const items: Record<string, string> = {};
    for (const g of allergensData.groups) {
      items[g.id] = g.label;
      for (const item of g.items) {
        items[item.id] = item.label;
      }
    }

    const systemPrompt = `Translate the following JSON dictionary values into ${langName} (${languageCode}) native script. Keep the exact JSON keys. Return ONLY valid JSON.`;
    const userPrompt = JSON.stringify(items);

    let raw = "";
    if (isGroqConfigured()) {
      raw = await generateTextWithGroq(systemPrompt, userPrompt);
    } else {
      raw = await generateTextWithGemini(systemPrompt, userPrompt);
    }

    const parsed = JSON.parse(raw) as Record<string, string>;
    return NextResponse.json({ labels: parsed });
  } catch (err) {
    console.warn("Allergy translation error:", err);
    return NextResponse.json({ labels: {} });
  }
}

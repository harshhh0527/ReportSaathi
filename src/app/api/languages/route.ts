import { NextResponse } from "next/server";
import languages from "@/lib/languages.json";
import type { LanguageEntry } from "@/lib/types";

export interface LanguageResponseItem {
  code: string;
  englishName: string;
  nativeName: string;
  rtl: boolean;
  voiceEnabled: boolean;
  voiceProvider: string | null;
}

export async function GET() {
  const result: LanguageResponseItem[] = (languages as LanguageEntry[]).map(
    (lang) => ({
      code: lang.code,
      englishName: lang.englishName,
      nativeName: lang.nativeName,
      rtl: lang.rtl,
      voiceEnabled: lang.voice !== null,
      voiceProvider: lang.voice?.provider ?? null,
    })
  );

  return NextResponse.json(result);
}

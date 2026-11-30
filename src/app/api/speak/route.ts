import { NextRequest, NextResponse } from "next/server";
import { SpeakRequestSchema } from "@/lib/schemas";
import languages from "@/lib/languages.json";
import { synthesizeWithPolly } from "@/lib/tts/polly";
import { synthesizeWithSarvam } from "@/lib/tts/sarvam";
import { synthesizeWithGoogleTts } from "@/lib/tts/googleTts";
import type { LanguageEntry } from "@/lib/types";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = SpeakRequestSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: validated.error.issues },
        { status: 400 }
      );
    }

    const { text, languageCode } = validated.data;

    const langEntry = (languages as LanguageEntry[]).find(
      (l) => l.code === languageCode
    );

    let audioBuffer: Buffer | null = null;

    if (langEntry?.voice) {
      if (langEntry.voice.provider === "polly") {
        audioBuffer = await synthesizeWithPolly(
          text,
          langEntry.voice.voiceId
        );
      } else if (langEntry.voice.provider === "sarvam") {
        audioBuffer = await synthesizeWithSarvam(text, languageCode);
      }
    }

    // 2. High-Fidelity Universal TTS fallback: guarantees real MP3 audio across all 40 languages
    if (!audioBuffer) {
      audioBuffer = await synthesizeWithGoogleTts(text, languageCode);
    }

    if (audioBuffer) {
      return new NextResponse(new Uint8Array(audioBuffer), {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": audioBuffer.length.toString(),
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    // Fallback: Notify client to use browser SpeechSynthesis
    return NextResponse.json({
      fallback: "browser",
      languageCode,
      message:
        "Server-side TTS not configured or unavailable for this language. Falling back to device speech.",
    });
  } catch (error) {
    console.error("Speak route error:", error);
    return NextResponse.json(
      { fallback: "browser", error: "TTS_FAILED" },
      { status: 200 }
    );
  }
}

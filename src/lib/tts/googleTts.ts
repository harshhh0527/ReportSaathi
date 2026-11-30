import { chunkText, prepareTextForSpeech } from "./chunk";

/**
 * Universal Server-Side TTS Engine
 * Synthesizes natural speech for all 40 supported languages,
 * including regional Indic languages (Marathi, Tamil, Telugu, Bengali,
 * Gujarati, Kannada, Malayalam, Punjabi) and international languages.
 */
export async function synthesizeWithGoogleTts(
  text: string,
  languageCode: string
): Promise<Buffer | null> {
  const cleanedText = prepareTextForSpeech(text);
  if (!cleanedText) return null;

  // Extract base language tag (e.g., 'mr-IN' -> 'mr', 'ta-IN' -> 'ta', 'zh-CN' -> 'zh-CN')
  const baseLang = languageCode.includes("-")
    ? languageCode.split("-")[0].toLowerCase()
    : languageCode.toLowerCase();

  // Handle specific locales if needed
  const targetLang =
    languageCode.toLowerCase() === "zh-cn"
      ? "zh-CN"
      : languageCode.toLowerCase() === "zh-tw"
      ? "zh-TW"
      : baseLang;

  // Split into manageable chunks (max 180 chars per HTTP request)
  const chunks = chunkText(cleanedText, 180);
  if (chunks.length === 0) return null;

  try {
    const audioBuffers: Buffer[] = [];

    // Synthesize chunks in batches with timeouts
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
        chunk
      )}&tl=${encodeURIComponent(targetLang)}&client=tw-ob`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        console.warn(`TTS fetch failed for chunk in ${targetLang}:`, res.status);
        continue;
      }

      const arrayBuffer = await res.arrayBuffer();
      if (arrayBuffer.byteLength > 0) {
        audioBuffers.push(Buffer.from(arrayBuffer));
      }
    }

    if (audioBuffers.length === 0) {
      return null;
    }

    // Concatenate all sequential MP3 frames into a single continuous stream
    return Buffer.concat(audioBuffers);
  } catch (err) {
    console.warn(`Universal TTS synthesis error for ${languageCode}:`, err);
    return null;
  }
}

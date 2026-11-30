import { prepareTextForSpeech } from "./chunk";

export async function synthesizeWithSarvam(
  text: string,
  languageCode: string
): Promise<Buffer | null> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return null;
  }

  const cleanText = prepareTextForSpeech(text);

  // Map to Sarvam target language code
  const langCode = languageCode.includes("-")
    ? languageCode
    : `${languageCode}-IN`;

  try {
    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: [cleanText],
        target_language_code: langCode,
        speaker: "meera",
        pitch: 0,
        pace: 1.0,
        loudness: 1.5,
        speech_sample_rate: 8000,
        enable_preprocessing: true,
        model: "bulbul:v1",
      }),
    });

    if (!res.ok) {
      console.warn("Sarvam TTS request failed:", res.status, await res.text());
      return null;
    }

    const data = (await res.json()) as { audios?: string[] };
    if (data.audios && data.audios[0]) {
      return Buffer.from(data.audios[0], "base64");
    }
    return null;
  } catch (error) {
    console.warn("Sarvam TTS synthesis error:", error);
    return null;
  }
}

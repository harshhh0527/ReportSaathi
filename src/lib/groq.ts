import Groq from "groq-sdk";

let groqInstance: Groq | null = null;

/**
 * Returns a singleton Groq client instance if GROQ_API_KEY is present,
 * or null if not configured.
 */
export function getGroqClient(): Groq | null {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!groqInstance) {
    groqInstance = new Groq({ apiKey });
  }
  return groqInstance;
}

/**
 * Check if Groq is available and configured
 */
export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0);
}

/**
 * Recommended production models on Groq LPU
 */
export const GROQ_TEXT_MODEL = "llama-3.3-70b-versatile";
export const GROQ_VISION_MODEL = "llama-3.2-11b-vision-preview";

/**
 * High-speed JSON text generation using Groq LPU (Llama 3.3 70B Versatile)
 */
export async function generateTextWithGroq(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const client = getGroqClient();
  if (!client) {
    throw new Error("GROQ_API_KEY is not configured in the environment.");
  }

  const completion = await client.chat.completions.create({
    model: GROQ_TEXT_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.2,
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Groq returned an empty text completion response.");
  }
  return content;
}

/**
 * High-speed multimodal image extraction using Groq Vision (Llama 3.2 11B Vision)
 */
export async function extractWithGroqVision(
  fileBuffer: Buffer,
  mimeType: string,
  systemPrompt: string
): Promise<string> {
  const client = getGroqClient();
  if (!client) {
    throw new Error("GROQ_API_KEY is not configured in the environment.");
  }

  const base64Data = fileBuffer.toString("base64");
  const dataUrl = `data:${mimeType};base64,${base64Data}`;

  const completion = await client.chat.completions.create({
    model: GROQ_VISION_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Extract all test results from this medical report according to the JSON schema. Extract every result without exception, no patient identifiers.",
          },
          {
            type: "image_url",
            image_url: {
              url: dataUrl,
            },
          },
        ],
      },
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Groq Vision returned an empty extraction response.");
  }
  return content;
}

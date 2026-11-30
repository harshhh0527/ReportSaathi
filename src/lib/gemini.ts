import { GoogleGenerativeAI } from "@google/generative-ai";

export const GEMINI_DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

/**
 * Ordered fallback chain of models to prevent 503 (high demand) or 429 failures
 */
export const GEMINI_FALLBACK_MODELS = [
  GEMINI_DEFAULT_MODEL,
  "gemini-2.5-flash",
  "gemini-3.5-flash",
];

let genAIInstance: GoogleGenerativeAI | null = null;

export function getGeminiClient(): GoogleGenerativeAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Please provide a valid Gemini API key in .env"
    );
  }
  if (!genAIInstance) {
    genAIInstance = new GoogleGenerativeAI(apiKey);
  }
  return genAIInstance;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isTransientError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("high demand") ||
    msg.includes("Resource Exhausted") ||
    msg.includes("Service Unavailable") ||
    msg.includes("fetch failed")
  );
}

/**
 * Resilient multimodal extraction with multi-model fallback and backoff retry
 */
export async function extractWithGemini(
  fileBuffer: Buffer,
  mimeType: string,
  systemPrompt: string
): Promise<string> {
  const ai = getGeminiClient();
  const base64Data = fileBuffer.toString("base64");
  let lastError: unknown = null;

  for (const modelName of GEMINI_FALLBACK_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const model = ai.getGenerativeModel({
          model: modelName,
          systemInstruction: systemPrompt,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        });

        const result = await model.generateContent([
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            },
          },
          {
            text: "Please extract all test results from this medical report according to the JSON schema. Remember: extract every result without exception, no patient identifiers.",
          },
        ]);

        const responseText = result.response.text();
        if (responseText && responseText.trim().length > 0) {
          return responseText;
        }
      } catch (err) {
        lastError = err;
        console.warn(
          `Gemini extraction attempt ${attempt} on model ${modelName} failed:`,
          err instanceof Error ? err.message : err
        );

        if (attempt === 1 && isTransientError(err)) {
          // Wait briefly before retrying this model
          await sleep(1200);
        } else {
          // Break to next fallback model
          break;
        }
      }
    }
  }

  throw lastError || new Error("All Gemini models failed to process the report.");
}

/**
 * Resilient JSON text generation with multi-model fallback
 */
export async function generateTextWithGemini(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const ai = getGeminiClient();
  let lastError: unknown = null;

  for (const modelName of GEMINI_FALLBACK_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const model = ai.getGenerativeModel({
          model: modelName,
          systemInstruction: systemPrompt,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        });

        const result = await model.generateContent(userPrompt);
        const text = result.response.text();
        if (text && text.trim().length > 0) {
          return text;
        }
      } catch (err) {
        lastError = err;
        console.warn(
          `Gemini text generation attempt ${attempt} on model ${modelName} failed:`,
          err instanceof Error ? err.message : err
        );

        if (attempt === 1 && isTransientError(err)) {
          await sleep(1000);
        } else {
          break;
        }
      }
    }
  }

  throw lastError || new Error("All Gemini models failed text generation.");
}

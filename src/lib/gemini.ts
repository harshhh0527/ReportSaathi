import { GoogleGenerativeAI } from "@google/generative-ai";

let genAIInstance: GoogleGenerativeAI | null = null;

export function getGeminiClient(): GoogleGenerativeAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Please provide a valid Gemini API key in .env.local"
    );
  }
  if (!genAIInstance) {
    genAIInstance = new GoogleGenerativeAI(apiKey);
  }
  return genAIInstance;
}

export async function extractWithGemini(
  fileBuffer: Buffer,
  mimeType: string,
  systemPrompt: string
): Promise<string> {
  const ai = getGeminiClient();
  const model = ai.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: systemPrompt,
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  });

  const base64Data = fileBuffer.toString("base64");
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
  return responseText;
}

export async function generateTextWithGemini(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const ai = getGeminiClient();
  const model = ai.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: systemPrompt,
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2,
    },
  });

  const result = await model.generateContent(userPrompt);
  return result.response.text();
}

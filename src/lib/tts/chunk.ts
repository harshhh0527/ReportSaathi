/**
 * Splits long medical text into clean sentence-bounded chunks suitable for TTS synthesis.
 * Strips markdown symbols, asterisks, bullets, and emojis for natural speech.
 */
export function prepareTextForSpeech(text: string): string {
  return text
    .replace(/[*#_~`>[\]()]/g, "") // Strip markdown characters
    .replace(/•/g, "") // Strip bullet symbols
    .replace(/\s+/g, " ") // Normalize spaces
    .trim();
}

export function chunkText(text: string, maxChunkLength = 500): string[] {
  const cleaned = prepareTextForSpeech(text);
  if (cleaned.length <= maxChunkLength) {
    return [cleaned];
  }

  // Split on sentence boundaries
  const sentenceRegex = /([.?!।|]+(?:\s+|$))/g;
  const parts = cleaned.split(sentenceRegex);
  const chunks: string[] = [];
  let current = "";

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if ((current + part).length <= maxChunkLength) {
      current += part;
    } else {
      if (current.trim()) {
        chunks.push(current.trim());
      }
      current = part;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

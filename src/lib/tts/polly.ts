import {
  PollyClient,
  SynthesizeSpeechCommand,
  Engine,
  OutputFormat,
  VoiceId,
} from "@aws-sdk/client-polly";
import { prepareTextForSpeech } from "./chunk";

let pollyClient: PollyClient | null = null;

function getPollyClient(): PollyClient | null {
  const region =
    process.env.POLLY_AWS_REGION ||
    process.env.AWS_REGION ||
    "ap-southeast-2";
  const accessKeyId =
    process.env.POLLY_AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey =
    process.env.POLLY_AWS_SECRET_ACCESS_KEY ||
    process.env.AWS_SECRET_ACCESS_KEY;

  if (!accessKeyId || !secretAccessKey) {
    return null;
  }

  if (!pollyClient) {
    pollyClient = new PollyClient({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }
  return pollyClient;
}

export async function synthesizeWithPolly(
  text: string,
  voiceId: string
): Promise<Buffer | null> {
  const client = getPollyClient();
  if (!client) {
    return null;
  }

  const cleanText = prepareTextForSpeech(text);

  try {
    const command = new SynthesizeSpeechCommand({
      Text: cleanText,
      VoiceId: voiceId as VoiceId,
      OutputFormat: OutputFormat.MP3,
      Engine: Engine.NEURAL,
    });

    const response = await client.send(command);
    if (!response.AudioStream) {
      return null;
    }

    const stream = response.AudioStream;
    const chunks: Uint8Array[] = [];
    // Convert readable stream to Buffer
    for await (const chunk of stream as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  } catch (error) {
    console.warn(`Polly synthesis error with voice ${voiceId}:`, error);
    return null;
  }
}

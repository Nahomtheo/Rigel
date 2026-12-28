import { GoogleGenAI, type GenerateContentParameters } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_GEMINI_API_KEY! });

export const MODEL_NAME = "gemini-3.5-flash-lite";
export const FALLBACK_MODEL_NAME = "gemini-3.8-flash";

export async function generateStream({ contents, config }: Omit<GenerateContentParameters, "model">) {
  let lastError: unknown;

  for (const model of [MODEL_NAME, FALLBACK_MODEL_NAME]) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContentStream({
          model,
          contents,
          config: { maxOutputTokens: 600, temperature: 0.7, ...config },
        });
      } catch (error) {
        lastError = error;
        const errText = `${error instanceof Error ? `${error.name} ${error.message}` : String(error)} ${
          (error as { cause?: { code?: string; message?: string } })?.cause?.code || ""
        }`;
        if (/\b429\b/.test(errText)) break;
        const isTransient = /\b(500|503)\b|UND_ERR_CONNECT_TIMEOUT|ConnectTimeoutError|ETIMEDOUT|ECONNRESET|EAI_AGAIN|fetch failed/i.test(
          errText
        );
        if (!isTransient) throw error;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 500));
        }
      }
    }
  }
  throw lastError;
}
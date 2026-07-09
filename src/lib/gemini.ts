import { GoogleGenAI } from "@google/genai";
import { ComposedPrompt } from "@/lib/types";
import { GEMINI_MODEL_ID } from "@/lib/constants";

let client: GoogleGenAI | null = null;

export function getClient(): GoogleGenAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set.");
    }
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

export async function generateAnswer(prompt: ComposedPrompt): Promise<string> {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL_ID,
    contents: prompt.user,
    config: {
      systemInstruction: prompt.system,
    },
  });
  return response.text ?? "";
}

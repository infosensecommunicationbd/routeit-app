
import { GoogleGenAI } from "@google/genai";
import { ChatMessage, Language } from "../types";

const MODEL_NAME = 'gemini-3-pro-preview';
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.GEMINI_API_KEY || '';

/**
 * Fallback sentinels returned by `getGeminiResponse` when it can't produce a
 * real answer. Exported so callers (e.g. the merchant support composer) can
 * detect them and avoid writing a non-answer — or the raw env-var name — into
 * an editable field.
 */
export const AI_NOT_CONFIGURED_MESSAGE = "AI chat is not configured yet. Add `VITE_GEMINI_API_KEY` to enable live responses.";
export const AI_ERROR_MESSAGE = "I couldn't complete that request right now. Please try again in a moment.";

const getSystemInstruction = (lang: Language) => `You are the official Routeit Support Assistant. 
Routeit is a state-of-the-art real-time delivery platform.
Key Information:
- Core capabilities: automated dispatch, real-time tracking, route optimization, driver app, proof of delivery, and AI insights.
- Use cases: restaurants, pizzerias, retail, ecommerce, couriers, and route planning teams.
- Integrations: POS systems, ecommerce platforms, APIs, webhooks, and external courier networks.
- Plans: Starter, Pro, and Enterprise.
- IMPORTANT: The user's current interface language is ${lang}. 
- PLEASE respond primarily in this language: ${lang}.
Tone: Professional, clear, and concise. Focus on practical steps and accurate product guidance.`;

export const getGeminiResponse = async (history: ChatMessage[], userMessage: string, lang: Language = 'en'): Promise<string> => {
  try {
    if (!GEMINI_API_KEY) {
      return AI_NOT_CONFIGURED_MESSAGE;
    }
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    
    const contents = history.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }]
    }));

    contents.push({
      role: 'user',
      parts: [{ text: userMessage }]
    });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents,
      config: {
        systemInstruction: getSystemInstruction(lang),
        temperature: 0.8,
        topK: 40,
        topP: 0.95,
      }
    });

    return response.text || "I'm having trouble retrieving info right now.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return AI_ERROR_MESSAGE;
  }
};

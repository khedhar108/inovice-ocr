import { OpenAICompatExtractor } from "./openai-compat";
import type { IExtractionProvider } from "./base";

export function createGeminiExtractor(): IExtractionProvider {
    return new OpenAICompatExtractor({
        id: "gemini",
        name: "Gemini (OpenAI Compat)",
        // Google's OpenAI-compatible endpoint
        baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
        apiKeyEnvVar: "GEMINI_API_KEY",
        defaultModel: "gemini-2.0-flash", // Stable, latest model
        modelEnvVar: "GEMINI_EXTRACTION_MODEL",
    });
}

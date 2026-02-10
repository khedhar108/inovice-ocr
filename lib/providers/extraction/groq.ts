import { OpenAICompatExtractor } from "./openai-compat";
import type { IExtractionProvider } from "./base";

export function createGroqExtractor(): IExtractionProvider {
    return new OpenAICompatExtractor({
        id: "groq",
        name: "Groq (Llama 3.3)",
        baseURL: "https://api.groq.com/openai/v1",
        apiKeyEnvVar: "GROQ_API_KEY",
        defaultModel: "llama-3.3-70b-versatile",
        modelEnvVar: "GROQ_MODEL",
    });
}

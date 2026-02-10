import { createGeminiExtractor } from "./gemini";
import { createGroqExtractor } from "./groq";
import type { IExtractionProvider, ExtractionProviderId } from "./base";

const providers = new Map<ExtractionProviderId, IExtractionProvider>([
    ["gemini", createGeminiExtractor()],
    ["groq", createGroqExtractor()],
]);

export function getExtractionProvider(
    id?: ExtractionProviderId
): IExtractionProvider {
    const defaultId =
        (process.env.DEFAULT_EXTRACTION_PROVIDER as ExtractionProviderId) ||
        "gemini";
    const providerId = id || defaultId;
    const provider = providers.get(providerId);

    if (!provider) {
        throw new Error(`Extraction provider "${providerId}" not found`);
    }

    if (!provider.isAvailable) {
        throw new Error(
            `Extraction provider "${provider.name}" is not available. ${provider.status().reason}`
        );
    }

    return provider;
}

export function getDefaultExtractionProvider(): IExtractionProvider {
    return getExtractionProvider();
}

export function listExtractionProviders(): IExtractionProvider[] {
    return Array.from(providers.values());
}

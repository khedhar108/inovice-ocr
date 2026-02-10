import { createGlmOcrProvider } from "./glm-ocr";
import { createGeminiProvider } from "./gemini";
import { GroqReader } from "./groq-vision";
import type { IOCRProvider, OCRProviderId, OCRProviderStatus } from "./base";

const providerFactories: Record<OCRProviderId, () => IOCRProvider> = {
  "glm-ocr": createGlmOcrProvider,
  gemini: createGeminiProvider,
  groq: () => new GroqReader(),
};

const providerCache = new Map<OCRProviderId, IOCRProvider>();

function getOrCreate(id: OCRProviderId): IOCRProvider {
  let provider = providerCache.get(id);
  if (!provider) {
    const factory = providerFactories[id];
    if (!factory) {
      throw new Error(`Unknown OCR provider: ${id}`);
    }
    provider = factory();
    providerCache.set(id, provider);
  }
  return provider;
}

export const DEFAULT_PROVIDER_ID: OCRProviderId =
  (process.env.DEFAULT_OCR_PROVIDER as OCRProviderId) || "glm-ocr";

export function getProvider(id?: OCRProviderId): IOCRProvider {
  const resolvedId = id ?? DEFAULT_PROVIDER_ID;
  return getOrCreate(resolvedId);
}

export function listProviders(): IOCRProvider[] {
  return (Object.keys(providerFactories) as OCRProviderId[]).map(getOrCreate);
}

export function listProviderStatuses(): OCRProviderStatus[] {
  return listProviders().map((p) => p.status());
}

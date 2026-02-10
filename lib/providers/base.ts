export type OCRProviderId = "glm-ocr" | "gemini" | "groq";

export type OCRInput = {
  file: Buffer;
  mimeType: string;
  filename?: string;
  apiKey?: string;
};

export type LayoutRegion = {
  type: string;
  bbox?: number[];
  content?: string;
};

export type OCRMetadata = {
  pageCount?: number;
  layoutRegions?: LayoutRegion[];
  confidence?: number;
  detectedLanguages?: string[];
};

export type OCRResult = {
  rawText: string;
  markdown?: string;
  metadata?: OCRMetadata;
  providerId: OCRProviderId;
  model?: string;
  latencyMs?: number;
};

export type OCRProviderStatus = {
  id: OCRProviderId;
  name: string;
  available: boolean;
  reason?: string;
};

export interface IOCRProvider {
  readonly id: OCRProviderId;
  readonly name: string;
  readonly isAvailable: boolean;

  process(input: OCRInput): Promise<OCRResult>;
  status(): OCRProviderStatus;
}

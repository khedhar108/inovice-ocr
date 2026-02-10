import type { Invoice } from "@/lib/schemas/invoice";
import type { OCRMetadata } from "@/lib/providers/base";

export type ExtractionProviderId = "gemini" | "openai" | "claude" | "deepseek" | "groq";

export interface ExtractionInput {
    rawText: string;
    markdown?: string;
    metadata?: OCRMetadata;
    prompt: string;
    apiKey?: string;
}

export interface ExtractionResult {
    invoice: Invoice;
    providerId: ExtractionProviderId;
    model?: string;
    latencyMs?: number;
    confidence?: number;
}

export interface ExtractionStatus {
    id: ExtractionProviderId;
    name: string;
    available: boolean;
    reason?: string;
}

export interface IExtractionProvider {
    readonly id: ExtractionProviderId;
    readonly name: string;
    readonly isAvailable: boolean;

    extract(input: ExtractionInput): Promise<ExtractionResult>;
    status(): ExtractionStatus;
}

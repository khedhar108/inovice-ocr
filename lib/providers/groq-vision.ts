import { IOCRProvider, OCRInput, OCRProviderId, OCRResult, OCRProviderStatus } from "./base";
import OpenAI from "openai";

export function getApiKey(): string | undefined {
    return process.env.GROQ_API_KEY;
}

export function getModelName(): string {
    return process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct";
}

const INVOICE_PROMPT = `
You are an expert OCR system specializing in invoices.
Extract all text from the image exactly as it appears. 
Preserve the layout structure using Markdown (tables, headers, lists).
Do not summarize or interpret the data yet, just provide the raw text content structured faithfully to the original document.
`;

export class GroqReader implements IOCRProvider {
    readonly id: OCRProviderId = "groq";
    readonly name = "Groq (Llama Vision)";

    get isAvailable(): boolean {
        return Boolean(process.env.GROQ_API_KEY);
    }

    async process(input: OCRInput): Promise<OCRResult> {
        const apiKey = input.apiKey || getApiKey();
        if (!apiKey) throw new Error("Groq API Key is not set");

        const modelName = getModelName();
        const start = Date.now();

        const client = new OpenAI({
            apiKey: apiKey,
            baseURL: "https://api.groq.com/openai/v1",
            timeout: 60000,
        });

        // Groq Vision requires images, not PDFs.
        // PDF→Image conversion happens client-side BEFORE reaching this API.
        if (input.mimeType === 'application/pdf') {
            throw new Error(
                "Groq Vision requires image input. PDF was not converted client-side. " +
                "Please ensure PDF→Image conversion runs before sending to the OCR API."
            );
        }

        const base64Image = input.file.toString("base64");
        const mimeType = input.mimeType;

        const dataUrl = `data:${mimeType};base64,${base64Image}`;

        console.log(`[Groq] Processing file: ${mimeType}, Length: ${base64Image.length}`);

        try {
            const response = await client.chat.completions.create({
                model: modelName,
                messages: [
                    {
                        role: "user",
                        content: [
                            { type: "text", text: INVOICE_PROMPT },
                            {
                                type: "image_url",
                                image_url: {
                                    url: dataUrl,
                                },
                            },
                        ],
                    },
                ],
                temperature: 0.1, // Low temp for accurate OCR
            });

            const text = response.choices[0]?.message?.content || "";

            return {
                providerId: this.id,
                rawText: text,
                metadata: {
                    confidence: 0.9, // Estimation for now
                },
                model: modelName,
                latencyMs: Date.now() - start,
            };
        } catch (e: any) {
            throw new Error(`Groq Vision Error: ${e.message}`);
        }
    }

    status(): OCRProviderStatus {
        return {
            id: this.id,
            name: this.name,
            available: this.isAvailable,
            reason: this.isAvailable ? undefined : "GROQ_API_KEY is not set.",
        };
    }
}

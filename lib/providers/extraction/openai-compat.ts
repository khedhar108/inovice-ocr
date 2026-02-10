import OpenAI from "openai";

import type {
    IExtractionProvider,
    ExtractionInput,
    ExtractionResult,
    ExtractionStatus,
    ExtractionProviderId,
} from "./base";
import { InvoiceSchema } from "@/lib/schemas/invoice";
import { extractJsonFromText } from "@/lib/utils/json";

export type OpenAICompatConfig = {
    id: ExtractionProviderId;
    name: string;
    baseURL: string;
    apiKeyEnvVar: string;
    defaultModel: string;
    modelEnvVar: string;
};

export class OpenAICompatExtractor implements IExtractionProvider {
    readonly id: ExtractionProviderId;
    readonly name: string;
    private config: OpenAICompatConfig;

    constructor(config: OpenAICompatConfig) {
        this.id = config.id;
        this.name = config.name;
        this.config = config;
    }

    private getApiKey(inputKey?: string): string {
        const key = inputKey || process.env[this.config.apiKeyEnvVar];
        if (!key) {
            throw new Error(`${this.config.apiKeyEnvVar} is not set.`);
        }
        return key;
    }

    private getModel(): string {
        return process.env[this.config.modelEnvVar] || this.config.defaultModel;
    }

    get isAvailable(): boolean {
        return Boolean(process.env[this.config.apiKeyEnvVar]);
    }

    async extract(input: ExtractionInput): Promise<ExtractionResult> {
        const apiKey = this.getApiKey(input.apiKey);
        const modelName = this.getModel();

        // Initialize OpenAI client with provider-specific config
        const client = new OpenAI({
            apiKey: apiKey,
            baseURL: this.config.baseURL,
            timeout: 60000, // 60s timeout
        });

        // Use markdown if available (better structured), otherwise raw text
        const content = input.markdown || input.rawText;
        const systemPrompt = "You are a specialized data extraction AI. Output valid JSON only. No markdown formatting, no explanations.";
        const fullPrompt = `${input.prompt}\n\nDocument Content:\n${content}`;
        const start = Date.now();

        const response = await client.chat.completions.create({
            model: modelName,
            messages: [
                {
                    role: "system",
                    content: systemPrompt,
                },
                {
                    role: "user",
                    content: fullPrompt,
                },
            ],
            temperature: 0.1,
            response_format: this.id === "groq" ? { type: "json_object" } : undefined,
        });

        const text = response.choices[0]?.message?.content || "";

        // Extract JSON from response
        const extracted = extractJsonFromText(text);

        if (!extracted.ok) {
            throw new Error(
                `Failed to extract JSON from ${this.name} response: ${extracted.error}`
            );
        }

        // Validate against schema
        const parsed = InvoiceSchema.safeParse(extracted.value);

        if (!parsed.success) {
            const issues = parsed.error.issues
                .map((i) => `${i.path.join(".")}: ${i.message}`)
                .join("; ");
            throw new Error(
                `${this.name} response did not match invoice schema: ${issues}`
            );
        }

        return {
            invoice: parsed.data,
            providerId: this.id,
            model: modelName,
            latencyMs: Date.now() - start,
        };
    }

    status(): ExtractionStatus {
        return {
            id: this.id,
            name: this.name,
            available: this.isAvailable,
            reason: this.isAvailable
                ? undefined
                : `${this.config.apiKeyEnvVar} is not set.`,
        };
    }
}

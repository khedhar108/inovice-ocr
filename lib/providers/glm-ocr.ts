import OpenAI from "openai";

import type { IOCRProvider, OCRInput, OCRProviderId, OCRProviderStatus, OCRResult } from "./base";

const DEFAULT_MODEL = "glm-ocr";
const DEFAULT_BASE_URL = "https://api.z.ai/api/paas/v4"; // Changed from open.bigmodel.cn
const DEFAULT_TIMEOUT = 60_000;

const INVOICE_PROMPT = [
  "You are an invoice OCR extraction engine.",
  "Analyze the provided document image and extract all invoice data.",
  "Return ONLY valid JSON with the following structure:",
  "{",
  '  "vendor": { "name": "", "address": "", "phone": "", "email": "", "taxId": "" },',
  '  "customer": { "name": "", "address": "" },',
  '  "invoiceNumber": "",',
  '  "invoiceDate": "",',
  '  "dueDate": "",',
  '  "deliveryDate": "",',
  '  "purchaseOrderNumber": "",',
  '  "paymentTerms": "",',
  '  "notes": "",',
  '  "lineItems": [{ "description": "", "quantity": 0, "unitPrice": 0, "total": 0, "sku": "", "unit": "" }],',
  '  "summary": { "subtotal": 0, "tax": 0, "taxRate": 0, "discount": 0, "shipping": 0, "total": 0, "currency": "" }',
  "}",
  "Use null for fields you cannot extract. Return JSON only, no markdown, no code fences, no explanation.",
].join("\n");

function getConfig() {
  return {
    apiKey: process.env.ZAI_API_KEY ?? "", // Changed from GLM_OCR_API_KEY
    baseURL: process.env.ZAI_BASE_URL ?? DEFAULT_BASE_URL,
    model: process.env.ZAI_MODEL ?? DEFAULT_MODEL,
    timeout: Number(process.env.ZAI_TIMEOUT) || DEFAULT_TIMEOUT,
  };
}

function bufferToDataUri(buffer: Buffer, mimeType: string): string {
  const base64 = buffer.toString("base64");
  return `data:${mimeType};base64,${base64}`;
}

export class GlmOcrProvider implements IOCRProvider {
  readonly id: OCRProviderId = "glm-ocr";
  readonly name = "GLM-OCR (Z.AI)";

  get isAvailable(): boolean {
    return Boolean(process.env.ZAI_API_KEY);
  }

  async process(input: OCRInput): Promise<OCRResult> {
    const config = getConfig();
    const apiKey = input.apiKey || config.apiKey;

    if (!apiKey) {
      throw new Error("ZAI_API_KEY is not set.");
    }

    const client = new OpenAI({
      apiKey: apiKey,
      baseURL: config.baseURL,
      timeout: config.timeout,
    });

    const imageUrl = bufferToDataUri(input.file, input.mimeType);
    const start = Date.now();

    const response = await client.chat.completions.create({
      model: config.model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: INVOICE_PROMPT },
            {
              type: "image_url",
              image_url: { url: imageUrl },
            },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 4096,
    });

    const text = response.choices?.[0]?.message?.content ?? "";

    return {
      providerId: this.id,
      rawText: text,
      metadata: {
        confidence: 1.0, // Fallback confidence
        pageCount: 1, // Z.AI handles pages internally
      },
      model: config.model,
      latencyMs: Date.now() - start,
    };
  }

  status(): OCRProviderStatus {
    return {
      id: this.id,
      name: this.name,
      available: this.isAvailable,
      reason: this.isAvailable ? undefined : "ZAI_API_KEY is not set.",
    };
  }
}

export function createGlmOcrProvider(): GlmOcrProvider {
  return new GlmOcrProvider();
}

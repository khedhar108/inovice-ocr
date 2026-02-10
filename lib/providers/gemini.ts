import OpenAI from "openai";

import type {
  IOCRProvider,
  OCRInput,
  OCRProviderId,
  OCRProviderStatus,
  OCRResult,
} from "./base";

const DEFAULT_MODEL = "gemini-2.0-flash";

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

function getApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set.");
  }
  return apiKey;
}

function getModelName(): string {
  return process.env.GEMINI_MODEL || DEFAULT_MODEL;
}

export class GeminiProvider implements IOCRProvider {
  readonly id: OCRProviderId = "gemini";
  readonly name = "Gemini Vision (OpenAI Compat)";

  get isAvailable(): boolean {
    return Boolean(process.env.GEMINI_API_KEY);
  }

  async process(input: OCRInput): Promise<OCRResult> {
    const apiKey = input.apiKey || getApiKey();
    const modelName = getModelName();
    const start = Date.now();

    const client = new OpenAI({
      apiKey: apiKey,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      timeout: 60000,
    });

    const base64 = input.file.toString("base64");
    const dataUrl = `data:${input.mimeType};base64,${base64}`;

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
    });

    const text = response.choices[0]?.message?.content || "";

    return {
      providerId: this.id,
      rawText: text,
      metadata: {
        confidence: 1.0,
      },
      model: modelName,
      latencyMs: Date.now() - start,
    };
  }

  status(): OCRProviderStatus {
    return {
      id: this.id,
      name: this.name,
      available: this.isAvailable,
      reason: this.isAvailable ? undefined : "GEMINI_API_KEY is not set.",
    };
  }
}

export function createGeminiProvider(): GeminiProvider {
  return new GeminiProvider();
}

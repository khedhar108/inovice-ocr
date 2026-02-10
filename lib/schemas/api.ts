import { z } from "zod";
import { InvoiceSchema } from "./invoice";

export const OcrProviderIdSchema = z.enum(["glm-ocr", "gemini"]);

export const OcrProcessRequestSchema = z.object({
  providerId: OcrProviderIdSchema.default("glm-ocr"),
  filename: z.string().min(1),
  mimeType: z.string().min(1),
  fileBase64: z.string().min(1),
});

export const OcrProcessResponseSchema = z.object({
  providerId: OcrProviderIdSchema,
  invoice: InvoiceSchema,
  rawText: z.string().optional(),
  model: z.string().optional(),
  latencyMs: z.number().optional(),
});

export type OcrProviderId = z.infer<typeof OcrProviderIdSchema>;
export type OcrProcessRequest = z.infer<typeof OcrProcessRequestSchema>;
export type OcrProcessResponse = z.infer<typeof OcrProcessResponseSchema>;

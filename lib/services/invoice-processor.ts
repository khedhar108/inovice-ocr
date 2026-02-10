import type { OCRProviderId } from "@/lib/providers/base";
import { getProvider } from "@/lib/providers/registry";
import { getExtractionProvider } from "@/lib/providers/extraction/registry";
import type { ExtractionProviderId } from "@/lib/providers/extraction/base";
import { getExporter } from "@/lib/services/exporters/registry";
import type { ExportFormat } from "@/lib/services/exporters/base";
import { isSupportedMimeType, validateFileSize } from "@/lib/utils/file";
import type { Invoice } from "@/lib/schemas/invoice";

export type InvoiceProcessingInput = {
  buffer: Buffer;
  mimeType: string;
  filename?: string;
  providerId?: OCRProviderId;
  extractionProviderId?: ExtractionProviderId;
  apiKeys?: {
    [key in OCRProviderId]?: string;
  };
};

export type InvoiceProcessingResult = {
  invoice: Invoice;
  ocrProvider: OCRProviderId;
  extractionProvider: ExtractionProviderId;
  totalLatencyMs: number;
  ocrLatencyMs: number;
  extractionLatencyMs: number;
};

const DEFAULT_MAX_FILE_SIZE_MB = 10;

// Prompt to guide the LLM extraction
const INVOICE_EXTRACTION_PROMPT = `
You are an expert invoice data extraction assistant.
Evaluate the provided document content (OCR text and/or layout) and extract the following fields into a structured JSON object:
- Vendor (name, address, phone, email, taxId)
- Customer (name, address)
- Invoice Details (invoiceNumber, invoiceDate, dueDate, deliveryDate, purchaseOrderNumber, paymentTerms)
- Line Items (description, quantity, unitPrice, total, sku, unit)
- Summary (subtotal, tax, taxRate, discount, shipping, total, currency)

Ensure all numeric values are numbers, and dates are in YYYY-MM-DD format if possible.
If a field is missing, set it to null or omit strictly based on the schema.
`;

export class InvoiceProcessor {
  private maxFileSizeMb: number;

  constructor(options?: { maxFileSizeMb?: number }) {
    this.maxFileSizeMb = options?.maxFileSizeMb ?? DEFAULT_MAX_FILE_SIZE_MB;
  }

  async processSingle(
    input: InvoiceProcessingInput
  ): Promise<InvoiceProcessingResult> {
    this.validateInput(input);

    // Layer 1: OCR
    const ocrProvider = getProvider(input.providerId);

    if (!ocrProvider.isAvailable && (!input.apiKeys || !input.apiKeys[ocrProvider.id])) {
      throw new Error(`OCR provider ${ocrProvider.name} is not available.`);
    }

    const ocrResult = await ocrProvider.process({
      file: input.buffer,
      mimeType: input.mimeType,
      filename: input.filename,
      apiKey: input.apiKeys?.[ocrProvider.id],
    });

    // Layer 2: Extraction
    const extractionProvider = getExtractionProvider(input.extractionProviderId);

    if (!extractionProvider.isAvailable) {
      throw new Error(`Extraction provider ${extractionProvider.name} is not available.`);
    }

    const extractionResult = await extractionProvider.extract({
      rawText: ocrResult.rawText,
      markdown: ocrResult.markdown,
      metadata: ocrResult.metadata,
      prompt: INVOICE_EXTRACTION_PROMPT,
    });

    return {
      invoice: extractionResult.invoice,
      ocrProvider: ocrProvider.id,
      extractionProvider: extractionProvider.id,
      totalLatencyMs: (ocrResult.latencyMs || 0) + (extractionResult.latencyMs || 0),
      ocrLatencyMs: ocrResult.latencyMs || 0,
      extractionLatencyMs: extractionResult.latencyMs || 0,
    };
  }

  async exportInvoices(
    invoices: Invoice[],
    format: ExportFormat
  ): Promise<{ data: Buffer | string; mimeType: string; filename: string }> {
    const exporter = getExporter(format);
    const data = await exporter.export(invoices);

    const timestamp = new Date().toISOString().split("T")[0];
    const filename = `invoices_${timestamp}.${exporter.fileExtension}`;

    return {
      data,
      mimeType: exporter.mimeType,
      filename,
    };
  }

  private validateInput(input: InvoiceProcessingInput): void {
    if (!input.buffer || input.buffer.length === 0) {
      throw new Error("File is empty.");
    }

    const sizeCheck = validateFileSize(input.buffer.length, this.maxFileSizeMb);
    if (!sizeCheck.ok) {
      throw new Error(sizeCheck.error);
    }

    if (!input.mimeType || !isSupportedMimeType(input.mimeType)) {
      throw new Error(
        `Unsupported file type: ${input.mimeType || "unknown"}.`
      );
    }
  }
}

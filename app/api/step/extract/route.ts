import { NextRequest, NextResponse } from "next/server";
import { getExtractionProvider } from "@/lib/providers/extraction/registry";
import { ExtractionInput } from "@/lib/providers/extraction/base";

// Default prompt if not provided (though typically it's handled by the extractor or we pass a base one)
const DEFAULT_INVOICE_PROMPT = `
You are an expert invoice data extractor. 
Your goal is to extract structured data from the provided invoice text and output it as a valid JSON object.

Follow this exact JSON structure:
{
  "vendor": {
    "name": "Vendor Name (Required)",
    "address": "Vendor Address",
    "phone": "Vendor Phone",
    "email": "Vendor Email",
    "taxId": "Vendor Tax ID / VAT"
  },
  "customer": {
    "name": "Customer Name",
    "address": "Customer Address"
  },
  "invoiceNumber": "Invoice #",
  "invoiceDate": "Date of Issue (YYYY-MM-DD)",
  "dueDate": "Due Date (YYYY-MM-DD)",
  "total": 0.00,
  "currency": "USD/EUR/etc",
  "lineItems": [
    {
      "description": "Item Description",
      "quantity": 1,
      "unitPrice": 10.00,
      "total": 10.00
    }
  ]
}

If a field is not found, use null.
The "vendor.name" is mandatory. Look for "Seller", "Biller", "Merchant", or the logo text at the top.
`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { rawText, providerId, apiKeys } = body;

    if (!rawText) {
      return NextResponse.json(
        { error: "No raw text provided" },
        { status: 400 }
      );
    }

    const provider = getExtractionProvider(providerId);

    // Inject API key if provided
    const apiKey = apiKeys?.[providerId];

    if (!provider.isAvailable && !apiKey) {
      return NextResponse.json(
        { error: `Extraction provider ${providerId} is not configured` },
        { status: 400 }
      );
    }

    const input: ExtractionInput = {
      rawText,
      prompt: DEFAULT_INVOICE_PROMPT,
      apiKey,
    };

    const result = await provider.extract(input);

    return NextResponse.json({
      success: true,
      invoice: result.invoice,
      extractionLatency: result.latencyMs,
      providerId: result.providerId,
      model: result.model,
    });
  } catch (error: any) {
    console.error("Extraction Step Error:", error);

    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const isRateLimit = errorMessage.includes("429") || errorMessage.includes("Rate limit");
    const status = isRateLimit ? 429 : 500;

    return NextResponse.json(
      { error: errorMessage },
      { status }
    );
  }
}

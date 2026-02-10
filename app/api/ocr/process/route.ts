import { NextResponse } from "next/server";

import { OcrProviderIdSchema } from "@/lib/schemas/api";
import { InvoiceProcessor } from "@/lib/services/invoice-processor";
import { validateFile } from "@/lib/utils/file";

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") || "";

  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json(
      { error: "Expected multipart/form-data." },
      { status: 400 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Failed to parse form data." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  const providerIdRaw = formData.get("providerId");

  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: "Missing file in form-data under 'file'." },
      { status: 400 },
    );
  }

  const fileValidation = validateFile(file);
  if (!fileValidation.ok) {
    return NextResponse.json(
      { error: fileValidation.error },
      { status: 400 },
    );
  }

  let providerId: "glm-ocr" | "gemini" | undefined;

  if (typeof providerIdRaw === "string" && providerIdRaw.length > 0) {
    const parsed = OcrProviderIdSchema.safeParse(providerIdRaw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: `Invalid providerId. Accepted: glm-ocr, gemini.` },
        { status: 400 },
      );
    }
    providerId = parsed.data;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = file.type || "application/octet-stream";

    const extractionProviderId = formData.get("extractionProviderId") as any;
    const apiKeysRaw = formData.get("apiKeys");
    let apiKeys: Record<string, string> | undefined;

    if (apiKeysRaw && typeof apiKeysRaw === "string") {
      try {
        apiKeys = JSON.parse(apiKeysRaw);
      } catch (e) {
        console.warn("Failed to parse apiKeys JSON", e);
      }
    }

    const processor = new InvoiceProcessor();
    const result = await processor.processSingle({
      buffer,
      mimeType: file.type,
      filename: file.name,
      providerId: providerId,
      extractionProviderId: extractionProviderId,
      apiKeys: apiKeys,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "OCR processing failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

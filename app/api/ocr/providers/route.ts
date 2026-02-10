import { NextResponse } from "next/server";

import { listProviderStatuses } from "@/lib/providers/registry";

export async function GET() {
  try {
    const providers = listProviderStatuses();

    return NextResponse.json({
      providers,
      default: process.env.DEFAULT_OCR_PROVIDER || "glm-ocr",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to list providers.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { OCRInput, OCRProviderId } from "@/lib/providers/base";
import { getProvider } from "@/lib/providers/registry";

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const file = formData.get("file") as File;
        const providerId = formData.get("providerId") as OCRProviderId;
        const apiKeysRaw = formData.get("apiKeys") as string;

        if (!file) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }

        let apiKeys: Record<string, string> | undefined;
        if (apiKeysRaw) {
            try {
                apiKeys = JSON.parse(apiKeysRaw);
            } catch (e) {
                console.warn("Failed to parse apiKeys", e);
            }
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const mimeType = file.type;

        const provider = getProvider(providerId);

        // Inject API key if provided in request
        const apiKey = apiKeys?.[providerId];

        if (!provider.isAvailable && !apiKey) {
            return NextResponse.json(
                { error: `Provider ${providerId} is not configured` },
                { status: 400 }
            );
        }

        const input: OCRInput = {
            file: buffer,
            mimeType,
            filename: file.name,
            apiKey,
        };

        const result = await provider.process(input);

        return NextResponse.json({
            success: true,
            rawText: result.rawText,
            metadata: result.metadata,
            ocrLatency: result.latencyMs,
            providerId: result.providerId,
            model: result.model,
        });
    } catch (error) {
        console.error("OCR Step Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Unknown error" },
            { status: 500 }
        );
    }
}

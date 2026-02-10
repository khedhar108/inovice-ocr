import { NextResponse } from "next/server";
import { InvoiceProcessor } from "@/lib/services/invoice-processor";
import type { ExportFormat } from "@/lib/services/exporters/base";

export async function POST(request: Request) {
    try {
        const { invoices, format } = await request.json();

        if (!invoices || !Array.isArray(invoices)) {
            return NextResponse.json(
                { error: "Invalid invoices data" },
                { status: 400 }
            );
        }

        if (!format) {
            return NextResponse.json(
                { error: "Export format is required" },
                { status: 400 }
            );
        }

        const processor = new InvoiceProcessor();
        const result = await processor.exportInvoices(
            invoices,
            format as ExportFormat
        );

        // Create headers for file download
        const headers = new Headers();
        headers.set("Content-Type", result.mimeType);
        headers.set(
            "Content-Disposition",
            `attachment; filename="${result.filename}"`
        );

        return new NextResponse(result.data as any, {
            status: 200,
            headers,
        });
    } catch (error) {
        console.error("Export error:", error);
        return NextResponse.json(
            { error: "Failed to export invoices" },
            { status: 500 }
        );
    }
}

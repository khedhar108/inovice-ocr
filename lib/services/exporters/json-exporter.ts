import type { Invoice } from "@/lib/schemas/invoice";
import type { IExporter } from "./base";

export class JsonExporter implements IExporter {
    readonly format = "json" as const;
    readonly mimeType = "application/json";
    readonly fileExtension = "json";

    async export(invoices: Invoice[]): Promise<string> {
        const exportData = {
            exportedAt: new Date().toISOString(),
            totalInvoices: invoices.length,
            invoices: invoices,
        };

        return JSON.stringify(exportData, null, 2);
    }
}

export function createJsonExporter(): JsonExporter {
    return new JsonExporter();
}

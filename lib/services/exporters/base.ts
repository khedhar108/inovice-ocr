import type { Invoice } from "@/lib/schemas/invoice";

export type ExportFormat = "excel" | "latex" | "json" | "markdown" | "csv";

export interface ExportResult {
    data: Buffer | string;
    mimeType: string;
    filename: string;
    format: ExportFormat;
}

export interface IExporter {
    readonly format: ExportFormat;
    readonly mimeType: string;
    readonly fileExtension: string;

    export(invoices: Invoice[]): Promise<Buffer | string>;
}

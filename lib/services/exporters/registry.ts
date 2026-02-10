import { createExcelExporter } from "./excel-exporter";
import { createLatexExporter } from "./latex-exporter";
import { createMarkdownExporter } from "./markdown-exporter";
import { createJsonExporter } from "./json-exporter";
import type { IExporter, ExportFormat } from "./base";

const exporters = new Map<ExportFormat, IExporter>([
    ["excel", createExcelExporter()],
    ["latex", createLatexExporter()],
    ["markdown", createMarkdownExporter()],
    ["json", createJsonExporter()],
]);

export function getExporter(format?: ExportFormat): IExporter {
    const defaultFormat =
        (process.env.DEFAULT_EXPORT_FORMAT as ExportFormat) || "excel";
    const exportFormat = format || defaultFormat;
    const exporter = exporters.get(exportFormat);

    if (!exporter) {
        throw new Error(`Exporter for format "${exportFormat}" not found`);
    }

    return exporter;
}

export function listExporters(): IExporter[] {
    return Array.from(exporters.values());
}

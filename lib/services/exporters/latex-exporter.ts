import type { Invoice } from "@/lib/schemas/invoice";
import type { IExporter } from "./base";

export class LatexExporter implements IExporter {
    readonly format = "latex" as const;
    readonly mimeType = "application/x-latex";
    readonly fileExtension = "tex";

    async export(invoices: Invoice[]): Promise<string> {
        let latex = `\\documentclass{article}
\\usepackage{booktabs}
\\usepackage{longtable}
\\usepackage{array}
\\usepackage[utf8]{inputenc}

\\begin{document}

\\title{Invoice Extraction Report}
\\author{Invoice OCR System}
\\date{\\today}
\\maketitle

\\section{Invoice Summary}

`;

        invoices.forEach((inv, index) => {
            latex += `\\subsection{Invoice ${this.escape(inv.invoiceNumber || "Unknown")}}

\\begin{tabular}{ll}
\\toprule
\\textbf{Field} & \\textbf{Value} \\\\
\\midrule
Vendor & ${this.escape(inv.vendor.name || "Unknown Vendor")} \\\\
`;

            if (inv.vendor.taxId) {
                latex += `Tax ID & ${this.escape(inv.vendor.taxId || "")} \\\\\n`;
            }

            if (inv.customer?.name) {
                latex += `Customer & ${this.escape(inv.customer.name || "Unknown Customer")} \\\\\n`;
            }

            latex += `Invoice Date & ${this.escape(inv.invoiceDate || "")} \\\\
Due Date & ${this.escape(inv.dueDate || "N/A")} \\\\
Currency & ${this.escape(inv.summary?.currency || "USD")} \\\\
Subtotal & ${(inv.summary?.subtotal || 0).toFixed(2)} \\\\
Tax & ${(inv.summary?.tax || 0).toFixed(2)} \\\\
`;

            if (inv.summary?.discount && inv.summary.discount > 0) {
                latex += `Discount & ${inv.summary.discount.toFixed(2)} \\\\\n`;
            }

            if (inv.summary?.shipping && inv.summary.shipping > 0) {
                latex += `Shipping & ${inv.summary.shipping.toFixed(2)} \\\\\n`;
            }

            latex += `\\textbf{Total} & \\textbf{${(inv.summary?.total || 0).toFixed(2)}} \\\\
\\bottomrule
\\end{tabular}

\\subsubsection{Line Items}

\\begin{longtable}{p{6cm}rrr}
\\toprule
\\textbf{Description} & \\textbf{Qty} & \\textbf{Unit Price} & \\textbf{Total} \\\\
\\midrule
`;

            inv.lineItems.forEach((item) => {
                latex += `${this.escape(item.description || "")} & ${item.quantity || 0} & ${(item.unitPrice || 0).toFixed(2)} & ${(item.total || 0).toFixed(2)} \\\\\n`;
            });

            latex += `\\bottomrule
\\end{longtable}

`;

            if (index < invoices.length - 1) {
                latex += `\\clearpage\n\n`;
            }
        });

        latex += `\\end{document}`;
        return latex;
    }

    private escape(text: string): string {
        if (!text) return "";
        return text
            .replace(/\\/g, "\\textbackslash{}")
            .replace(/[&%$#_{}]/g, "\\$&")
            .replace(/~/g, "\\textasciitilde{}")
            .replace(/\^/g, "\\textasciicircum{}");
    }
}

export function createLatexExporter(): LatexExporter {
    return new LatexExporter();
}

import type { Invoice } from "@/lib/schemas/invoice";
import type { IExporter } from "./base";

export class MarkdownExporter implements IExporter {
    readonly format = "markdown" as const;
    readonly mimeType = "text/markdown";
    readonly fileExtension = "md";

    async export(invoices: Invoice[]): Promise<string> {
        let md = `# Invoice Extraction Report\n\n`;
        md += `**Generated**: ${new Date().toISOString()}\n`;
        md += `**Total Invoices**: ${invoices.length}\n\n`;
        md += `---\n\n`;

        invoices.forEach((inv, index) => {
            md += `## ${index + 1}. Invoice ${inv.invoiceNumber}\n\n`;

            // Vendor Information
            md += `### Vendor\n\n`;
            md += `- **Name**: ${inv.vendor.name || "Unknown Vendor"}\n`;
            if (inv.vendor.address) md += `- **Address**: ${inv.vendor.address}\n`;
            if (inv.vendor.phone) md += `- **Phone**: ${inv.vendor.phone}\n`;
            if (inv.vendor.email) md += `- **Email**: ${inv.vendor.email}\n`;
            if (inv.vendor.taxId) md += `- **Tax ID**: ${inv.vendor.taxId}\n`;
            md += `\n`;

            // Customer Information
            if (inv.customer?.name) {
                md += `### Customer\n\n`;
                md += `- **Name**: ${inv.customer.name || "Unknown Customer"}\n`;
                if (inv.customer.address)
                    md += `- **Address**: ${inv.customer.address}\n`;
                md += `\n`;
            }

            // Invoice Details
            md += `### Details\n\n`;
            md += `- **Invoice Date**: ${inv.invoiceDate || "N/A"}\n`;
            if (inv.dueDate) md += `- **Due Date**: ${inv.dueDate || "N/A"}\n`;
            if (inv.deliveryDate) md += `- **Delivery Date**: ${inv.deliveryDate || "N/A"}\n`;
            if (inv.purchaseOrderNumber)
                md += `- **PO Number**: ${inv.purchaseOrderNumber || "N/A"}\n`;
            if (inv.paymentTerms) md += `- **Payment Terms**: ${inv.paymentTerms || "N/A"}\n`;
            md += `\n`;

            // Line Items
            md += `### Line Items\n\n`;
            md += `| # | Description | SKU | Qty | Unit | Unit Price | Total |\n`;
            md += `|---|-------------|-----|-----|------|------------|-------|\n`;

            inv.lineItems.forEach((item, idx) => {
                md += `| ${idx + 1} | ${item.description || ""} | ${item.sku || "-"} | ${item.quantity || 0} | ${item.unit || "ea"} | ${inv.summary?.currency || "USD"} ${(item.unitPrice || 0).toFixed(2)} | ${inv.summary?.currency || "USD"} ${(item.total || 0).toFixed(2)} |\n`;
            });

            md += `\n`;

            // Summary
            md += `### Summary\n\n`;
            md += `| Item | Amount |\n`;
            md += `|------|--------|\n`;
            md += `| Subtotal | ${inv.summary?.currency || "USD"} ${(inv.summary?.subtotal || 0).toFixed(2)} |\n`;
            if (inv.summary?.discount && inv.summary.discount > 0) {
                md += `| Discount | -${inv.summary?.currency || "USD"} ${inv.summary.discount.toFixed(2)} |\n`;
            }
            if (inv.summary?.shipping && inv.summary.shipping > 0) {
                md += `| Shipping | ${inv.summary?.currency || "USD"} ${inv.summary.shipping.toFixed(2)} |\n`;
            }
            md += `| Tax | ${inv.summary?.currency || "USD"} ${(inv.summary?.tax || 0).toFixed(2)} |\n`;
            md += `| **Total** | **${inv.summary?.currency || "USD"} ${(inv.summary?.total || 0).toFixed(2)}** |\n`;

            if (inv.notes) {
                md += `\n**Notes**: ${inv.notes}\n`;
            }

            md += `\n---\n\n`;
        });

        return md;
    }
}

export function createMarkdownExporter(): MarkdownExporter {
    return new MarkdownExporter();
}

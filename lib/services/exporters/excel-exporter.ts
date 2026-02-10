import ExcelJS from "exceljs";
import type { Invoice } from "@/lib/schemas/invoice";
import type { IExporter } from "./base";

export class ExcelExporter implements IExporter {
    readonly format = "excel" as const;
    readonly mimeType =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    readonly fileExtension = "xlsx";

    async export(invoices: Invoice[]): Promise<Buffer> {
        const workbook = new ExcelJS.Workbook();

        // Sheet 1: Invoice Summary
        const summarySheet = workbook.addWorksheet("Invoices");
        summarySheet.columns = [
            { header: "Invoice Number", key: "invoiceNumber", width: 18 },
            { header: "Vendor Name", key: "vendorName", width: 25 },
            { header: "Vendor Tax ID", key: "vendorTaxId", width: 15 },
            { header: "Customer Name", key: "customerName", width: 25 },
            { header: "Invoice Date", key: "invoiceDate", width: 12 },
            { header: "Due Date", key: "dueDate", width: 12 },
            { header: "Currency", key: "currency", width: 10 },
            { header: "Subtotal", key: "subtotal", width: 12 },
            { header: "Tax", key: "tax", width: 12 },
            { header: "Discount", key: "discount", width: 12 },
            { header: "Shipping", key: "shipping", width: 12 },
            { header: "Total", key: "total", width: 12 },
            { header: "Payment Terms", key: "paymentTerms", width: 15 },
            { header: "PO Number", key: "purchaseOrder", width: 15 },
        ];

        // Style header row
        summarySheet.getRow(1).font = { bold: true };
        summarySheet.getRow(1).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFE0E0E0" },
        };

        invoices.forEach((inv) => {
            summarySheet.addRow({
                invoiceNumber: inv.invoiceNumber || "",
                vendorName: inv.vendor.name,
                vendorTaxId: inv.vendor.taxId || "",
                customerName: inv.customer?.name || "",
                invoiceDate: inv.invoiceDate || "",
                dueDate: inv.dueDate || "",
                currency: inv.summary?.currency || "USD",
                subtotal: inv.summary?.subtotal || 0,
                tax: inv.summary?.tax || 0,
                discount: inv.summary?.discount || 0,
                shipping: inv.summary?.shipping || 0,
                total: inv.summary?.total || 0,
                paymentTerms: inv.paymentTerms || "",
                purchaseOrder: inv.purchaseOrderNumber || "",
            });
        });

        // Sheet 2: Line Items
        const itemsSheet = workbook.addWorksheet("Line Items");
        itemsSheet.columns = [
            { header: "Invoice Number", key: "invoiceNumber", width: 18 },
            { header: "Description", key: "description", width: 40 },
            { header: "SKU", key: "sku", width: 15 },
            { header: "Quantity", key: "quantity", width: 10 },
            { header: "Unit", key: "unit", width: 10 },
            { header: "Unit Price", key: "unitPrice", width: 12 },
            { header: "Total", key: "total", width: 12 },
        ];

        // Style header row
        itemsSheet.getRow(1).font = { bold: true };
        itemsSheet.getRow(1).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFE0E0E0" },
        };

        invoices.forEach((inv) => {
            inv.lineItems.forEach((item) => {
                itemsSheet.addRow({
                    invoiceNumber: inv.invoiceNumber,
                    description: item.description,
                    sku: item.sku || "",
                    quantity: item.quantity,
                    unit: item.unit || "ea",
                    unitPrice: item.unitPrice,
                    total: item.total,
                });
            });
        });

        // Generate buffer
        const buffer = await workbook.xlsx.writeBuffer();
        return buffer as unknown as Buffer;
    }
}

export function createExcelExporter(): ExcelExporter {
    return new ExcelExporter();
}

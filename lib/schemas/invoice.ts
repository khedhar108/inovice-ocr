import { z } from "zod";

export const VendorSchema = z.object({
  name: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  taxId: z.string().optional().nullable(),
});

export const CustomerSchema = z.object({
  name: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
});

export const LineItemSchema = z.object({
  description: z.string().optional().nullable(),
  quantity: z.number().optional().nullable(),
  unitPrice: z.number().optional().nullable(),
  total: z.number().optional().nullable(),
  sku: z.string().optional().nullable(),
  unit: z.string().optional().nullable(),
});

export const InvoiceSummarySchema = z.object({
  subtotal: z.number().optional().nullable(),
  tax: z.number().optional().nullable(),
  taxRate: z.number().optional().nullable(),
  discount: z.number().optional().nullable(),
  shipping: z.number().optional().nullable(),
  total: z.number().optional().nullable(),
  currency: z.string().optional().nullable(),
});

export const InvoiceSchema = z.object({
  vendor: VendorSchema,
  customer: CustomerSchema.optional().nullable(),
  invoiceNumber: z.string().optional().nullable(),
  invoiceDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  deliveryDate: z.string().optional().nullable(),
  purchaseOrderNumber: z.string().optional().nullable(),
  paymentTerms: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  lineItems: z.array(LineItemSchema).default([]),
  summary: InvoiceSummarySchema.optional().nullable(),
  rawText: z.string().optional().nullable(),
});

export type Vendor = z.infer<typeof VendorSchema>;
export type Customer = z.infer<typeof CustomerSchema>;
export type LineItem = z.infer<typeof LineItemSchema>;
export type InvoiceSummary = z.infer<typeof InvoiceSummarySchema>;
export type Invoice = z.infer<typeof InvoiceSchema>;

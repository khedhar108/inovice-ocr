# Invoice OCR Project Plan

> **Architecture:** See [architecture.md](./architecture.md) for full technical design.  
> **Stack:** Next.js 15 · TypeScript · Tailwind CSS · shadcn/ui  
> **Deploy:** Vercel (one-command, zero Docker)

---

## Goal

Build an invoice OCR system that accepts single or multiple invoice files,
extracts key fields through pluggable AI-driven OCR providers, and outputs a
downloadable Excel file — all within a single Next.js full-stack application.

## Objectives

- Support batch uploads (single/multiple invoices).
- Extract structured invoice data reliably.
- Provide an Excel export for downstream use.
- Keep OCR implementation modular to swap providers without refactoring.
- **Deploy smoothly** — single runtime (Node.js), no Python, no Docker required.

## Scope

**In scope**
- File upload (drag-and-drop) and batch processing.
- OCR extraction and normalization into a common Zod-validated schema.
- Excel generation (summary sheet + line items sheet) and download.
- Provider selection UI (user picks which OCR model to use).
- Health check endpoint showing provider availability.

**Out of scope (initial phase)**
- Human-in-the-loop validation UI.
- Automated fraud detection.
- Accounting system integrations.
- User authentication / invoice history (database).

## OCR Module Strategy (Pluggable Providers)

Design an OCR layer with a common TypeScript interface (`IOCRProvider`) so
providers can be swapped at runtime via environment variables or user selection:

| Provider | API Type | Cost | Notes |
|---|---|---|---|
| **Gemini Vision** | Google Cloud API | Free tier (15 RPM) | First to implement — easiest setup |
| **GLM-OCR** | Ollama / vLLM / Zhipu MaaS | Free (local) or pay-per-use | Best accuracy for complex documents |
| **DeepSeek OCR** | OpenAI-compatible API | Pay-per-use | Good alternative provider |

### Provider Interface (TypeScript)

```typescript
interface IOCRProvider {
  readonly id: string;          // "glm-ocr" | "gemini" | "deepseek"
  readonly name: string;
  readonly isAvailable: boolean;

  process(file: Buffer, mimeType: string): Promise<OCRResult>;
}
```

### Key Design Decision: No Python

GLM-OCR exposes an **OpenAI-compatible REST API** when deployed via Ollama /
vLLM / SGLang. The Python SDK is just a convenience wrapper around HTTP calls.
TypeScript can make the same calls with `fetch()` or the `openai` npm package.
This eliminates the need for a Python runtime and enables single-command
deployment to Vercel.

### Benefits

- Easy provider replacement without app-wide changes.
- A/B testing or fallback routing per document type.
- Vendor-agnostic pipeline.
- **Single runtime** — no Python/Node.js coordination headaches.

## Data Model (Extracted Fields)

Validated via Zod schemas shared between client and server:

- Vendor (name, address, phone, email, tax ID)
- Customer (name, address)
- Invoice number
- Invoice date, due date, delivery date
- Line items (description, quantity, unit price, total, SKU, unit)
- Summary (subtotal, tax, tax rate, discount, shipping, total)
- Currency (ISO 4217)
- Payment terms
- Purchase order / reference number
- Notes

## Pipeline Overview

1. User uploads invoice file(s) via drag-and-drop UI.
2. Next.js API route validates files (type, size, extension).
3. Route to selected OCR provider (or default from env).
4. Provider sends image to model API, receives raw text/markdown.
5. Parse raw response into normalized Invoice schema (Zod validation).
6. Return structured JSON to frontend for preview.
7. User reviews data, clicks "Export Excel".
8. API generates .xlsx (summary sheet + line items sheet) and triggers download.

## Excel Output

- **Sheet 1 "Invoices":** One row per invoice with summary fields.
- **Sheet 2 "Line Items":** One row per line item, linked by invoice number.
- Generated using `exceljs` library.

## Risks & Mitigations

- **OCR accuracy variance** → configurable provider selection, allow reprocessing with different provider.
- **Provider API limits** → batch throttling (`MAX_CONCURRENCY=5`) and retries.
- **Field inconsistency** → Zod normalization layer with robust defaults and tolerance for rounding.
- **Provider unavailability** → health check endpoint, graceful error messages, fallback provider option.

## Milestones

| # | Milestone | Description |
|---|---|---|
| 1 | Project scaffold | Next.js + Tailwind + shadcn/ui + TypeScript config |
| 2 | Zod schemas | Invoice, LineItem, Vendor, API request/response |
| 3 | Provider interface | `IOCRProvider` + registry + config loader |
| 4 | Gemini provider | First provider (free tier, no self-hosting) |
| 5 | API routes | `/api/ocr/process` + `/api/health` |
| 6 | Upload UI | FileUpload + ProviderSelect + ProcessingStatus |
| 7 | Results UI | InvoicePreview + ResultTable |
| 8 | Excel export | ExcelJS integration + `/api/ocr/export` |
| 9 | GLM-OCR provider | Ollama + vLLM + Zhipu MaaS modes |
| 10 | DeepSeek provider | OpenAI-compatible client |
| 11 | Batch processing | `/api/ocr/batch` + parallel execution |
| 12 | Testing + deploy | Vitest tests + Vercel deployment |

## Success Criteria

- Upload multiple invoices and receive a valid Excel file.
- Consistent schema across all OCR providers.
- Provider can be swapped with minimal changes (env var or UI dropdown).
- **Deployable with `git push`** — no Docker, no Python, no manual infra.
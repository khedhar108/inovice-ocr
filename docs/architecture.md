# Invoice OCR — Architecture Document

> **Last updated:** 2025-02  
> **Status:** Approved — ready for implementation  
> **Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · shadcn/ui

---

## 1. Vision

A single Next.js full-stack application that accepts invoice images/PDFs,
extracts structured data through pluggable OCR providers (GLM-OCR, Gemini
Vision, DeepSeek OCR), and exports the results to a downloadable Excel file.

**Zero Python. One runtime. One-command deploy.**

---

## 2. Why Next.js Full-Stack (No Python)

### The problem with Python + Next.js

| Concern | Python + Next.js | Next.js Only |
|---|---|---|
| Runtimes to manage | 2 (Python + Node.js) | 1 (Node.js) |
| Vercel / Netlify deploy | ❌ Doesn't run Python | ✅ Native support |
| Docker required? | Yes | No |
| CORS configuration | Manual | Not needed — same origin |
| Environment complexity | Two `.env` files, two build steps | One `.env.local`, one build |
| CI/CD pipeline | Custom multi-stage | `git push` → auto-deploy |
| SSL / HTTPS | Manual (Let's Encrypt) | Automatic (Vercel) |

### Why the Python SDK is unnecessary

GLM-OCR, when deployed via **Ollama / vLLM / SGLang**, exposes an
**OpenAI-compatible REST API**. The Python SDK is just a convenience wrapper
around HTTP calls. TypeScript can make the same calls with `fetch()` or the
`openai` npm package.

```
Python SDK does this internally:
  POST http://localhost:8080/v1/chat/completions  { model: "glm-ocr", ... }

TypeScript does the exact same thing:
  fetch("http://localhost:8080/v1/chat/completions", { body: JSON.stringify({ model: "glm-ocr", ... }) })
```

### Node.js equivalents for every Python dependency

| Purpose | Python Package | Node.js / TypeScript Equivalent |
|---|---|---|
| GLM-OCR calls | `glmocr` | `openai` (npm) or raw `fetch()` |
| Gemini Vision | `google-generativeai` | `@google/generative-ai` |
| Groq (hybrid) | `groq` | `groq-sdk` |
| DeepSeek OCR | `openai` (Python) | `openai` (npm) |
| Excel export | `openpyxl` | `exceljs` |
| File uploads | `python-multipart` | Built into Next.js |
| Validation | `pydantic` | `zod` |
| Env variables | `python-dotenv` | Built into Next.js |
| HTTP client | `httpx` | Built-in `fetch()` |
| Image processing | `pillow` | `sharp` |

---

## 3. High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                        User's Browser                            │
│                                                                  │
│  ┌──────────────┐  ┌────────────────┐  ┌──────────────────────┐ │
│  │  File Upload  │  │  Invoice       │  │  Excel Download      │ │
│  │  (Drag&Drop)  │  │  Preview Table │  │  Button              │ │
│  └──────┬────────┘  └────────────────┘  └──────────────────────┘ │
│         │                                                        │
│         │  POST /api/ocr/process                                 │
│         │  POST /api/ocr/batch                                   │
│         │  POST /api/ocr/export                                  │
└─────────┼────────────────────────────────────────────────────────┘
          │
          ▼
┌──────────────────────────────────────────────────────────────────┐
│                Next.js Full-Stack Application                    │
│                (Single Node.js Runtime)                          │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                  React Server Components                   │  │
│  │  app/layout.tsx · app/page.tsx · app/results/page.tsx      │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │               API Route Handlers (Edge/Node)               │  │
│  │                                                            │  │
│  │  /api/health          → Health check + provider status     │  │
│  │  /api/ocr/process     → Single invoice processing         │  │
│  │  /api/ocr/batch       → Batch invoice processing          │  │
│  │  /api/ocr/export      → Excel file generation             │  │
│  │  /api/providers       → List available providers           │  │
│  └───────────────────┬────────────────────────────────────────┘  │
│                      │                                           │
│  ┌───────────────────▼────────────────────────────────────────┐  │
│  │              Invoice Processor Service                     │  │
│  │                                                            │  │
│  │  1. Validate uploaded files (type, size)                   │  │
│  │  2. Convert file to base64 / buffer                        │  │
│  │  3. Route to selected OCR provider                         │  │
│  │  4. Parse raw response → normalize to Invoice schema       │  │
│  │  5. Return structured JSON or generate Excel               │  │
│  └───────────────────┬────────────────────────────────────────┘  │
│                      │                                           │
│  ┌───────────────────▼────────────────────────────────────────┐  │
│  │           OCR Provider Layer (Strategy Pattern)            │  │
│  │                                                            │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌───────────────────┐  │  │
│  │  │  GLM-OCR    │  │  Gemini     │  │  DeepSeek OCR     │  │  │
│  │  │  Provider   │  │  Provider   │  │  Provider         │  │  │
│  │  │             │  │             │  │                   │  │  │
│  │  │ Ollama API  │  │ Google API  │  │ DeepSeek API      │  │  │
│  │  │ vLLM API    │  │             │  │                   │  │  │
│  │  │ Zhipu MaaS  │  │             │  │                   │  │  │
│  │  └──────┬──────┘  └──────┬──────┘  └────────┬──────────┘  │  │
│  └─────────┼───────────────┼──────────────────┼──────────────┘  │
└────────────┼───────────────┼──────────────────┼─────────────────┘
             │               │                  │
             ▼               ▼                  ▼
       ┌──────────┐   ┌───────────┐   ┌──────────────────┐   ┌───────────────┐
       │  Groq    │   │  Ollama   │   │  Google Cloud    │   │  DeepSeek API │
       │ (Cloud)  │   │  (Local)  │   │     (Cloud)      │   │    (Cloud)    │
       └──────────┘   └───────────┘   └──────────────────┘   └───────────────┘
```

---

## 4. Project Structure

```
Invoice-ocr/
│
├── src/
│   │
│   ├── app/                              # Next.js App Router
│   │   ├── layout.tsx                    # Root layout (fonts, providers, metadata)
│   │   ├── page.tsx                      # Home page — file upload UI
│   │   ├── results/
│   │   │   └── page.tsx                  # Results page — invoice preview + export
│   │   ├── globals.css                   # Tailwind base styles
│   │   └── api/                          # API Route Handlers
│   │       ├── health/
│   │       │   └── route.ts              # GET  /api/health
│   │       ├── ocr/
│   │       │   ├── process/
│   │       │   │   └── route.ts          # POST /api/ocr/process
│   │       │   ├── batch/
│   │       │   │   └── route.ts          # POST /api/ocr/batch
│   │       │   └── export/
│   │       │       └── route.ts          # POST /api/ocr/export
│   │       └── providers/
│   │           └── route.ts              # GET  /api/providers
│   │
│   ├── components/                       # React components
│   │   ├── ui/                           # shadcn/ui primitives
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── select.tsx
│   │   │   ├── table.tsx
│   │   │   ├── toast.tsx
│   │   │   └── progress.tsx
│   │   ├── FileUpload.tsx                # Drag-and-drop upload zone
│   │   ├── ProviderSelect.tsx            # OCR provider dropdown
│   │   ├── InvoicePreview.tsx            # Structured invoice card
│   │   ├── ResultTable.tsx               # Batch results data table
│   │   ├── ExcelDownload.tsx             # Download trigger button
│   │   ├── ProcessingStatus.tsx          # Progress indicator
│   │   └── Header.tsx                    # App header / nav
│   │
│   ├── lib/                              # Core business logic
│   │   │
│   │   ├── providers/                    # OCR provider implementations
│   │   │   ├── base.ts                   # IOCRProvider interface + types
│   │   │   ├── glm-ocr.ts               # GLM-OCR (Ollama / vLLM / Zhipu MaaS)
│   │   │   ├── gemini.ts                 # Gemini Vision (Google AI)
│   │   │   ├── deepseek.ts              # DeepSeek OCR
│   │   │   ├── registry.ts              # Provider registry + factory
│   │   │   └── index.ts                  # Public barrel export
│   │   │
│   │   ├── services/                     # Business logic services
│   │   │   ├── invoice-processor.ts      # Orchestrates file → OCR → schema
│   │   │   ├── excel-exporter.ts         # Generates .xlsx from Invoice[]
│   │   │   └── file-validator.ts         # File type, size, extension checks
│   │   │
│   │   ├── schemas/                      # Zod validation schemas
│   │   │   ├── invoice.ts                # Invoice, LineItem, Vendor, etc.
│   │   │   ├── api.ts                    # API request / response shapes
│   │   │   └── config.ts                 # Environment config schema
│   │   │
│   │   ├── utils/                        # Shared utilities
│   │   │   ├── file.ts                   # Base64 encoding, MIME detection
│   │   │   ├── logger.ts                 # Structured logging helper
│   │   │   └── errors.ts                 # Custom error classes
│   │   │
│   │   └── config.ts                     # Env var loader + typed config
│   │
│   ├── hooks/                            # React custom hooks
│   │   ├── useInvoiceUpload.ts           # Upload state + API call
│   │   ├── useProviders.ts               # Fetch available providers
│   │   └── useExcelExport.ts             # Export trigger + download
│   │
│   └── types/                            # Shared TypeScript types
│       ├── invoice.ts                    # Invoice, LineItem, Vendor, etc.
│       ├── provider.ts                   # Provider config, response types
│       └── api.ts                        # API request/response DTOs
│
├── public/                               # Static assets
│   ├── favicon.ico
│   └── logo.svg
│
├── docs/                                 # Project documentation
│   ├── architecture.md                   # This file
│   └── plan.md                           # Original project plan
│
├── __tests__/                            # Test files
│   ├── lib/
│   │   ├── providers/
│   │   │   ├── glm-ocr.test.ts
│   │   │   ├── gemini.test.ts
│   │   │   └── deepseek.test.ts
│   │   └── services/
│   │       ├── invoice-processor.test.ts
│   │       └── excel-exporter.test.ts
│   └── api/
│       ├── process.test.ts
│       └── batch.test.ts
│
├── package.json                          # Dependencies + scripts
├── pnpm-lock.yaml                        # Lockfile
├── next.config.ts                        # Next.js configuration
├── tsconfig.json                         # TypeScript configuration
├── tailwind.config.ts                    # Tailwind CSS configuration
├── postcss.config.mjs                    # PostCSS (required by Tailwind)
├── components.json                       # shadcn/ui configuration
├── .env.local                            # Local env vars (git-ignored)
├── .env.example                          # Env template (committed)
├── .gitignore
├── Dockerfile                            # Optional: container deployment
└── README.md                             # Setup + usage guide
```

---

## 5. OCR Provider Design

### 5.1 Provider Interface

Every OCR provider implements a single contract:

```typescript
// src/lib/providers/base.ts

export interface OCRProviderConfig {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeout?: number;           // ms, default 60_000
}

export interface OCRResult {
  raw: string;                // Raw text/markdown from model
  structured: ParsedInvoice;  // Normalized invoice data
  confidence?: number;        // 0-1 confidence score
  processingTimeMs: number;   // Wall-clock time
}

export interface IOCRProvider {
  readonly id: string;        // "glm-ocr" | "gemini" | "deepseek"
  readonly name: string;      // Human-readable name
  readonly isAvailable: boolean;

  process(file: Buffer, mimeType: string): Promise<OCRResult>;
}
```

### 5.2 Provider Implementations

#### Groq Provider (Recommended)
Uses Llama-3.2-Vision for OCR and Llama-3-70b for Extraction.
- **Speed**: Sub-second visual processing.
- **Cost**: Extremely low / free tier available.
- **Env**: `GROQ_API_KEY` (from https://console.groq.com)

#### GLM-OCR Provider

GLM-OCR deployed via Ollama, vLLM, or SGLang exposes an OpenAI-compatible
REST API. The provider calls it using the `openai` npm package or raw
`fetch()`:

```
GLM-OCR Model Deployment (runs separately):
  - Ollama:  ollama run glm-ocr          → http://localhost:11434
  - vLLM:    vllm serve zai-org/GLM-OCR  → http://localhost:8080/v1
  - SGLang:  sglang.launch_server ...    → http://localhost:8080/v1
  - Zhipu MaaS:  cloud API              → https://open.bigmodel.cn/api

Next.js calls it via HTTP — no Python SDK needed.
```

**Three sub-modes controlled by env vars:**

| Mode | Env Vars | Description |
|---|---|---|
| Ollama (local) | `GLM_OCR_MODE=ollama` `GLM_OCR_BASE_URL=http://localhost:11434` | Easiest local setup, no GPU needed for small models |
| vLLM / SGLang | `GLM_OCR_MODE=openai` `GLM_OCR_BASE_URL=http://localhost:8080/v1` | Self-hosted GPU server, OpenAI-compatible API |
| Zhipu MaaS | `GLM_OCR_MODE=maas` `GLM_OCR_API_KEY=xxx` | Official cloud API, no self-hosting |

#### Gemini Vision Provider

Uses the official `@google/generative-ai` Node.js SDK:

```
Gemini API (cloud, free tier):
  - 15 RPM free → ~900 invoices/hour
  - Env: GEMINI_API_KEY (from https://aistudio.google.com)
  - Model: gemini-2.0-flash-exp (default)
```

#### DeepSeek OCR Provider

Uses the `openai` npm package pointed at DeepSeek's API:

```
DeepSeek API (cloud):
  - Env: DEEPSEEK_API_KEY
  - Env: DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
  - Model: deepseek-chat (with vision)
```

### 5.3 Provider Registry

```typescript
// src/lib/providers/registry.ts

// Providers are lazily instantiated based on which env vars are set.
// The registry exposes:
//   getProvider(id: string): IOCRProvider
//   getDefaultProvider(): IOCRProvider
//   listAvailable(): ProviderInfo[]
```

### 5.4 Adding a New Provider

To add a new provider (e.g., PaddleOCR, Claude Vision):

1. Create `src/lib/providers/new-provider.ts` implementing `IOCRProvider`
2. Register it in `src/lib/providers/registry.ts`
3. Add env vars to `.env.example`
4. Done — no other files change

---

## 6. Data Model (Zod Schemas)

### 6.1 Invoice Schema

```typescript
// src/lib/schemas/invoice.ts

Address {
  street?:    string
  city?:      string
  state?:     string
  zipCode?:   string
  country?:   string
}

Vendor {
  name:       string        // required
  address?:   Address
  phone?:     string
  email?:     string
  taxId?:     string
}

Customer {
  name:       string        // required
  address?:   Address
  phone?:     string
  email?:     string
}

LineItem {
  description:  string      // required
  quantity:     number      // >= 0
  unitPrice:    number      // >= 0
  total:        number      // >= 0
  sku?:         string
  unit?:        string      // "ea", "kg", "hr"
}

InvoiceDates {
  invoiceDate:  string      // ISO 8601 date
  dueDate?:     string
  deliveryDate?: string
}

InvoiceSummary {
  subtotal:     number      // >= 0
  tax:          number      // >= 0
  taxRate?:     number      // 0-1
  discount?:    number      // >= 0
  shipping?:    number      // >= 0
  total:        number      // >= 0
}

Invoice {
  invoiceNumber:    string
  currency:         string          // ISO 4217, default "USD"
  vendor:           Vendor
  customer?:        Customer
  dates:            InvoiceDates
  lineItems:        LineItem[]
  summary:          InvoiceSummary
  paymentTerms?:    string          // "Net 30", etc.
  purchaseOrder?:   string
  notes?:           string

  // Metadata (set by processor, not by OCR)
  _provider?:       string
  _processingMs?:   number
  _confidence?:     number
}
```

### 6.2 API Schemas

```
ProcessRequest:
  file:       File (multipart)
  provider?:  "glm-ocr" | "gemini" | "deepseek"

ProcessResponse:
  success:          boolean
  data:             Invoice
  providerUsed:     string
  processingTimeMs: number

BatchRequest:
  files:      File[] (multipart, max 20)
  provider?:  string

BatchResponse:
  success:        boolean
  data:           Invoice[]
  totalProcessed: number
  totalFailed:    number
  errors?:        { filename: string; error: string }[]

ExportRequest:
  invoices:   Invoice[]     (JSON body)

ExportResponse:
  Binary .xlsx file (Content-Disposition: attachment)
```

---

## 7. API Endpoints

| Method | Path | Purpose | Auth |
|---|---|---|---|
| `GET` | `/api/health` | Health check + provider availability | None |
| `POST` | `/api/ocr/process` | Process single invoice | None |
| `POST` | `/api/ocr/batch` | Process multiple invoices | None |
| `POST` | `/api/ocr/export` | Generate Excel from parsed invoices | None |
| `GET` | `/api/providers` | List configured OCR providers | None |

### 7.1 Health Check

```
GET /api/health

200 OK
{
  "status": "healthy",
  "version": "1.0.0",
  "defaultProvider": "glm-ocr",
  "providers": {
    "glm-ocr": { "available": true,  "mode": "ollama" },
    "gemini":  { "available": true,  "mode": "cloud"  },
    "deepseek":{ "available": false, "reason": "DEEPSEEK_API_KEY not set" }
  }
}
```

### 7.2 Process Single Invoice

```
POST /api/ocr/process
Content-Type: multipart/form-data

Form fields:
  file:      <invoice.pdf>
  provider:  "glm-ocr"  (optional — uses default)

200 OK
{
  "success": true,
  "data": {
    "invoiceNumber": "INV-2024-001",
    "currency": "USD",
    "vendor": { "name": "ACME Corp", ... },
    "dates": { "invoiceDate": "2024-01-15", "dueDate": "2024-02-15" },
    "lineItems": [
      { "description": "Widget A", "quantity": 10, "unitPrice": 25.00, "total": 250.00 }
    ],
    "summary": { "subtotal": 250.00, "tax": 20.00, "total": 270.00 }
  },
  "providerUsed": "glm-ocr",
  "processingTimeMs": 2341
}

400 Bad Request  → Invalid file type or size
500 Internal     → OCR provider failure
```

### 7.3 Process Batch

```
POST /api/ocr/batch
Content-Type: multipart/form-data

Form fields:
  files:     <invoice1.pdf>, <invoice2.jpg>, ... (max 20)
  provider:  "gemini"  (optional)

200 OK
{
  "success": true,
  "data": [ { /* Invoice */ }, { /* Invoice */ }, ... ],
  "totalProcessed": 5,
  "totalFailed": 0,
  "errors": []
}
```

### 7.4 Export to Excel

```
POST /api/ocr/export
Content-Type: application/json

Body:
{
  "invoices": [ { /* Invoice */ }, { /* Invoice */ }, ... ]
}

200 OK
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="invoices_2024-01-15.xlsx"
<binary xlsx data>

Excel structure:
  Sheet 1 "Invoices":    One row per invoice (summary fields)
  Sheet 2 "Line Items":  One row per line item (linked by invoice number)
```

---

## 8. Request Flow

### 8.1 Single Invoice Processing

```
User drops invoice.pdf into the upload zone
  │
  ▼
React component calls POST /api/ocr/process (FormData)
  │
  ▼
API route handler (src/app/api/ocr/process/route.ts)
  │
  ├── 1. Validate file (type, size, extension)
  ├── 2. Read file into Buffer
  ├── 3. Detect MIME type
  ├── 4. Get provider from registry (query param or default)
  ├── 5. Call provider.process(buffer, mimeType)
  │       │
  │       ├── Convert image to base64
  │       ├── Send to OCR model API (HTTP)
  │       ├── Receive raw text / markdown / JSON
  │       └── Parse into Invoice schema (Zod validation)
  │
  ├── 6. Return ProcessResponse JSON
  │
  ▼
React receives JSON → displays in InvoicePreview component
  │
  ▼
User reviews data → clicks "Download Excel"
  │
  ▼
React calls POST /api/ocr/export with invoice data
  │
  ▼
API generates .xlsx → browser downloads file
```

### 8.2 Batch Processing

```
User drops 10 invoices into upload zone
  │
  ▼
React sends POST /api/ocr/batch (FormData with multiple files)
  │
  ▼
API route handler
  │
  ├── 1. Validate all files
  ├── 2. Process in parallel with Promise.allSettled()
  │       (max concurrency: 5 — configurable)
  ├── 3. Collect results + errors
  ├── 4. Return BatchResponse JSON
  │
  ▼
React displays ResultTable with all invoices
  │
  ▼
User clicks "Export All" → downloads combined .xlsx
```

---

## 9. Environment Variables

Single `.env.local` file at project root:

```bash
# =============================================
# GENERAL
# =============================================
NODE_ENV=development                        # development | production
NEXT_PUBLIC_APP_NAME="Invoice OCR"          # Display name in UI

# =============================================
# DEFAULT OCR PROVIDER
# =============================================
DEFAULT_OCR_PROVIDER=glm-ocr               # glm-ocr | gemini | deepseek

# =============================================
# GLM-OCR
# =============================================
GLM_OCR_MODE=ollama                         # ollama | openai | maas
GLM_OCR_BASE_URL=http://localhost:11434     # Ollama default
# GLM_OCR_BASE_URL=http://localhost:8080/v1 # vLLM / SGLang
GLM_OCR_MODEL=glm-ocr                      # Model name
GLM_OCR_API_KEY=                            # Only needed for MaaS mode
GLM_OCR_TIMEOUT=60000                       # Request timeout (ms)

# =============================================
# GEMINI VISION
# =============================================
# Get free API key: https://aistudio.google.com
GEMINI_API_KEY=                             # Required for Gemini provider
GEMINI_MODEL=gemini-2.0-flash-exp           # Model name
GEMINI_TIMEOUT=60000                        # Request timeout (ms)

# =============================================
# DEEPSEEK OCR
# =============================================
# Get API key: https://platform.deepseek.com
DEEPSEEK_API_KEY=                           # Required for DeepSeek provider
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
DEEPSEEK_MODEL=deepseek-chat                # Model name
DEEPSEEK_TIMEOUT=60000                      # Request timeout (ms)

# =============================================
# FILE UPLOAD LIMITS
# =============================================
MAX_FILE_SIZE_MB=10                         # Per-file max (MB)
MAX_BATCH_SIZE=20                           # Max files per batch
ALLOWED_EXTENSIONS=pdf,jpg,jpeg,png         # Comma-separated

# =============================================
# PROCESSING
# =============================================
MAX_CONCURRENCY=5                           # Parallel OCR calls in batch mode
```

> **Note:** `NEXT_PUBLIC_*` vars are exposed to the browser.
> All other vars are server-only (API routes).

---

## 10. Technology Stack

### Core

| Layer | Technology | Why |
|---|---|---|
| Framework | **Next.js 15** (App Router) | Full-stack, single deploy, SSR + API routes |
| Language | **TypeScript 5** | Type safety across client and server |
| Runtime | **Node.js 20+** | LTS, native fetch, good performance |
| Package Manager | **pnpm** | Fast, disk-efficient, workspace support |

### Frontend

| Purpose | Library | Why |
|---|---|---|
| Styling | **Tailwind CSS 4** | Utility-first, fast iteration |
| UI Components | **shadcn/ui** | Accessible, customizable, not a dependency |
| Icons | **Lucide React** | Consistent icon set, tree-shakable |
| Forms | **React Hook Form** | Performant form handling |
| Validation | **Zod** | Schema validation, shared with server |
| File Upload | **react-dropzone** | Mature drag-and-drop upload |
| Toasts | **Sonner** | Lightweight notification toasts |
| Tables | **@tanstack/react-table** | Headless, powerful data tables |

### Server / API

| Purpose | Library | Why |
|---|---|---|
| OCR (GLM-OCR) | **openai** (npm) | OpenAI-compatible client for GLM-OCR |
| OCR (Gemini) | **@google/generative-ai** | Official Google AI SDK |
| OCR (DeepSeek) | **openai** (npm) | DeepSeek uses OpenAI-compatible API |
| Excel Export | **exceljs** | Feature-rich .xlsx generation |
| Image Processing | **sharp** | Fast image resizing / format conversion |
| Validation | **zod** | Shared schemas with frontend |

### Development

| Purpose | Tool | Why |
|---|---|---|
| Linting | **ESLint** (flat config) | Code quality |
| Formatting | **Prettier** | Consistent style |
| Type Checking | **tsc** (`pnpm run type-check`) | Catch errors before runtime |
| Testing | **Vitest** + **React Testing Library** | Fast unit + component tests |
| Git Hooks | **husky** + **lint-staged** | Pre-commit quality gates |

---

## 11. Frontend Pages

### 11.1 Home Page (`/`)

**Purpose:** Upload invoices and trigger processing.

```
┌─────────────────────────────────────────────────────────┐
│  Invoice OCR                              [Provider ▼]  │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌───────────────────────────────────────────────────┐  │
│  │                                                   │  │
│  │     📄 Drag & drop invoice files here             │  │
│  │        or click to browse                         │  │
│  │                                                   │  │
│  │     Supports: PDF, JPG, PNG (max 10 MB)           │  │
│  │                                                   │  │
│  └───────────────────────────────────────────────────┘  │
│                                                         │
│  Selected files:                                        │
│  ┌──────────────────────────┬────────┬────────────────┐ │
│  │ invoice-001.pdf          │ 2.1 MB │ ✕ Remove       │ │
│  │ receipt-scan.jpg         │ 856 KB │ ✕ Remove       │ │
│  │ vendor-bill.png          │ 1.4 MB │ ✕ Remove       │ │
│  └──────────────────────────┴────────┴────────────────┘ │
│                                                         │
│  [ Process Invoices ]                                   │
│                                                         │
│  Processing... ████████████░░░░░░░░ 60% (3/5)          │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### 11.2 Results Page (`/results`)

**Purpose:** Review extracted data + export.

```
┌─────────────────────────────────────────────────────────┐
│  Invoice OCR — Results           [ ↓ Export Excel ]     │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Processed: 5 invoices │ Failed: 0 │ Time: 8.2s        │
│                                                         │
│  ┌───────┬──────────┬──────────┬────────┬──────────┐   │
│  │ #     │ Vendor   │ Date     │ Total  │ Status   │   │
│  ├───────┼──────────┼──────────┼────────┼──────────┤   │
│  │ INV-1 │ ACME     │ 01/15/24 │ $648   │ ✅ Done  │   │
│  │ INV-2 │ Globex   │ 01/20/24 │ $1,200 │ ✅ Done  │   │
│  │ INV-3 │ Initech  │ 02/01/24 │ $350   │ ✅ Done  │   │
│  └───────┴──────────┴──────────┴────────┴──────────┘   │
│                                                         │
│  ▼ Invoice INV-1 Details                                │
│  ┌───────────────────────────────────────────────────┐  │
│  │ Vendor:   ACME Corporation                        │  │
│  │ Date:     2024-01-15                              │  │
│  │ Due:      2024-02-15                              │  │
│  │                                                   │  │
│  │ Line Items:                                       │  │
│  │   Widget A    ×10    $25.00    $250.00            │  │
│  │   Widget B    ×5     $50.00    $250.00            │  │
│  │   Service Fee ×1     $100.00   $100.00            │  │
│  │                                                   │  │
│  │ Subtotal: $600.00                                 │  │
│  │ Tax (8%): $48.00                                  │  │
│  │ Total:    $648.00                                 │  │
│  └───────────────────────────────────────────────────┘  │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## 12. Excel Export Format

### Sheet 1: "Invoices" (Summary)

| Invoice # | Vendor | Vendor Address | Customer | Invoice Date | Due Date | Subtotal | Tax | Discount | Shipping | Total | Currency | Payment Terms | Provider |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| INV-001 | ACME Corp | 123 Main St, SF | Customer A | 2024-01-15 | 2024-02-15 | 600.00 | 48.00 | 0.00 | 0.00 | 648.00 | USD | Net 30 | glm-ocr |

### Sheet 2: "Line Items" (Detail)

| Invoice # | Description | Quantity | Unit Price | Total | SKU | Unit |
|---|---|---|---|---|---|---|
| INV-001 | Widget A | 10 | 25.00 | 250.00 | WDG-A | ea |
| INV-001 | Widget B | 5 | 50.00 | 250.00 | WDG-B | ea |
| INV-001 | Service Fee | 1 | 100.00 | 100.00 | SVC-01 | hr |

---

## 13. Deployment

### 13.1 Recommended: Vercel (Free Tier)

```
Deployment flow:

  git push origin main
       │
       ▼
  Vercel detects Next.js → builds → deploys
       │
       ▼
  https://invoice-ocr.vercel.app  (live in ~60 seconds)

What Vercel handles automatically:
  ✅ Build (next build)
  ✅ SSL / HTTPS
  ✅ CDN for static assets
  ✅ Serverless functions for API routes
  ✅ Environment variables (set via dashboard)
  ✅ Preview deployments for PRs
  ✅ Custom domain support
  ✅ Analytics
```

### 13.2 Alternative: Railway / Render

```
Same git-push deploy model:
  - Railway:  railway.app   (free tier: 500 hrs/month)
  - Render:   render.com    (free tier: 750 hrs/month)
  - Fly.io:   fly.io        (free tier: 3 shared VMs)
```

### 13.3 Alternative: Docker (Self-Hosted)

```dockerfile
# Dockerfile (only if self-hosting)
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

### 13.4 GLM-OCR Model Deployment (Separate)

The OCR model is a **separate concern** from the app:

| Option | Setup | Cost | Best For |
|---|---|---|---|
| **Ollama (local)** | `ollama run glm-ocr` | Free | Development, privacy |
| **vLLM (GPU server)** | Docker + GPU | $0.50-2/hr | Production self-host |
| **Zhipu MaaS API** | Set `GLM_OCR_API_KEY` | Pay-per-use | Zero infra management |
| **Gemini only** | Set `GEMINI_API_KEY` | Free tier | Skip GLM-OCR entirely |

> **Simplest path:** Skip self-hosting the model entirely.
> Set `DEFAULT_OCR_PROVIDER=gemini` and use Google's free API tier.
> Add GLM-OCR later when you need higher accuracy.

---

## 14. Security

| Concern | Mitigation |
|---|---|
| File uploads | Validate type (magic bytes, not just extension), enforce 10 MB limit |
| API abuse | Rate limiting via `next-rate-limit` or Vercel's built-in WAF |
| Env secrets | `.env.local` is git-ignored; use Vercel dashboard for production |
| XSS | React auto-escapes; CSP headers via `next.config.ts` |
| CORS | Not needed — frontend and API are same origin |
| Sensitive docs | Uploaded files processed in memory, never written to disk |
| API keys | Server-only env vars; never exposed to browser |

---

## 15. Performance Targets

| Metric | Target | How |
|---|---|---|
| Single invoice processing | < 5 seconds | Depends on OCR provider speed |
| Batch (10 invoices) | < 20 seconds | `Promise.allSettled` with concurrency limit |
| API route cold start | < 500 ms | Vercel serverless functions |
| Frontend TTI | < 2 seconds | Next.js SSR + code splitting |
| Bundle size (client) | < 200 KB gzipped | Tree shaking + dynamic imports |
| Excel generation | < 1 second | `exceljs` streaming |
| Lighthouse score | > 90 | Tailwind + optimized images |

---

## 16. Error Handling Strategy

```
Three error categories:

1. CLIENT ERRORS (4xx)
   - Invalid file type         → 400 + "Only PDF, JPG, PNG allowed"
   - File too large            → 413 + "File exceeds 10 MB limit"
   - Missing required fields   → 422 + Zod validation errors
   - Too many files in batch   → 400 + "Maximum 20 files per batch"

2. PROVIDER ERRORS (502/503)
   - OCR model unreachable     → 503 + "GLM-OCR service unavailable"
   - Provider timeout          → 504 + "OCR processing timed out"
   - Provider rate limit       → 429 + "Provider rate limit reached"
   - Invalid response format   → 502 + "Failed to parse OCR response"

3. INTERNAL ERRORS (500)
   - Unexpected exceptions     → 500 + generic message (details logged)
   - Excel generation failure  → 500 + "Failed to generate Excel file"

All errors return consistent JSON:
{
  "success": false,
  "error": {
    "code": "INVALID_FILE_TYPE",
    "message": "Only PDF, JPG, and PNG files are supported",
    "details": { "received": "text/plain", "allowed": ["application/pdf", ...] }
  }
}
```

---

## 17. Testing Strategy

| Layer | Tool | What to Test |
|---|---|---|
| Unit | **Vitest** | Provider parsers, Zod schemas, utility functions |
| Integration | **Vitest** | API route handlers with mocked providers |
| Component | **React Testing Library** | Upload flow, result display, error states |
| E2E (optional) | **Playwright** | Full upload → preview → download flow |

### Test commands

```bash
pnpm test              # Run all tests
pnpm test:unit         # Unit tests only
pnpm test:coverage     # With coverage report
pnpm run type-check    # TypeScript error check (always run after changes)
```

---

## 18. Development Workflow

### Initial Setup

```bash
# 1. Clone repository
git clone <repo-url>
cd Invoice-ocr

# 2. Install dependencies
pnpm install

# 3. Set up environment
cp .env.example .env.local
# Edit .env.local with your API keys

# 4. Start development server
pnpm dev
# → http://localhost:3000

# 5. (Optional) Start Ollama for local GLM-OCR
ollama run glm-ocr
# → http://localhost:11434
```

### Daily Development

```bash
pnpm dev               # Start dev server (hot reload)
pnpm run type-check    # Check TypeScript errors
pnpm test              # Run tests
pnpm build             # Production build
pnpm start             # Start production server locally
```

### package.json Scripts

```json
{
  "scripts": {
    "dev": "next dev --turbopack",
    "build": "next build",
    "start": "next start",
    "type-check": "tsc --noEmit",
    "lint": "next lint",
    "test": "vitest",
    "test:unit": "vitest run",
    "test:coverage": "vitest run --coverage"
  }
}
```

---

## 19. Future Enhancements (Post-V1)

These are explicitly **out of scope** for the initial release but the
architecture supports them:

| Enhancement | Complexity | Architecture Impact |
|---|---|---|
| User authentication (NextAuth.js) | Medium | Add auth middleware to API routes |
| Invoice history (database) | Medium | Add Prisma + PostgreSQL |
| Human-in-the-loop validation | Medium | Add editable form on results page |
| Real-time processing progress | Low | Add Server-Sent Events or WebSocket |
| Webhook notifications | Low | New API route + HTTP calls |
| Multi-language UI (i18n) | Low | `next-intl` integration |
| Accounting integrations (QuickBooks, Xero) | High | New provider adapters |
| Advanced analytics dashboard | Medium | New page + chart library |

---

## 20. Implementation Milestones

| # | Milestone | Description | Dependencies |
|---|---|---|---|
| 1 | **Project scaffold** | Next.js + Tailwind + shadcn/ui + TypeScript config | None |
| 2 | **Zod schemas** | Invoice, LineItem, Vendor, API request/response | None |
| 3 | **Provider interface** | `IOCRProvider` + registry + config loader | Milestone 2 |
| 4 | **Gemini provider** | First provider (easiest — free tier, no self-hosting) | Milestone 3 |
| 5 | **API routes** | `/api/ocr/process` + `/api/health` | Milestone 4 |
| 6 | **Upload UI** | FileUpload + ProviderSelect + ProcessingStatus | Milestone 5 |
| 7 | **Results UI** | InvoicePreview + ResultTable | Milestone 6 |
| 8 | **Excel export** | ExcelJS integration + `/api/ocr/export` | Milestone 7 |
| 9 | **GLM-OCR provider** | Ollama + vLLM/SGLang + Zhipu MaaS modes | Milestone 3 |
| 10 | **DeepSeek provider** | OpenAI-compatible client | Milestone 3 |
| 11 | **Batch processing** | `/api/ocr/batch` + parallel execution | Milestone 5 |
| 12 | **Testing** | Unit + integration tests | All above |
| 13 | **Deploy** | Vercel deployment + env setup | All above |

---

## 21. Decision Log

| Decision | Rationale | Date |
|---|---|---|
| Next.js full-stack over Python + Next.js | Single runtime, smooth deployment (Vercel), no Docker needed | 2025-02 |
| No Python SDK for GLM-OCR | Model exposes OpenAI-compatible REST API; TypeScript `fetch()` is sufficient | 2025-02 |
| Zod over io-ts / yup | Best TypeScript inference, shared client-server validation | 2025-02 |
| shadcn/ui over MUI / Ant Design | Copy-paste components (no npm dependency), fully customizable | 2025-02 |
| exceljs over SheetJS | MIT license, streaming support, better TypeScript types | 2025-02 |
| Pluggable provider pattern | Swap OCR models without touching UI or API code | 2025-02 |
| Gemini as first provider | Free tier, easiest setup, no self-hosting needed | 2025-02 |
| Dropped Groq hybrid pipeline | Added complexity for marginal gains; DeepSeek is a better third provider | 2025-02 |
| Server-only file processing | Never write uploads to disk; process in-memory for security | 2025-02 |
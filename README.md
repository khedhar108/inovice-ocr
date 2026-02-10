

![Invoice OCR Flow](public/invoice-ocr-flow.png)

# Invoice OCR — AI-Powered Invoice Extraction

Extract structured data from invoice PDFs and images using **GLM-OCR** (Zhipu MaaS) or **Gemini Vision**. Zero infrastructure, TypeScript-first, one-command deploy.

---

## Features

- **Multi-provider OCR**: Groq (Llama Vision), GLM-OCR, Gemini Vision
- **Zero infrastructure**: Cloud APIs, no GPU, no Docker required
- **TypeScript full-stack**: Single Next.js monolith
- **Client-Side PDF Processing**: Privacy-first conversion for sensitive docs
- **Structured extraction**: Vendor, line items, totals, dates
- **Zod validation**: Type-safe invoice schemas
- **OpenAI-compatible**: Standardized LLM interface

---

## Quick Start

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy `env.example` to `.env.local`:

```bash
cp env.example .env.local
```

Edit `.env.local` and add your API keys:

```bash
# Option 1: Groq (Fastest - Recommended)
GROQ_API_KEY=gsk_...

# Option 2: GLM-OCR (Complex Layouts)
GLM_OCR_API_KEY=...

# Option 3: Gemini Vision (Fallback)
GEMINI_API_KEY=...
```

**Get API keys:**
- Groq: https://console.groq.com
- GLM-OCR: https://open.bigmodel.cn
- Gemini: https://aistudio.google.com

### 3. Run development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## API Endpoints

### Process Invoice

```bash
POST /api/ocr/process

Content-Type: multipart/form-data

Fields:
  - file: File (required)
  - providerId: "glm-ocr" | "gemini" (optional, default: glm-ocr)
```

**Example with curl:**

```bash
curl -X POST http://localhost:3000/api/ocr/process \
  -F "file=@invoice.pdf" \
  -F "providerId=glm-ocr"
```

**Response:**

```json
{
  "providerId": "glm-ocr",
  "model": "glm-ocr",
  "latencyMs": 2450,
  "invoice": {
    "vendor": {
      "name": "Acme Corp",
      "address": "123 Main St",
      "taxId": "12-3456789"
    },
    "invoiceNumber": "INV-001",
    "invoiceDate": "2025-02-01",
    "summary": {
      "subtotal": 1000,
      "tax": 80,
      "total": 1080,
      "currency": "USD"
    },
    "lineItems": [...]
  }
}
```

### Health Check

```bash
GET /api/health
```

### List Providers

```bash
GET /api/ocr/providers
```

---

## Project Structure

```
invoice-ocr/
├── app/
│   ├── api/
│   │   ├── health/route.ts          # Health check endpoint
│   │   └── ocr/
│   │       ├── process/route.ts     # Single invoice OCR
│   │       └── providers/route.ts   # List providers
│   ├── page.tsx                     # Home page (upload UI)
│   └── layout.tsx
├── components/
│   ├── ui/                          # shadcn/ui components
│   └── FileUpload.tsx               # Drag-and-drop upload
├── lib/
│   ├── providers/
│   │   ├── base.ts                  # Provider interface
│   │   ├── glm-ocr.ts               # GLM-OCR provider
│   │   ├── gemini.ts                # Gemini Vision provider
│   │   └── registry.ts              # Provider registry
│   ├── schemas/
│   │   ├── invoice.ts               # Invoice Zod schemas
│   │   └── api.ts                   # API schemas
│   ├── services/
│   │   └── invoice-processor.ts     # OCR orchestration
│   └── utils/
│       ├── file.ts                  # File validation
│       └── json.ts                  # JSON extraction
└── docs/
    ├── architecture.md              # Full architecture
    └── plan.md                      # Implementation plan
```

---

## Testing

### Type check

```bash
pnpm run type-check
```

### Build

```bash
pnpm run build
```

### Run production build

```bash
pnpm run start
```

---

## Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Import project in Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

### Environment Variables (Production)

```bash
GLM_OCR_API_KEY=xxx
GLM_OCR_BASE_URL=https://open.bigmodel.cn/api/paas/v4
GLM_OCR_MODEL=glm-ocr
GEMINI_API_KEY=xxx
GEMINI_MODEL=gemini-1.5-flash
DEFAULT_OCR_PROVIDER=glm-ocr
```

---

## Architecture

## Architecture Flow

The application uses a **Dual-Layer Cognitive Engine** to ensure high accuracy and speed:

```mermaid
graph TD
    User(["User Upload"]) -->|Drag & Drop| UI["Frontend UI"]
    UI -->|If PDF| PDFConv["Client-Side PDF→Image"]
    UI -->|Image| API["Next.js API Route"]
    PDFConv -->API

    subgraph "Layer 1: OCR (The Eyes)"
    direction TB
    API -->|Route Request| Router{"Provider Router"}
    Router -->|Recommended| Groq["Groq Llama Vision"]
    Router -->|Complex Layouts| GLM["GLM-OCR"]
    Router -->|Fallback| Gemini["Gemini Vision"]
    end

    subgraph "Layer 2: Extraction (The Brain)"
    Groq -->|Raw Text + Layout| Extractor["LLM Extraction"]
    GLM -->|Raw Markdown| Extractor
    Gemini -->|Raw Text| Extractor
    Extractor -->|Deep Reasoning| Llama["Llama-3-70b / Gemini"]
    Llama -->|JSON Structure| Schema["Zod Schema Validation"]
    end

    Schema -->|Validated Data| Excel["Excel Report (.xlsx)"]
    Schema -->|Validated Data| JSON["JSON Export"]
```

### 1. Input Layer
- **Drag & Drop**: User uploads PDF or Images.
- **Client-Side Processing**: If using Groq, PDFs are converted to high-res images directly in the browser. This ensures privacy and reduces server load.

### 2. OCR Layer (The "Eyes")
- **Groq (Llama 3.2 Vision)**: *Recommended*. Ultra-fast visual processing.
- **GLM-OCR**: Specialized model for dense tables and complex Chinese/English layouts.
- **Gemini 1.5 Flash**: Multimodal fallback with large context window.

### 3. Extraction Layer (The "Brain")
- **LLM Reasoning**: Uses Llama-3-70b (via Groq) or Gemini to interpret the text.
- **Schema Mapping**: Maps unstructured text to our Zod Invoice Schema.
- **Self-Correction**: Validates types (dates, numbers) and nullifies missing restricted fields.

### 4. Output Layer
- **Validation**: Final Zod check to ensure type safety.
- **Export**: Generates Excel (with dynamic headers), JSON, or Markdown reports.

---

## Provider Configuration

Both layers are configurable via the **Settings Panel** (Gear Icon):
- **OCR Provider**: Choose who sees" the image.
- **Extraction Provider**: Choose who "thinks" about the text.

By default, we recommend **Groq** for both due to its sub-second latency.

---

## Documentation

- [Full Architecture](./docs/architecture.md)
- [Implementation Plan](./docs/plan.md)

---

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **Validation**: Zod
- **OCR**: GLM-OCR (OpenAI SDK) + Gemini Vision
- **Deployment**: Vercel

---

## License

MIT

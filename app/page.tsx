"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FileUpload, type UploadedFile } from "@/components/FileUpload";
import {
  Sparkles,
  FileSpreadsheet,
  FileJson,
  FileCode,
  FileText,
  Files,
  File,
  ArrowRight,
  ShieldCheck,
  Loader2,
  Settings2,
  Zap
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { GlobalSettings } from "@/components/GlobalSettings";
import { useSettings } from "@/lib/settings-context";
import { convertPdfToImageClientSide, needsPdfConversion } from "@/lib/utils/pdf-to-image-client";

type ExportFormat = "excel" | "json" | "xml" | "markdown";

export default function Home() {
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("excel");
  const [selectedFiles, setSelectedFiles] = useState<UploadedFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Post-processing state
  const [extractedResults, setExtractedResults] = useState<any[]>([]);
  const [showColumnSelector, setShowColumnSelector] = useState(false);
  const [allDiscoveredKeys, setAllDiscoveredKeys] = useState<string[]>([]);
  const [selectedColumns, setSelectedColumns] = useState<Set<string>>(new Set());

  // Keys to ALWAYS exclude from the final report (internal/PII/junk)
  const EXCLUDED_KEYS = ['vendor.email', 'vendor.phone', 'rawText', 'notes', 'lineItemCount'];

  // Reset selected files when mode changes to avoid stale state
  const handleModeChange = (newMode: "single" | "batch") => {
    setMode(newMode);
    setSelectedFiles([]);
    setExtractedResults([]);
    setShowColumnSelector(false);
  };

  const { activeOcrProvider, activeExtractionProvider, getApiKey, providers } = useSettings();

  const blockUI = isProcessing;

  const handleExtraction = async () => {
    if (selectedFiles.length === 0) return;

    const ocrKey = getApiKey(activeOcrProvider);
    const extractKey = getApiKey(activeExtractionProvider);

    if (!ocrKey || !extractKey) {
      alert("Missing API Keys. Please configure them in Global Settings (Gear Icon).");
      return;
    }

    setIsProcessing(true);
    const results: any[] = [];
    const errors: string[] = [];

    try {
      // Process files sequentially to avoid rate limits (or parallel if robust enough)
      for (let i = 0; i < selectedFiles.length; i++) {
        const fileObj = selectedFiles[i];
        setStatusMessage(`Processing ${i + 1}/${selectedFiles.length}: ${fileObj.file.name.substring(0, 15)}...`);

        try {
          // Client-side PDF→Image conversion for Groq
          let fileToSend = fileObj.file;
          if (needsPdfConversion(activeOcrProvider, fileToSend)) {
            fileToSend = await convertPdfToImageClientSide(fileToSend);
          }

          const formData = new FormData();
          formData.append("file", fileToSend);
          formData.append("providerId", activeOcrProvider);
          const apiKeys = {
            [activeOcrProvider]: ocrKey,
            [activeExtractionProvider]: extractKey
          };
          formData.append("apiKeys", JSON.stringify(apiKeys));

          // Step 1: OCR
          const ocrRes = await fetch("/api/step/ocr", { method: "POST", body: formData });
          if (!ocrRes.ok) throw new Error(`OCR Failed for ${fileObj.file.name}`);
          const ocrData = await ocrRes.json();

          // Step 2: Extraction
          const extractRes = await fetch("/api/step/extract", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              rawText: ocrData.rawText,
              providerId: activeExtractionProvider,
              apiKeys: apiKeys
            }),
          });


          if (!extractRes.ok) {
            const errData = await extractRes.json().catch(() => ({ error: extractRes.statusText }));
            throw new Error(errData.error || `Extraction Failed: ${extractRes.statusText}`);
          }

          const extractData = await extractRes.json();

          // Add metadata for the report
          results.push({
            filename: fileObj.file.name,
            ...extractData.invoice
          });

        } catch (err) {
          console.error(err);
          errors.push(`${fileObj.file.name}: ${(err as Error).message}`);
        }
      }

      setStatusMessage("Generating Report...");

      if (results.length === 0) {
        throw new Error("No files were processed successfully.");
      }

      // ────────────────────────────────────────────
      // Utility: Recursively flatten a nested object
      // { vendor: { name: "X" } } → { "vendor.name": "X" }
      // Skips arrays (lineItems handled in Sheet 2)
      // ────────────────────────────────────────────
      const flattenObject = (obj: any, prefix = ''): Record<string, any> => {
        const flat: Record<string, any> = {};
        if (!obj || typeof obj !== 'object') return flat;
        for (const [key, value] of Object.entries(obj)) {
          const fullKey = prefix ? `${prefix}.${key}` : key;
          if (Array.isArray(value)) continue; // skip arrays (lineItems)
          if (value !== null && typeof value === 'object') {
            Object.assign(flat, flattenObject(value, fullKey));
          } else {
            flat[fullKey] = value;
          }
        }
        return flat;
      };

      // 1. Flatten all results to discover keys
      const flatResults = results.map((res: any) => flattenObject(res));
      const allKeys = new Set<string>();
      flatResults.forEach((row: Record<string, any>) => {
        Object.keys(row).forEach((k) => {
          if (!EXCLUDED_KEYS.includes(k)) {
            allKeys.add(k);
          }
        });
      });

      // 2. Initialize Selection (Select All by default)
      setAllDiscoveredKeys(Array.from(allKeys).sort());
      setSelectedColumns(allKeys);
      setExtractedResults(results); // Store original structure for Excel generation
      setShowColumnSelector(true);
      setStatusMessage("Extraction Complete! Please review columns.");

    } catch (e) {
      const errorMsg = (e as Error).message;
      if (errorMsg.includes("429") || errorMsg.toLowerCase().includes("rate limit")) {
        // Specific handling for Rate Limits
        const confirmUpdate = confirm(
          `⚠️ API Rate Limit Reached!\n\n${errorMsg}\n\nWould you like to update your API Key now?`
        );
        if (confirmUpdate) {
          setSettingsOpen(true);
        }
      } else {
        alert(`Error: ${errorMsg}`);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateReport = async () => {
    try {
      if (exportFormat === 'excel') {
        const ExcelJS = (await import('exceljs')).default;
        const workbook = new ExcelJS.Workbook();

        // Output utility
        const prettifyKey = (key: string): string =>
          key
            .replace(/\./g, ' ')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/\b\w/g, (c) => c.toUpperCase());

        // Flatten again for generation
        const flattenObject = (obj: any, prefix = ''): Record<string, any> => {
          const flat: Record<string, any> = {};
          if (!obj || typeof obj !== 'object') return flat;
          for (const [key, value] of Object.entries(obj)) {
            const fullKey = prefix ? `${prefix}.${key}` : key;
            if (Array.isArray(value)) continue;
            if (value !== null && typeof value === 'object') {
              Object.assign(flat, flattenObject(value, fullKey));
            } else {
              flat[fullKey] = value;
            }
          }
          return flat;
        };

        const flatResults = extractedResults.map((res: any) => flattenObject(res));

        // ── Pinned columns: always appear first IF selected ──
        const PINNED_KEYS = [
          'filename',
          'invoiceNumber',
          'invoiceDate',
          'dueDate',
          'vendor.name',
          'vendor.taxId',
          'customer.name',
          'summary.total',
          'summary.currency',
        ];

        // Build ordered column list based on SELECTION
        const orderedKeys: string[] = [];

        // 1. Add Pinned keys if they are selected
        for (const pk of PINNED_KEYS) {
          if (selectedColumns.has(pk)) {
            orderedKeys.push(pk);
          }
        }

        // 2. Add remaining elected keys
        const remainingKeys = Array.from(selectedColumns)
          .filter(k => !PINNED_KEYS.includes(k))
          .sort();

        orderedKeys.push(...remainingKeys);

        // ── Sheet 1: Invoice Summary ──
        const summarySheet = workbook.addWorksheet('Invoice Summary');
        summarySheet.columns = orderedKeys.map((key) => ({
          header: prettifyKey(key),
          key,
          width: Math.max(prettifyKey(key).length + 4, 14),
        }));

        // Style header
        const styleHeaderRow = (sheet: any) => {
          const headerRow = sheet.getRow(1);
          headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
          headerRow.fill = {
            type: 'pattern' as const, pattern: 'solid' as const,
            fgColor: { argb: 'FF1E293B' },
          };
          headerRow.alignment = { vertical: 'middle' as const };
        };
        styleHeaderRow(summarySheet);

        flatResults.forEach((row: Record<string, any>) => {
          const rowData: Record<string, any> = {};
          for (const key of orderedKeys) {
            rowData[key] = row[key] ?? null;
          }
          summarySheet.addRow(rowData);
        });

        // ── Sheet 2: Line Items Detail (dynamic) ──
        const PINNED_ITEM_KEYS = ['filename', 'invoiceNumber', 'lineNo', 'description', 'quantity', 'unitPrice', 'total'];
        const itemKeySet = new Set<string>();
        extractedResults.forEach((res: any) => {
          (res.lineItems || []).forEach((item: any) => {
            Object.keys(item).forEach((k) => itemKeySet.add(k));
          });
        });

        const orderedItemKeys: string[] = [];
        for (const pk of PINNED_ITEM_KEYS) {
          orderedItemKeys.push(pk);
          itemKeySet.delete(pk);
        }
        orderedItemKeys.push(...Array.from(itemKeySet).sort());

        const itemsSheet = workbook.addWorksheet('Line Items');
        itemsSheet.columns = orderedItemKeys.map((key) => ({
          header: key === 'lineNo' ? '#' : prettifyKey(key),
          key,
          width: key === 'description' ? 44 : Math.max(prettifyKey(key).length + 4, 10),
        }));
        styleHeaderRow(itemsSheet);

        extractedResults.forEach((res: any) => {
          (res.lineItems || []).forEach((item: any, idx: number) => {
            const rowData: Record<string, any> = {
              filename: res.filename,
              invoiceNumber: res.invoiceNumber,
              lineNo: idx + 1,
            };
            for (const key of orderedItemKeys) {
              // priority to item key, fallback to rowData custom keys
              if (key in item) rowData[key] = item[key];
              else if (!rowData[key]) rowData[key] = null;
            }
            itemsSheet.addRow(rowData);
          });
        });

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Invoice_Report_${Date.now()}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        const resultString = JSON.stringify(extractedResults, null, 2);
        const blob = new Blob([resultString], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Invoice_Export_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      alert(`Export Error: ${(e as Error).message}`);
    }
  };

  const toggleColumn = (key: string) => {
    const next = new Set(selectedColumns);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelectedColumns(next);
  };

  const toggleAll = () => {
    if (selectedColumns.size === allDiscoveredKeys.length) {
      setSelectedColumns(new Set());
    } else {
      setSelectedColumns(new Set(allDiscoveredKeys));
    }
  };


  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-100 via-background to-background text-foreground flex flex-col overflow-hidden">

      {/* Decorative Background Mesh */}
      <div className="absolute inset-0 z-0 opacity-40 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-100/50 blur-3xl animate-float" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-violet-100/50 blur-3xl animate-float" style={{ animationDelay: "2s" }} />
      </div>

      {/* Header */}
      <header className="relative z-50 border-b border-white/20 bg-white/50 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 h-16">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white shadow-lg shadow-black/20">
              <Zap className="h-4 w-4 fill-current" />
            </div>
            <span className="font-bold tracking-tight text-lg">Invoice AI</span>
          </div>
          <nav className="flex items-center gap-6">
            <Link
              href="/simulation"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-black hover:underline underline-offset-4"
            >
              Simulation
            </Link>
            <a
              href={process.env.NEXT_PUBLIC_GITHUB_REPO_URL || "https://github.com/invoice-ai"}
              target="_blank"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-black hover:underline underline-offset-4"
            >
              GitHub
            </a>
            <div className="h-4 w-[1px] bg-black/10" />
            <GlobalSettings open={settingsOpen} onOpenChange={setSettingsOpen} />
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 w-full max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 w-full items-center">

          {/* Left: Hero Text */}
          <div className="space-y-8 text-center lg:text-left">
            <div className="space-y-4">
              <Badge
                variant="outline"
                className="rounded-full px-4 py-1.5 border-black/10 bg-white/50 backdrop-blur text-sm font-medium text-black shadow-sm"
              >
                <Sparkles className="w-3 h-3 mr-2 text-amber-500" />
                v2.4.0 Engine Active
              </Badge>
              <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.1]">
                Data, <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-violet-600">Extracted.</span>
              </h1>
              <p className="text-muted-foreground text-lg sm:text-xl max-w-[600px] mx-auto lg:mx-0 leading-relaxed">
                Transform chaos into structure. Enterprise-grade OCR powered by a multi-model cognitive engine.
              </p>
            </div>

            <div className="flex flex-wrap gap-4 items-center justify-center lg:justify-start">
              <div className="flex items-center gap-2 text-sm text-muted-foreground bg-white/50 px-3 py-1 rounded-full border border-black/5">
                <ShieldCheck className="h-4 w-4 text-green-600" />
                <span>SOC2 Ready</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground bg-white/50 px-3 py-1 rounded-full border border-black/5">
                <Settings2 className="h-4 w-4 text-blue-600" />
                <span>{providers[activeOcrProvider]?.name || "Auto"} Engine</span>
              </div>
            </div>
          </div>

          {/* Right: Interaction Card */}
          <div className="w-full max-w-2xl mx-auto lg:mr-0 isolate">
            <div className="relative">
              {/* Glow behind card */}
              <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/20 to-violet-500/20 blur-3xl transform scale-95 rounded-[2rem]" />

              <Card className="glass border-0 relative overflow-hidden ring-1 ring-white/40 shadow-2xl shadow-black/5 rounded-[1.5rem]">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-violet-500 to-pink-500 opacity-80" />

                <CardContent className="p-0 relative z-10">
                  {/* Toggle */}
                  <div className="flex p-1.5 m-4 bg-muted/40 rounded-xl border border-black/5">
                    <button
                      onClick={() => handleModeChange("single")}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all",
                        mode === "single"
                          ? "bg-white text-black shadow-sm ring-1 ring-black/5"
                          : "text-muted-foreground hover:text-black"
                      )}
                    >
                      <File className="h-4 w-4" />
                      Single
                    </button>
                    <button
                      onClick={() => handleModeChange("batch")}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all",
                        mode === "batch"
                          ? "bg-white text-black shadow-sm ring-1 ring-black/5"
                          : "text-muted-foreground hover:text-black"
                      )}
                    >
                      <Files className="h-4 w-4" />
                      Batch
                    </button>
                  </div>

                  <div className="px-6 pb-8 space-y-8">
                    <FileUpload
                      key={mode}
                      onFilesSelected={setSelectedFiles}
                      maxFiles={mode === "single" ? 1 : parseInt(process.env.NEXT_PUBLIC_MAX_BATCH_SIZE || "50")}
                      maxSizeMB={parseInt(process.env.NEXT_PUBLIC_MAX_FILE_SIZE_MB || "20")}
                      disabled={blockUI}
                      acceptedFileTypes={activeOcrProvider === 'groq' ? ['image/png', 'image/jpeg', 'image/jpg'] : undefined}
                      helperText={activeOcrProvider === 'groq' ? "Images (PNG/JPG) only for Groq Engine" : undefined}
                    />



                    {/* Exporter Options */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-foreground/80">
                          Export Target
                        </span>
                        <span className="text-xs text-muted-foreground bg-muted/50 px-2 py-0.5 rounded">
                          Auto-Schema
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { id: "excel", label: "Excel", icon: FileSpreadsheet },
                          { id: "json", label: "JSON", icon: FileJson },
                          { id: "xml", label: "XML", icon: FileCode },
                          { id: "markdown", label: "MD", icon: FileText },
                        ].map((fmt) => {
                          const Icon = fmt.icon;
                          const isActive = exportFormat === fmt.id;
                          return (
                            <button
                              key={fmt.id}
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setExportFormat(fmt.id as ExportFormat);
                              }}
                              className={cn(
                                "flex flex-col items-center justify-center gap-2 py-3 rounded-xl border transition-all duration-200",
                                isActive
                                  ? "bg-black text-white border-black shadow-lg shadow-black/10 scale-105"
                                  : "bg-white border-border hover:border-black/20 hover:bg-slate-50",
                                // Disable unsupported formats for batch (Excel/JSON Only for now)
                                (mode === "batch" && fmt.id !== 'excel' && fmt.id !== 'json') && "opacity-50 cursor-not-allowed"
                              )}
                            >
                              <Icon className={cn("h-5 w-5", isActive ? "text-white" : "text-muted-foreground")} />
                              <span className="text-[10px] font-bold uppercase tracking-wider">
                                {fmt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <Button
                      size="lg"
                      className="w-full gap-2 text-base h-14 rounded-xl bg-gradient-to-r from-black to-slate-800 hover:to-black shadow-xl shadow-black/20 transition-all hover:scale-[1.01] active:scale-[0.99]"
                      onClick={handleExtraction}
                      disabled={isProcessing || selectedFiles.length === 0}
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" />
                          {statusMessage}
                        </>
                      ) : (
                        <>
                          Process Payload
                          <ArrowRight className="h-5 w-5" />
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
            {/* Status Footer */}
            <div className="mt-8 flex justify-center">
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground/60">
                <span>ENGINE: {providers[activeOcrProvider]?.name.toUpperCase()}</span>
                <span>•</span>
                <span>EXTRACTOR: {providers[activeExtractionProvider]?.name.toUpperCase()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Column Selector Modal */}
        <Dialog open={showColumnSelector} onOpenChange={setShowColumnSelector}>
          <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col p-8">
            <DialogHeader className="mb-2">
              <div className="flex items-center justify-between">
                <div>
                  <DialogTitle className="text-2xl font-bold">Configure Report</DialogTitle>
                  <DialogDescription className="text-base mt-1">
                    Select the data points you want to include in your export.
                  </DialogDescription>
                </div>
                <div className="mr-8">
                  <Button variant="outline" size="sm" onClick={toggleAll}>
                    {selectedColumns.size === allDiscoveredKeys.length ? "Deselect All" : "Select All"}
                  </Button>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto border rounded-xl p-6 bg-slate-50/50 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 content-start min-h-[300px]">
              {allDiscoveredKeys.map(key => (
                <label key={key} className="flex items-center gap-3 text-sm p-3 rounded-lg hover:bg-white hover:shadow-sm cursor-pointer border border-transparent hover:border-gray-200 transition-all">
                  <input
                    type="checkbox"
                    checked={selectedColumns.has(key)}
                    onChange={() => toggleColumn(key)}
                    className="w-5 h-5 rounded border-gray-300 text-black focus:ring-black accent-black"
                  />
                  <span className="truncate font-medium text-slate-700" title={key}>{key}</span>
                </label>
              ))}
            </div>

            <DialogFooter className="mt-4 gap-3 sm:gap-0">
              <Button variant="outline" size="lg" onClick={() => setShowColumnSelector(false)}>
                Cancel
              </Button>
              <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2" onClick={handleGenerateReport}>
                Download Report <FileSpreadsheet className="w-5 h-5" />
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main >
    </div >
  );
}

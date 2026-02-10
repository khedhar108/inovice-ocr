"use client";

import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { FileUpload, type UploadedFile } from "@/components/FileUpload";
import { Sparkles, Loader2, Settings2, Home, Terminal, Activity, ChevronRight } from "lucide-react";
import { PipelineProgress, type PipelineStatus } from "@/components/PipelineProgress";
import { GlobalSettings } from "@/components/GlobalSettings";
import { useSettings } from "@/lib/settings-context";
import { convertPdfToImageClientSide, needsPdfConversion } from "@/lib/utils/pdf-to-image-client";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function Simulation() {
    const [selectedFiles, setSelectedFiles] = useState<UploadedFile[]>([]);
    const [status, setStatus] = useState<PipelineStatus>("IDLE");
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [ocrResult, setOcrResult] = useState<any>(null);
    const [extractionResult, setExtractionResult] = useState<any>(null);

    // Global Configuration State
    const {
        activeOcrProvider,
        activeExtractionProvider,
        getApiKey,
        providers
    } = useSettings();

    // Reset status on provider change
    useEffect(() => {
        if (status === "ERROR") setError(null);
    }, [activeOcrProvider, activeExtractionProvider]);


    const handleProcess = async () => {
        if (selectedFiles.length === 0) {
            setError("Please select at least one file.");
            return;
        }

        const ocrKey = getApiKey(activeOcrProvider);
        const extractKey = getApiKey(activeExtractionProvider);

        if (!ocrKey || !extractKey) {
            setError("Missing API Keys. Please configure them in Settings.");
            return;
        }

        setStatus("UPLOADING");
        setProgress(10);
        setError(null);
        setOcrResult(null);
        setExtractionResult(null);

        try {
            let file = selectedFiles[0].file;

            // Client-side PDF→Image conversion for Groq
            if (needsPdfConversion(activeOcrProvider, file)) {
                setProgress(15);
                console.log("[Simulation] Converting PDF to image for Groq...");
                file = await convertPdfToImageClientSide(file);
                console.log(`[Simulation] Converted to PNG: ${file.name} (${file.size} bytes)`);
            }

            const formData = new FormData();
            formData.append("file", file);
            formData.append("providerId", activeOcrProvider);
            const apiKeys = {
                [activeOcrProvider]: ocrKey,
                [activeExtractionProvider]: extractKey
            };
            formData.append("apiKeys", JSON.stringify(apiKeys));

            // Step 1: OCR
            setStatus("OCR_PROCESSING");
            setProgress(30);

            const ocrResponse = await fetch("/api/step/ocr", { method: "POST", body: formData });
            const ocrData = await ocrResponse.json();

            if (!ocrResponse.ok) throw new Error(ocrData.error || "OCR step failed.");

            setOcrResult({
                rawText: ocrData.rawText,
                model: ocrData.model,
                latency: ocrData.ocrLatency,
            });
            setProgress(60);

            // Step 2: Extraction
            setStatus("EXTRACTING");

            const extractResponse = await fetch("/api/step/extract", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    rawText: ocrData.rawText,
                    providerId: activeExtractionProvider,
                    apiKeys: apiKeys
                }),
            });

            const extractData = await extractResponse.json();

            if (!extractResponse.ok) throw new Error(extractData.error || "Extraction step failed.");

            setExtractionResult({
                invoice: extractData.invoice,
                model: extractData.model,
                latency: extractData.extractionLatency,
            });

            setStatus("COMPLETED");
            setProgress(100);

        } catch (err) {
            const message = err instanceof Error ? err.message : "Unknown error.";
            setError(message);
            setStatus("ERROR");
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 text-foreground flex flex-col font-sans">
            {/* Nav */}
            <header className="border-b border-white/20 bg-white shadow-sm sticky top-0 z-50">
                <div className="mx-auto flex w-full max-w-screen-2xl items-center justify-between px-6 h-14">
                    <div className="flex items-center gap-2">
                        <Link href="/" className="flex items-center justify-center h-8 w-8 rounded bg-black text-white hover:opacity-80 transition-opacity">
                            <Home className="h-4 w-4" />
                        </Link>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        <h1 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">Simulation Deck</h1>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-slate-100 rounded-full text-xs font-medium text-slate-600 border border-slate-200">
                            <Activity className="h-3 w-3" />
                            <span>System Ready</span>
                        </div>
                        <div className="h-6 w-[1px] bg-slate-200 mx-2" />
                        <GlobalSettings />
                    </div>
                </div>
            </header>

            <main className="flex-1 w-full max-w-screen-2xl mx-auto p-4 lg:p-6 grid gap-6 lg:grid-cols-[400px_1fr]">

                {/* LEFT: CONTROLS */}
                <div className="space-y-6">
                    {/* Active Config */}
                    <Card className="border-0 shadow-lg shadow-blue-900/5 bg-gradient-to-br from-slate-900 to-slate-800 text-white overflow-hidden relative">
                        <div className="absolute top-0 right-0 p-3 opacity-10">
                            <Settings2 className="w-24 h-24" />
                        </div>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-slate-300 uppercase tracking-wider">Active Configuration</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-1">
                                <div className="text-xs text-slate-400">OCR Engine</div>
                                <div className="font-mono text-lg font-bold text-blue-200">{providers[activeOcrProvider]?.name}</div>
                            </div>
                            <div className="w-full h-[1px] bg-white/10" />
                            <div className="space-y-1">
                                <div className="text-xs text-slate-400">Extraction Model</div>
                                <div className="font-mono text-lg font-bold text-violet-200">{providers[activeExtractionProvider]?.name}</div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Upload & Trigger */}
                    <Card className="border border-slate-200 shadow-sm bg-white">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Terminal className="h-5 w-5 text-blue-600" />
                                Input Source
                            </CardTitle>
                            <CardDescription>Upload sample documents to trigger the pipeline.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <FileUpload
                                onFilesSelected={setSelectedFiles}
                                maxFiles={1}
                                maxSizeMB={10}
                                disabled={status !== "IDLE" && status !== "COMPLETED" && status !== "ERROR"}
                                acceptedFileTypes={activeOcrProvider === 'groq' ? ['image/png', 'image/jpeg', 'image/jpg'] : undefined}
                                helperText={activeOcrProvider === 'groq' ? "Images (PNG/JPG) only for Groq Engine" : undefined}
                            />

                            <Button
                                onClick={handleProcess}
                                disabled={
                                    status === "UPLOADING" ||
                                    status === "OCR_PROCESSING" ||
                                    status === "EXTRACTING" ||
                                    selectedFiles.length === 0
                                }
                                className="w-full h-12 text-base bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-600/20"
                            >
                                {status === "IDLE" || status === "COMPLETED" || status === "ERROR" ? (
                                    "Run Simulation"
                                ) : (
                                    <>
                                        <Loader2 className="h-5 w-5 animate-spin mr-2" />
                                        Running Pipeline...
                                    </>
                                )}
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Progress Timeline (if active) */}
                    {(status !== "IDLE" || error) && (
                        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                            <PipelineProgress
                                status={status}
                                progress={progress}
                                ocrResult={ocrResult}
                                extractionResult={extractionResult}
                                error={error || undefined}
                            />
                        </div>
                    )}
                </div>

                {/* RIGHT: OUTPUT CONSOLE */}
                <div className="space-y-6 h-full flex flex-col">
                    <Card className="flex-1 flex flex-col border border-slate-200 shadow-sm bg-white overflow-hidden h-full min-h-[500px]">
                        <CardHeader className="border-b border-slate-100 bg-slate-50/50 py-3 px-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="flex gap-1.5">
                                        <div className="w-3 h-3 rounded-full bg-red-400/20 border border-red-400/50" />
                                        <div className="w-3 h-3 rounded-full bg-amber-400/20 border border-amber-400/50" />
                                        <div className="w-3 h-3 rounded-full bg-green-400/20 border border-green-400/50" />
                                    </div>
                                    <span className="text-sm font-mono text-slate-500 ml-2">Mission Log</span>
                                </div>
                                {extractionResult && (
                                    <Badge variant="outline" className="bg-white font-mono text-green-600 border-green-200">
                                        {extractionResult.latency}ms
                                    </Badge>
                                )}
                            </div>
                        </CardHeader>

                        <div className="flex-1 bg-slate-950 p-6 overflow-auto font-mono text-xs sm:text-sm text-slate-300 leading-relaxed custom-scrollbar relative">
                            {!ocrResult && !extractionResult && !error && (
                                <div className="h-full flex flex-col items-center justify-center text-slate-700 gap-4">
                                    <Terminal className="h-16 w-16 opacity-10" />
                                    <p className="opacity-50">System Standby. Initiate Protocol.</p>
                                </div>
                            )}

                            <div className="space-y-8">
                                {error && (
                                    <div className="text-red-400 bg-red-950/30 p-4 rounded border-l-2 border-red-500 animate-in fade-in slide-in-from-left-4">
                                        <span className="font-bold block mb-2 text-red-300">CRITICAL ERROR</span>
                                        {error}
                                    </div>
                                )}

                                {ocrResult && (
                                    <div className="space-y-4 animate-in fade-in slide-in-from-left-4 duration-500">
                                        <div className="flex items-center gap-2 text-blue-400 font-bold opacity-80 border-b border-blue-900/30 pb-2">
                                            <span className="text-xs bg-blue-500/10 px-2 py-0.5 rounded">STEP 01</span>
                                            OPTICAL CHARACTER RECOGNITION
                                        </div>
                                        <div className="pl-4 space-y-2 border-l border-blue-900/30">
                                            <div className="grid grid-cols-[100px_1fr] gap-2">
                                                <span className="text-slate-500">Model:</span>
                                                <span className="text-green-300">{ocrResult.model}</span>
                                                <span className="text-slate-500">Latency:</span>
                                                <span className="text-amber-300">{ocrResult.latency}ms</span>
                                            </div>

                                            <div className="mt-4">
                                                <div className="text-slate-500 mb-2">Payload Preview:</div>
                                                <div className="bg-black/50 p-3 rounded-lg text-slate-400 whitespace-pre-wrap max-h-48 overflow-y-auto border border-white/5 text-[10px] custom-scrollbar">
                                                    {ocrResult.rawText}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {extractionResult && (
                                    <div className="space-y-4 animate-in fade-in slide-in-from-left-4 duration-500 delay-150">
                                        <div className="flex items-center gap-2 text-violet-400 font-bold opacity-80 border-b border-violet-900/30 pb-2">
                                            <span className="text-xs bg-violet-500/10 px-2 py-0.5 rounded">STEP 02</span>
                                            STRUCTURED EXTRACTION
                                        </div>
                                        <div className="pl-4 border-l border-violet-900/30">
                                            <div className="bg-slate-900/50 rounded-lg p-4 border border-white/5 overflow-hidden">
                                                <pre className="text-green-400 overflow-x-auto">
                                                    {JSON.stringify(extractionResult.invoice, null, 2)}
                                                </pre>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </Card>
                </div>
            </main>
        </div>
    );
}

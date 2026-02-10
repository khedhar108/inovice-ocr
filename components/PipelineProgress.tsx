import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Loader2, ScanEye, BrainCircuit, AlertCircle } from "lucide-react";

export type PipelineStatus = "IDLE" | "UPLOADING" | "OCR_PROCESSING" | "EXTRACTING" | "COMPLETED" | "ERROR";

interface PipelineProgressProps {
    status: PipelineStatus;
    progress: number;
    ocrResult?: {
        rawText: string;
        model: string;
        latency: number;
    };
    extractionResult?: {
        model: string;
        latency: number;
    };
    error?: string;
}

export function PipelineProgress({
    status,
    progress,
    ocrResult,
    extractionResult,
    error,
}: PipelineProgressProps) {
    const isOcrActive = status === "UPLOADING" || status === "OCR_PROCESSING";
    const isOcrDone = status === "EXTRACTING" || status === "COMPLETED" || (status === "ERROR" && !!ocrResult);

    const isExtractionActive = status === "EXTRACTING";
    const isExtractionDone = status === "COMPLETED";

    return (
        <Card className="w-full">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle>Pipeline Status</CardTitle>
                    <Badge variant={status === "COMPLETED" ? "default" : status === "ERROR" ? "destructive" : "secondary"}>
                        {status.replace("_", " ")}
                    </Badge>
                </div>
                <CardDescription>Real-time processing steps</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <Progress value={progress} className="h-2" />

                <div className="space-y-4">
                    {/* Step 1: OCR */}
                    <div className="flex items-start gap-3">
                        <div className={`mt-1 rounded-full p-1.5 ${isOcrDone ? "bg-green-100 text-green-600" : isOcrActive ? "bg-blue-100 text-blue-600 animate-pulse" : "bg-muted text-muted-foreground"}`}>
                            {isOcrDone ? <CheckCircle2 className="h-4 w-4" /> : <ScanEye className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 space-y-1">
                            <p className={`text-sm font-medium ${isOcrActive ? "text-blue-600" : ""}`}>
                                OCR Scanning
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Extracting raw text from image using {ocrResult?.model || "selected provider"}
                            </p>
                            {ocrResult && (
                                <div className="mt-2 text-xs text-muted-foreground">
                                    <span className="font-mono bg-muted px-1 py-0.5 rounded">Latency: {ocrResult.latency}ms</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <Accordion type="single" collapsible className="w-full">
                        <AccordionItem value="raw-text" disabled={!ocrResult}>
                            <AccordionTrigger className="text-xs py-2">View Raw Text</AccordionTrigger>
                            <AccordionContent>
                                <div className="max-h-40 overflow-auto rounded-md bg-muted p-2 text-xs font-mono whitespace-pre-wrap">
                                    {ocrResult?.rawText || "No text extracted yet."}
                                </div>
                            </AccordionContent>
                        </AccordionItem>
                    </Accordion>

                    {/* Step 2: Extraction */}
                    <div className="flex items-start gap-3">
                        <div className={`mt-1 rounded-full p-1.5 ${isExtractionDone ? "bg-green-100 text-green-600" : isExtractionActive ? "bg-purple-100 text-purple-600 animate-pulse" : "bg-muted text-muted-foreground"}`}>
                            {isExtractionDone ? <CheckCircle2 className="h-4 w-4" /> : <BrainCircuit className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 space-y-1">
                            <p className={`text-sm font-medium ${isExtractionActive ? "text-purple-600" : ""}`}>
                                Data Extraction
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Parsing structured JSON using {extractionResult?.model || "LLM"}
                            </p>
                            {extractionResult && (
                                <div className="mt-2 text-xs text-muted-foreground">
                                    <span className="font-mono bg-muted px-1 py-0.5 rounded">Latency: {extractionResult.latency}ms</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {error && (
                    <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                        <AlertCircle className="h-4 w-4" />
                        <span>{error}</span>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

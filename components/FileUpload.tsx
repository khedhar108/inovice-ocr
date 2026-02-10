"use client";

import { useState, useCallback } from "react";
import { Upload, FileText, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import JSZip from "jszip";

export type UploadedFile = {
  file: File;
  id: string;
};

export type FileUploadProps = {
  onFilesSelected?: (files: UploadedFile[]) => void;
  maxFiles?: number;
  maxSizeMB?: number;
  disabled?: boolean;
  acceptedFileTypes?: string[]; // Optional override
  helperText?: string;          // Optional override text
};

const DEFAULT_MAX_FILES = 20;
const DEFAULT_MAX_SIZE_MB = 10;

const ACCEPTED_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "application/zip",
  "application/x-zip-compressed",
  "application/x-zip",
];

const VALID_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
];

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
}

function validateFile(
  file: File,
  maxSizeMB: number,
  props: { acceptedFileTypes?: string[] } = {}
): { valid: boolean; error?: string } {
  // Check if it's a zip - always valid for processing (content check later)
  if (file.name.endsWith(".zip") || file.type.includes("zip")) {
    return { valid: true };
  }

  // Use custom types if provided, else default to VALID_MIME_TYPES
  const validTypes = props.acceptedFileTypes || VALID_MIME_TYPES;

  if (!validTypes.includes(file.type)) {
    return {
      valid: false,
      error: `${file.name}: Unsupported file type.`,
    };
  }

  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `${file.name}: File exceeds ${maxSizeMB}MB limit.`,
    };
  }

  return { valid: true };
}

export function FileUpload({
  onFilesSelected,
  maxFiles = DEFAULT_MAX_FILES,
  maxSizeMB = DEFAULT_MAX_SIZE_MB,
  disabled = false,
  acceptedFileTypes,
  helperText
}: FileUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFiles = useCallback(
    async (newFiles: FileList | null) => {
      if (!newFiles || newFiles.length === 0) return;

      setError(null);
      setIsProcessing(true);

      const fileArray = Array.from(newFiles);
      const processedFiles: UploadedFile[] = [];
      const errors: string[] = [];

      try {
        for (const file of fileArray) {
          if (file.name.endsWith(".zip") || file.type.includes("zip")) {
            try {
              const zip = new JSZip();
              const zipContent = await zip.loadAsync(file);

              const extractedFiles: File[] = [];

              // Parallel extraction
              const promises: Promise<void>[] = [];

              zipContent.forEach((relativePath, zipEntry) => {
                if (zipEntry.dir) return; // Skip directories

                // Allow only valid types inside zip
                const lowerName = zipEntry.name.toLowerCase();
                const isPdf = lowerName.endsWith(".pdf");
                const isImg = lowerName.match(/\.(png|jpg|jpeg)$/);

                if (!isPdf && !isImg) return;

                const promise = zipEntry.async("blob").then((blob) => {
                  // Create a File from Blob
                  const extractedFile = new File([blob], zipEntry.name.split('/').pop() || zipEntry.name, {
                    type: isPdf ? "application/pdf" : "image/png" // Approximate mime type
                  });
                  // Check structure size limit individually? Or just push
                  if (extractedFile.size <= maxSizeMB * 1024 * 1024) {
                    extractedFiles.push(extractedFile);
                  } else {
                    errors.push(`${zipEntry.name}: Exceeds size limit.`);
                  }
                });
                promises.push(promise);
              });

              await Promise.all(promises);

              extractedFiles.forEach(f => {
                processedFiles.push({
                  file: f,
                  id: `${f.name}-${Date.now()}-${Math.random()}`
                });
              });

            } catch (e) {
              errors.push(`${file.name}: Failed to unzip. Corrupt file?`);
              console.error(e);
            }
          } else {
            // Normal file - pass props to validate (so it knows about acceptedFileTypes)
            const validation = validateFile(file, maxSizeMB, { acceptedFileTypes });
            if (validation.valid) {
              processedFiles.push({
                file,
                id: `${file.name}-${Date.now()}-${Math.random()}`,
              });
            } else if (validation.error) {
              errors.push(validation.error);
            }
          }
        }

        const totalCount = files.length + processedFiles.length;
        if (totalCount > maxFiles) {
          setError(`Maximum ${maxFiles} files allowed. Added ${maxFiles - files.length} files.`);
          // Slice to fit
          const allowed = maxFiles - files.length;
          if (allowed > 0) {
            const toAdd = processedFiles.slice(0, allowed);
            const updated = [...files, ...toAdd];
            setFiles(updated);
            onFilesSelected?.(updated);
          }
        } else {
          if (processedFiles.length > 0) {
            const updated = [...files, ...processedFiles];
            setFiles(updated);
            onFilesSelected?.(updated);
          }
        }

        if (errors.length > 0) {
          setError(errors.join(" "));
        }

      } catch (err) {
        console.error("Error processing upload", err);
        setError("Error processing files. Please try again.");
      } finally {
        setIsProcessing(false);
      }
    },
    [files, maxFiles, maxSizeMB, onFilesSelected]
  );

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);

      if (disabled || isProcessing) return;

      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [disabled, isProcessing, handleFiles]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      e.preventDefault();
      if (disabled || isProcessing) return;
      if (e.target.files && e.target.files.length > 0) {
        handleFiles(e.target.files);
      }
    },
    [disabled, isProcessing, handleFiles]
  );

  const removeFile = useCallback(
    (id: string) => {
      const updated = files.filter((f) => f.id !== id);
      setFiles(updated);
      onFilesSelected?.(updated);
      setError(null);
    },
    [files, onFilesSelected]
  );

  const clearAll = useCallback(() => {
    setFiles([]);
    setError(null);
    onFilesSelected?.([]);
  }, [onFilesSelected]);

  return (
    <div className="w-full space-y-4">
      <div
        className={`relative rounded-xl border-2 border-dashed transition-colors ${dragActive
          ? "border-primary bg-primary/5"
          : "border-border bg-muted/30"
          } ${disabled || isProcessing ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          type="file"
          multiple
          accept={(acceptedFileTypes || ACCEPTED_TYPES).join(",")}
          onChange={handleChange}
          disabled={disabled || isProcessing}
          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
          id="file-upload"
        />
        <div className="flex flex-col items-center justify-center space-y-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-background">
            {isProcessing ? (
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            ) : disabled ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : (
              <Upload className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
          <div>
            <p className="text-sm font-medium">
              {isProcessing ? "Processing files..." : dragActive
                ? "Drop files here"
                : "Drag & drop invoices or ZIPs"}
            </p>
            <p className="text-xs text-muted-foreground">
              or click to browse
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            {helperText || `PDF, PNG, JPG, ZIP up to ${maxSizeMB}MB per file · Max ${maxFiles} files`}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {files.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium">
                  {files.length} file{files.length !== 1 ? "s" : ""} selected
                </p>
                <Badge variant="secondary">
                  {files.reduce((acc, f) => acc + f.file.size, 0) > 0
                    ? formatFileSize(
                      files.reduce((acc, f) => acc + f.file.size, 0)
                    )
                    : "0 Bytes"}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAll}
                disabled={disabled || isProcessing}
              >
                Clear all
              </Button>
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {files.map((uploadedFile) => (
                <div
                  key={uploadedFile.id}
                  className="flex items-center justify-between rounded-md border border-border bg-background p-2"
                >
                  <div className="flex items-center gap-2 overflow-hidden">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {uploadedFile.file.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(uploadedFile.file.size)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeFile(uploadedFile.id)}
                    disabled={disabled || isProcessing}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

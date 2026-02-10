const MAX_FILE_SIZE_MB = 10;

const SUPPORTED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type SupportedMimeType = (typeof SUPPORTED_MIME_TYPES)[number];

export type FileValidationResult =
  | { ok: true }
  | { ok: false; error: string };

export function validateFileSize(
  sizeInBytes: number,
  maxMb = MAX_FILE_SIZE_MB,
): FileValidationResult {
  const maxBytes = maxMb * 1024 * 1024;
  if (sizeInBytes > maxBytes) {
    return { ok: false, error: `File exceeds ${maxMb}MB limit.` };
  }
  return { ok: true };
}

export function isSupportedMimeType(mimeType: string): mimeType is SupportedMimeType {
  return (SUPPORTED_MIME_TYPES as readonly string[]).includes(mimeType);
}

export function bufferToBase64(buffer: Buffer): string {
  return buffer.toString("base64");
}

export function bufferToDataUri(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${bufferToBase64(buffer)}`;
}

export function getMimeTypeFromFilename(filename: string): string | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return null;
}

export function validateFile(
  file: { size: number; type: string },
  maxMb = MAX_FILE_SIZE_MB,
): FileValidationResult {
  if (!file.type || !isSupportedMimeType(file.type)) {
    return {
      ok: false,
      error: `Unsupported file type: ${file.type || "unknown"}. Accepted: ${SUPPORTED_MIME_TYPES.join(", ")}.`,
    };
  }

  return validateFileSize(file.size, maxMb);
}

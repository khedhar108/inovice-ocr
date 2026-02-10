/**
 * Server-side PDF converter — DEPRECATED.
 * 
 * All Node.js PDF-to-image libraries require native canvas bindings
 * (@napi-rs/canvas, node-canvas) which fail on Windows.
 * 
 * PDF→Image conversion now happens CLIENT-SIDE using pdfjs-dist + browser Canvas API.
 * See: lib/utils/pdf-to-image-client.ts
 * 
 * This file is kept as a stub to avoid import errors from groq-vision.ts.
 */

export async function convertPdfToImages(_pdfBuffer: Buffer, _scale: number = 2.0): Promise<Buffer[]> {
    throw new Error(
        "Server-side PDF conversion is not supported. " +
        "PDF files should be converted to images client-side before sending to Groq. " +
        "See lib/utils/pdf-to-image-client.ts"
    );
}

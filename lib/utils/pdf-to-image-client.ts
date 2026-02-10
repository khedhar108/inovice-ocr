/**
 * CLIENT-SIDE PDF to Image converter.
 * Uses pdfjs-dist + browser Canvas API — zero native dependencies.
 * Only used when Groq engine is selected and the file is a PDF.
 */

/**
 * Converts the first page of a PDF File to a PNG File using the browser Canvas API.
 * @param pdfFile The original PDF File object.
 * @param scale Render scale (default 2.0 for crisp OCR output).
 * @returns A new File object containing the PNG image of page 1.
 */
export async function convertPdfToImageClientSide(
    pdfFile: File,
    scale: number = 2.0
): Promise<File> {
    if (typeof window === "undefined") {
        throw new Error("convertPdfToImageClientSide can only be run in the browser.");
    }

    // Dynamic import to prevent SSR crashes (DOMMatrix is not defined in Node)
    const pdfjsLib = await import("pdfjs-dist");

    // Configure worker
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

    const arrayBuffer = await pdfFile.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    // Render page 1
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale });

    // Create an offscreen canvas
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Failed to get canvas 2D context.");

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    // Export canvas as PNG Blob
    const blob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => {
            if (b) resolve(b);
            else reject(new Error("Canvas toBlob failed."));
        }, "image/png");
    });

    // Create a new File from the Blob
    const pngFileName = pdfFile.name.replace(/\.pdf$/i, "_page1.png");
    return new File([blob], pngFileName, { type: "image/png" });
}

/**
 * Checks if a file needs client-side PDF→Image conversion for Groq.
 */
export function needsPdfConversion(providerId: string, file: File): boolean {
    return providerId === "groq" && file.type === "application/pdf";
}

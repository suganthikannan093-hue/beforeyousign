import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { compressImageForModel } from "./compress";
import { scrubText } from "./redaction";

GlobalWorkerOptions.workerSrc = pdfWorker;

export interface PdfPage {
  index: number;
  blob: Blob;
  mimeType: "image/jpeg";
  width: number;
  height: number;
  text: string;
  redactedText: string;
  hasSelectableText: boolean;
  previewUrl: string;
}

export interface PdfDocument {
  pageCount: number;
  fileName: string;
  pages: PdfPage[];
  allText: string;
  allRedactedText: string;
  bornDigital: boolean;
}

const MIN_TEXT_CHARS = 80;

export async function loadPdf(file: Blob, fileName: string): Promise<PdfDocument> {
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf: PDFDocumentProxy = await getDocument({ data }).promise;
  try {
    const pages: PdfPage[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      pages.push(await renderPage(pdf, i));
    }
    const allText = pages.map((p) => p.text).join("\n\n");
    const allRedactedText = pages.map((p) => p.redactedText).join("\n\n");
    const bornDigital =
      pages.filter((p) => p.hasSelectableText).length >= Math.ceil(pages.length / 2);
    return {
      pageCount: pdf.numPages,
      fileName,
      pages,
      allText,
      allRedactedText,
      bornDigital,
    };
  } finally {
    await pdf.cleanup();
  }
}

async function renderPage(pdf: PDFDocumentProxy, index: number): Promise<PdfPage> {
  const page = await pdf.getPage(index);
  const textContent = await page.getTextContent();
  const text = textContent.items
    .map((item) =>
      "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
    )
    .join("")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n[ \n]*/g, "\n")
    .trim();
  const hasSelectableText = text.length >= MIN_TEXT_CHARS;

  // Render at a modest scale, then JPEG-compress through the shared helper.
  const viewport = page.getViewport({ scale: 1.35 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not render a PDF page.");
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const raw = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode a PDF page."))),
      "image/jpeg",
      0.85,
    );
  });
  const compressed = await compressImageForModel(raw, { maxEdge: 832, quality: 0.7 });
  const previewUrl = URL.createObjectURL(compressed.blob);
  return {
    index,
    blob: compressed.blob,
    mimeType: "image/jpeg",
    width: compressed.width,
    height: compressed.height,
    text,
    redactedText: scrubText(text),
    hasSelectableText,
    previewUrl,
  };
}

export function revokePdf(doc: PdfDocument): void {
  for (const p of doc.pages) URL.revokeObjectURL(p.previewUrl);
}

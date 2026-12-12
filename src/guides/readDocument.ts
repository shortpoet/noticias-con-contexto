import { standalone } from "../editionAssets";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

export const maxPages = 12;
export const maxMegabytes = 5;
export const maxCharacters = 16_000;

export type FileIssue = "format" | "large" | "long" | "scan" | "unreadable";
type TextResult =
  { text: string; skippedPages: number[] } | { issue: FileIssue };

function checkText(text: string, skippedPages: number[]): TextResult {
  if (text.length > maxCharacters) return { issue: "long" };
  if (!text.trim() || text.includes("\u0000")) return { issue: "unreadable" };
  return { text: text.trim(), skippedPages };
}

async function readPdf(bytes: ArrayBuffer): Promise<TextResult> {
  const { GlobalWorkerOptions } =
    await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (!standalone) {
    GlobalWorkerOptions.workerSrc = workerUrl;
    return extractText(bytes);
  }
  const worker = new Worker(workerUrl, { type: "module" });
  try {
    GlobalWorkerOptions.workerPort = worker;
    const failure = new Promise<never>((_, reject) =>
      worker.addEventListener(
        "error",
        () => reject(new Error("Unable to load the PDF reader")),
        { once: true },
      ),
    );
    return await Promise.race([extractText(bytes), failure]);
  } finally {
    GlobalWorkerOptions.workerPort = null;
    worker.terminate();
  }
}

async function extractText(bytes: ArrayBuffer): Promise<TextResult> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const request = getDocument({
    data: new Uint8Array(bytes),
    useWorkerFetch: false,
    useWasm: false,
    disableFontFace: true,
    stopAtErrors: true,
  });
  try {
    const document = await request.promise;
    if (document.numPages > maxPages) return { issue: "large" };
    let text = "";
    const skippedPages: number[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      const lines = content.items
        .map((item) =>
          "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
        )
        .join("")
        .trim();
      if (!lines) skippedPages.push(number);
      else text += lines + "\n\n";
      if (text.trimEnd().length > maxCharacters) return { issue: "long" };
      page.cleanup();
    }
    if (!text) return { issue: "scan" };
    return checkText(text.trimEnd(), skippedPages);
  } finally {
    await request.destroy();
  }
}

export async function readDocument(file: File): Promise<TextResult> {
  if (file.size > maxMegabytes * 1024 * 1024) return { issue: "large" };
  try {
    const name = file.name.toLowerCase();
    if (name.endsWith(".txt")) {
      const decoder = new TextDecoder("utf-8", { fatal: true });
      return checkText(decoder.decode(await file.arrayBuffer()), []);
    }
    if (name.endsWith(".pdf")) return await readPdf(await file.arrayBuffer());
    return { issue: "format" };
  } catch {
    return { issue: "unreadable" };
  }
}

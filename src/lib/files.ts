import type { InlineDataPart } from "firebase/ai";

/** Convert a File or Blob into the inline image Part the SDK expects. */
export async function blobToInlinePart(
  blob: Blob,
  mimeType?: string,
): Promise<InlineDataPart> {
  const mime = mimeType || blob.type || "image/png";
  if (mime !== "image/png" && mime !== "image/jpeg" && mime !== "image/jpg") {
    throw new Error(
      `On-device inference only accepts JPEG or PNG (got ${mime || "unknown"}). Multi-page PDFs use the cloud path after you approve.`,
    );
  }
  const normalised = mime === "image/jpg" ? "image/jpeg" : mime;
  const data = await blobToBase64(blob);
  return {
    type: "inlineData",
    inlineData: { data, mimeType: normalised },
  };
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export async function fetchAsBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not load ${url} (${res.status}).`);
  }
  return res.blob();
}

export function objectUrlFor(blob: Blob): string {
  return URL.createObjectURL(blob);
}

export const ACCEPTED_IMAGES = "image/jpeg,image/png,image/jpg";

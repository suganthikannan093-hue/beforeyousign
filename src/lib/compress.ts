/** Downscale and JPEG-compress a page image before it is sent to a model. */

export interface CompressedImage {
  blob: Blob;
  mimeType: "image/jpeg";
  width: number;
  height: number;
  bytesIn: number;
  bytesOut: number;
}

export async function compressImageForModel(
  input: Blob,
  opts: { maxEdge?: number; quality?: number } = {},
): Promise<CompressedImage> {
  const maxEdge = opts.maxEdge ?? 832;
  const quality = opts.quality ?? 0.7;
  const bytesIn = input.size;

  const bitmap = await createImageBitmap(input);
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not open a canvas to compress the page.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
    return {
      blob,
      mimeType: "image/jpeg",
      width,
      height,
      bytesIn,
      bytesOut: blob.size,
    };
  } finally {
    bitmap.close();
  }
}

export async function thumbnailDataUrl(
  input: Blob,
  maxEdge = 280,
): Promise<string | null> {
  try {
    const { blob } = await compressImageForModel(input, {
      maxEdge,
      quality: 0.6,
    });
    return await blobToDataUrl(blob);
  } catch {
    return null;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.readAsDataURL(blob);
  });
}

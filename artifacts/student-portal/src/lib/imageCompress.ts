export interface CompressedImage {
  blob: Blob;
  contentType: string;
}

/**
 * Downscale + re-encode an image on the client before upload so showcase
 * thumbnails (displayed small) don't ship multi-megabyte originals to the CDN.
 * Animated GIFs are passed through untouched (canvas would flatten them).
 * Falls back to the original file if anything goes wrong.
 */
export async function compressImage(
  file: File,
  maxDimension = 1280,
  quality = 0.82,
): Promise<CompressedImage> {
  if (file.type === "image/gif") {
    return { blob: file, contentType: file.type };
  }

  try {
    const bitmap = await loadBitmap(file);
    const { width, height } = bitmap;
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { blob: file, contentType: file.type };
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    if ("close" in bitmap && typeof bitmap.close === "function") bitmap.close();

    const hasAlpha = file.type === "image/png" || file.type === "image/webp";
    const outType = hasAlpha ? "image/webp" : "image/jpeg";
    const blob = await canvasToBlob(canvas, outType, quality);
    if (!blob) return { blob: file, contentType: file.type };

    // Keep the smaller of the two so we never make a file bigger.
    if (blob.size >= file.size) return { blob: file, contentType: file.type };
    return { blob, contentType: outType };
  } catch {
    return { blob: file, contentType: file.type };
  }
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // fall through to HTMLImageElement
    }
  }
  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("圖片載入失敗"));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), type, quality);
  });
}

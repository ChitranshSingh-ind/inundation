const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;
const SKIP_COMPRESSION_BYTES = 350 * 1024; // Leave already-small images untouched

/**
 * Downscales large mobile photos client-side via <canvas> so uploads stay well under
 * reverse-proxy body limits (e.g., 1 MB Nginx default) while remaining sharp for Mistral Vision.
 * Falls back cleanly to the original File if canvas encoding fails.
 */
export async function compressImageForUpload(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  if (!file.type.startsWith("image/")) return file;
  if (file.size <= SKIP_COMPRESSION_BYTES) return file;

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("IMAGE_LOAD_FAILED"));
      el.src = objectUrl!;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return file;

    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
    );
    if (!blob || blob.size === 0 || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "scan";
    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Produces a clear error message even when a reverse proxy returns an HTML error page
 * (e.g., Nginx 413 Payload Too Large or 502/504 Gateway Timeout) instead of JSON.
 */
export async function readApiError(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => null)) as { error?: unknown } | null;
  if (data && typeof data.error === "string" && data.error.trim()) {
    return data.error;
  }
  if (res.status === 413) {
    return "Photo upload is too large for the server (HTTP 413). Try a smaller or single photo.";
  }
  if (res.status === 504 || res.status === 502) {
    return `Server timed out or was restarting (HTTP ${res.status}). Please retry in a moment.`;
  }
  return `${fallback} (HTTP ${res.status}).`;
}

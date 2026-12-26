import { NextResponse } from "next/server";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB per file
export const MAX_TOTAL_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB combined per request
export const MAX_IMAGES_PER_REQUEST = 5;

export interface ValidatedImage {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  base64: string;
  fileName: string;
  byteLength: number;
}

export function matchesMagicBytes(buf: Buffer, mime: string): boolean {
  if (mime === "image/jpeg") {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mime === "image/webp") {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

/**
 * Validates uploaded image files for type (JPEG/PNG/WebP), magic bytes,
 * 8 MB per-file cap, and 20 MB combined request cap.
 */
export async function validateUploadedImages(
  files: File[]
): Promise<
  | { images: ValidatedImage[]; errorResponse?: never }
  | { images?: never; errorResponse: NextResponse }
> {
  if (files.length === 0) {
    return {
      errorResponse: NextResponse.json(
        { error: "Please upload at least one image (JPEG, PNG, or WebP)." },
        { status: 400 }
      ),
    };
  }

  if (files.length > MAX_IMAGES_PER_REQUEST) {
    return {
      errorResponse: NextResponse.json(
        { error: `Maximum ${MAX_IMAGES_PER_REQUEST} images allowed per request.` },
        { status: 400 }
      ),
    };
  }

  const images: ValidatedImage[] = [];
  let totalBytes = 0;

  for (const file of files) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      return {
        errorResponse: NextResponse.json(
          {
            error: `Unsupported file type "${file.type || "unknown"}". Only JPEG, PNG, and WebP images are allowed.`,
          },
          { status: 400 }
        ),
      };
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return {
        errorResponse: NextResponse.json(
          { error: `File "${file.name}" exceeds the 8 MB size limit.` },
          { status: 413 }
        ),
      };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.byteLength > MAX_IMAGE_BYTES) {
      return {
        errorResponse: NextResponse.json(
          { error: `File "${file.name}" exceeds the 8 MB size limit.` },
          { status: 413 }
        ),
      };
    }

    totalBytes += buffer.byteLength;
    if (totalBytes > MAX_TOTAL_IMAGE_BYTES) {
      return {
        errorResponse: NextResponse.json(
          { error: "Combined upload size exceeds the 20 MB per-request limit." },
          { status: 413 }
        ),
      };
    }

    if (!matchesMagicBytes(buffer, file.type)) {
      return {
        errorResponse: NextResponse.json(
          { error: `File "${file.name}" does not match a valid ${file.type} header.` },
          { status: 400 }
        ),
      };
    }

    images.push({
      mimeType: file.type as ValidatedImage["mimeType"],
      base64: buffer.toString("base64"),
      fileName: file.name,
      byteLength: buffer.byteLength,
    });
  }

  return { images };
}

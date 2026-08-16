import { UPLOAD_LIMITS } from "@/config/product";

export type UploadKind = "image" | "pdf";
export type UploadErrorCode = "unsupported" | "empty" | "tooLarge";

export interface UploadValidation {
  ok: boolean;
  kind?: UploadKind;
  error?: string;
  code?: UploadErrorCode;
}

/** Strips paths and unsafe characters; never allows an executable extension. */
export function sanitizeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "artwork";
  return base
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/\s+/g, "-")
    .replace(/_{2,}/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateUpload(file: {
  name: string;
  type: string;
  size: number;
}): UploadValidation {
  const clean = sanitizeFilename(file.name).toLowerCase();
  const ext = clean.slice(clean.lastIndexOf("."));
  const extOk = (UPLOAD_LIMITS.acceptedExtensions as readonly string[]).includes(ext);
  const mimeOk = (UPLOAD_LIMITS.acceptedMime as readonly string[]).includes(file.type);

  if (!extOk || !mimeOk) {
    return {
      ok: false,
      code: "unsupported",
      error: "Unsupported file. Please upload a JPG, PNG or PDF.",
    };
  }
  if (file.size === 0) return { ok: false, code: "empty", error: "That file appears to be empty." };
  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return {
      ok: false,
      code: "tooLarge",
      error: `File is too large (max ${formatBytes(UPLOAD_LIMITS.maxBytes)}).`,
    };
  }
  return { ok: true, kind: file.type === "application/pdf" ? "pdf" : "image" };
}

import { LOGO_SURCHARGE_EUR, LOGO_UPLOAD_SIZES, UPLOAD_LIMITS } from "@/config/product";
import type { SizeId } from "@/config/sizes";

export type UploadKind = "image" | "pdf" | "svg";
export type UploadErrorCode =
  | "unsupported"
  | "empty"
  | "tooLarge"
  | "tooSmallResolution";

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

export function isLogoUploadSize(size: SizeId): boolean {
  return (LOGO_UPLOAD_SIZES as readonly SizeId[]).includes(size);
}

/** Logo upload is available when the stack includes Large and/or Mega. */
export function stackAllowsLogoUpload(sizes: SizeId[] | null | undefined): boolean {
  return (sizes ?? []).some(isLogoUploadSize);
}

/**
 * Catalogue logo surcharge for the current stack.
 * Large (+€15) wins over Mega (free) when both are present.
 */
export function logoSurchargeEur(sizes: SizeId[] | null | undefined): number | null {
  const list = sizes ?? [];
  if (!stackAllowsLogoUpload(list)) return null;
  if (list.some((size) => size === "s35")) return LOGO_SURCHARGE_EUR.s35 ?? 15;
  if (list.some((size) => size === "s120")) return LOGO_SURCHARGE_EUR.s120 ?? 0;
  return null;
}

function extensionOf(filename: string): string {
  const clean = sanitizeFilename(filename).toLowerCase();
  return clean.slice(clean.lastIndexOf("."));
}

function kindFromFile(name: string, type: string): UploadKind | null {
  const ext = extensionOf(name);
  if (ext === ".pdf" || type === "application/pdf") return "pdf";
  if (ext === ".svg" || type === "image/svg+xml") return "svg";
  if (
    [".jpg", ".jpeg", ".png"].includes(ext) ||
    type === "image/jpeg" ||
    type === "image/png"
  ) {
    return "image";
  }
  return null;
}

export function validateUpload(file: {
  name: string;
  type: string;
  size: number;
}): UploadValidation {
  const kind = kindFromFile(file.name, file.type);
  const ext = extensionOf(file.name);
  const extOk = (UPLOAD_LIMITS.acceptedExtensions as readonly string[]).includes(ext);
  const mimeOk =
    !file.type || (UPLOAD_LIMITS.acceptedMime as readonly string[]).includes(file.type);

  if (!kind || !extOk || (!mimeOk && file.type !== "")) {
    // Allow empty MIME when the extension is trusted (some OS SVG pickers omit type).
    if (!kind || !extOk) {
      return {
        ok: false,
        code: "unsupported",
        error: "Unsupported file. Please upload a PNG, JPG, SVG or PDF.",
      };
    }
  }
  if (file.size === 0) return { ok: false, code: "empty", error: "That file appears to be empty." };
  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return {
      ok: false,
      code: "tooLarge",
      error: `File is too large (max ${formatBytes(UPLOAD_LIMITS.maxBytes)}).`,
    };
  }
  return { ok: true, kind: kind ?? kindFromFile(file.name, file.type) ?? "image" };
}

/** Raster PNG/JPG must be at least `minLongestSidePx` on the longest side. */
export function validateImageResolution(
  width: number,
  height: number,
): UploadValidation {
  const longest = Math.max(width, height);
  if (longest < UPLOAD_LIMITS.minLongestSidePx) {
    return {
      ok: false,
      code: "tooSmallResolution",
      error: `Image resolution is too low (minimum ${UPLOAD_LIMITS.minLongestSidePx} px on the longest side).`,
    };
  }
  return { ok: true, kind: "image" };
}

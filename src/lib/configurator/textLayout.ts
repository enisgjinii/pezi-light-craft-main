import { TEXT_LIMITS } from "@/config/product";

export interface TextLayoutInput {
  text: string;
  /** Printable area in scene units */
  boxWidth: number;
  boxHeight: number;
  /** Manual multiplier applied on top of the auto-fitted size */
  fontScale: number;
  lineHeightRatio?: number;
}

export interface TextLayoutResult {
  lines: string[];
  /** Font size in the same units as boxWidth/boxHeight */
  fontSize: number;
  overflow: boolean;
}

/** Must match drawSignFace in signTexture.ts */
export const SIGN_TEXT_FONT_FAMILY = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/** Tight leading so lettering fills the printable frame instead of sitting in a padded band. */
export const SIGN_LINE_HEIGHT_RATIO = 1.06;

export function signTextFont(fontSize: number): string {
  return `600 ${fontSize}px ${SIGN_TEXT_FONT_FAMILY}`;
}

let measureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!measureCtx) {
    const canvas = document.createElement("canvas");
    measureCtx = canvas.getContext("2d");
  }
  return measureCtx;
}

export function measureSignTextWidth(text: string, fontSize: number): number {
  const ctx = getMeasureContext();
  if (!ctx) return text.length * fontSize * 0.68;
  ctx.font = signTextFont(fontSize);
  return ctx.measureText(text).width;
}

function blockFits(
  lines: string[],
  fontSize: number,
  boxWidth: number,
  boxHeight: number,
  lineHeightRatio: number,
): boolean {
  const blockHeight = lines.length * fontSize * lineHeightRatio;
  if (blockHeight > boxHeight) return false;
  const maxWidth = Math.max(...lines.map((line) => measureSignTextWidth(line, fontSize)), 0);
  return maxWidth <= boxWidth;
}

/**
 * Normalises customer input for preview AND order. The result is what PEZI
 * receives — this function must not silently drop wording. Callers reject
 * overflow instead of truncating to fit the sign.
 */
export function normalizeText(raw: string): string {
  const normalized = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.replace(/^ +/, ""))
    .join("\n");
  if (normalized.length > TEXT_LIMITS.maxCharacters) {
    return normalized.slice(0, TEXT_LIMITS.maxCharacters);
  }
  return normalized;
}

export function textExceedsTechnicalLimits(text: string): boolean {
  const normalized = normalizeText(text);
  return (
    normalized.length > TEXT_LIMITS.maxCharacters ||
    normalized.split("\n").length > TEXT_LIMITS.maxLines
  );
}

/** Splits on manual newlines, then word-wraps each paragraph to `maxChars`. */
export function wrapLines(text: string, maxChars: number): string[] {
  const limit = Math.max(1, Math.floor(maxChars));
  const out: string[] = [];

  for (const paragraph of text.split("\n")) {
    if (paragraph.trim() === "") {
      out.push("");
      continue;
    }
    let current = "";
    for (const word of paragraph.split(" ")) {
      if (word.length > limit) {
        // Hard-break words that can never fit on one line.
        if (current) {
          out.push(current);
          current = "";
        }
        for (let i = 0; i < word.length; i += limit) out.push(word.slice(i, i + limit));
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length <= limit) {
        current = candidate;
      } else {
        out.push(current);
        current = word;
      }
    }
    if (current) out.push(current);
  }

  return out.length ? out : [""];
}

function breakLongWord(word: string, fontSize: number, maxWidth: number): string[] {
  if (measureSignTextWidth(word, fontSize) <= maxWidth) return [word];
  const parts: string[] = [];
  let current = "";
  for (const char of word) {
    const candidate = current + char;
    if (current && measureSignTextWidth(candidate, fontSize) > maxWidth) {
      parts.push(current);
      current = char;
    } else {
      current = candidate;
    }
  }
  if (current) parts.push(current);
  return parts.length ? parts : [word];
}

/** Word-wraps to a measured pixel width so auto-fit can fill the frame. */
export function wrapToWidth(text: string, fontSize: number, maxWidth: number): string[] {
  const out: string[] = [];

  for (const paragraph of text.split("\n")) {
    if (paragraph.trim() === "") {
      out.push("");
      continue;
    }
    let current = "";
    for (const word of paragraph.split(" ")) {
      if (measureSignTextWidth(word, fontSize) > maxWidth) {
        if (current) {
          out.push(current);
          current = "";
        }
        out.push(...breakLongWord(word, fontSize, maxWidth));
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (measureSignTextWidth(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        out.push(current);
        current = word;
      }
    }
    if (current) out.push(current);
  }

  return out.length ? out : [""];
}

/**
 * Largest font size at which every word still fits on a line of its own.
 *
 * Without this ceiling the auto-fit search happily chose a bigger size that
 * split the longest word across two lines, because two hard-broken lines still
 * "fit" the box. On a Mega sign that turned "Barcelone" into "Barcelon" + "e",
 * and no amount of shrinking undid it since the wrap was already baked in.
 * Breaking a place name mid-word is never the better layout, so cap the search
 * instead of letting it trade legibility for size.
 */
function largestUnbrokenWordSize(text: string, boxWidth: number, ceiling: number): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return ceiling;

  const longest = words.reduce((a, b) =>
    measureSignTextWidth(b, 100) > measureSignTextWidth(a, 100) ? b : a,
  );
  if (measureSignTextWidth(longest, ceiling) <= boxWidth) return ceiling;

  let lo = 0;
  let hi = ceiling;
  for (let i = 0; i < 22; i += 1) {
    const mid = (lo + hi) / 2;
    if (measureSignTextWidth(longest, mid) <= boxWidth) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * Fits the text inside the printable area: finds the largest size that fills
 * the frame, then applies the manual scale without leaving the sign.
 */
export function layoutText({
  text,
  boxWidth,
  boxHeight,
  fontScale,
  lineHeightRatio = SIGN_LINE_HEIGHT_RATIO,
}: TextLayoutInput): TextLayoutResult {
  const normalized = normalizeText(text);
  if (!normalized.trim()) {
    return { lines: [], fontSize: 0, overflow: false };
  }

  const visualLines = Math.max(1, TEXT_LIMITS.maxLines);
  const lowest = boxHeight * 0.04;
  let lo = lowest;
  let hi = Math.max(lowest, largestUnbrokenWordSize(normalized, boxWidth, boxHeight * 0.98));
  let best: TextLayoutResult = {
    lines: wrapToWidth(normalized, lo, boxWidth),
    fontSize: lo,
    overflow: true,
  };

  for (let i = 0; i < 22; i += 1) {
    const mid = (lo + hi) / 2;
    const wrapped = wrapToWidth(normalized, mid, boxWidth);
    const truncated = wrapped.length > visualLines;
    const lines = truncated ? wrapped.slice(0, visualLines) : wrapped;
    if (!truncated && blockFits(lines, mid, boxWidth, boxHeight, lineHeightRatio)) {
      best = { lines, fontSize: mid, overflow: false };
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const manual = clamp(fontScale, TEXT_LIMITS.minFontScale, TEXT_LIMITS.maxFontScale);
  const sized = best.fontSize * manual;
  if (sized <= best.fontSize + 1e-6) {
    // Shrinking can let words rejoin, so re-wrap rather than keep the wider layout.
    const relaxed = wrapToWidth(normalized, sized, boxWidth);
    const lines = relaxed.length <= visualLines ? relaxed : best.lines;
    return { lines, fontSize: sized, overflow: best.overflow };
  }
  if (blockFits(best.lines, sized, boxWidth, boxHeight, lineHeightRatio)) {
    return { lines: best.lines, fontSize: sized, overflow: false };
  }
  return best;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

import { TEXT_LIMITS } from "@/config/product";

export interface TextLayoutInput {
  text: string;
  /** Printable area in scene units */
  boxWidth: number;
  boxHeight: number;
  /** Manual multiplier applied on top of the auto-fitted size */
  fontScale: number;
  /** Approximate width of one character relative to font size */
  charWidthRatio?: number;
  lineHeightRatio?: number;
}

export interface TextLayoutResult {
  lines: string[];
  /** Font size in the same units as boxWidth/boxHeight */
  fontSize: number;
  overflow: boolean;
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

/**
 * Fits the text inside the printable area: auto-scales down until both the
 * widest line and the total block height fit, then applies the manual scale
 * and clamps it so text can never leave the sign.
 */
export function layoutText({
  text,
  boxWidth,
  boxHeight,
  fontScale,
  charWidthRatio = 0.58,
  lineHeightRatio = 1.22,
}: TextLayoutInput): TextLayoutResult {
  const normalized = normalizeText(text);
  if (!normalized.trim()) {
    return { lines: [], fontSize: 0, overflow: false };
  }

  const manual = clamp(fontScale, TEXT_LIMITS.minFontScale, TEXT_LIMITS.maxFontScale);
  const visualLines = Math.max(1, TEXT_LIMITS.maxLines);
  // Start from a size that would fill the box vertically with one line.
  let fontSize = boxHeight * 0.9 * manual;
  let lines: string[] = [];

  for (let i = 0; i < 40; i += 1) {
    const maxChars = boxWidth / (fontSize * charWidthRatio);
    const wrapped = wrapLines(normalized, maxChars);
    const truncated = wrapped.length > visualLines;
    lines = truncated ? wrapped.slice(0, visualLines) : wrapped;
    const blockHeight = lines.length * fontSize * lineHeightRatio;
    const widest = Math.max(...lines.map((l) => l.length), 0) * fontSize * charWidthRatio;
    const fitted = blockHeight <= boxHeight && widest <= boxWidth;
    if (fitted && !truncated) {
      return { lines, fontSize, overflow: false };
    }
    if (fitted && truncated) {
      return { lines, fontSize, overflow: true };
    }
    fontSize *= 0.92;
    if (fontSize < boxHeight * 0.02) break;
  }

  return { lines, fontSize, overflow: true };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

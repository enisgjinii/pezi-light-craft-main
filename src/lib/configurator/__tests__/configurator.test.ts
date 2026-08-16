import { describe, expect, it } from "vitest";
import { normalizeText, wrapLines, layoutText } from "../textLayout";
import { validateUpload, sanitizeFilename } from "../upload";
import { buildCartPayload, buildConfigurationId, type CartInput } from "../cartPayload";
import { SIZES, SIZE_ORDER, getSignDimensions } from "@/config/sizes";
import { COUNTRY_THEMES, COUNTRY_ORDER } from "@/config/countryThemes";

const base: CartInput = {
  country: "germany",
  size: "s35",
  powerType: "plug",
  customText: "PEZI",
  textSettings: { fontScale: 1 },
  uploadedArtwork: null,
};

describe("text normalization", () => {
  it("preserves manual line breaks", () => {
    expect(normalizeText("Hello\nWorld")).toBe("Hello\nWorld");
  });
  it("normalizes CRLF and caps lines", () => {
    expect(normalizeText("a\r\nb")).toBe("a\nb");
    expect(normalizeText("a\nb\nc\nd\ne\nf\ng").split("\n")).toHaveLength(6);
  });
  it("enforces the character limit", () => {
    expect(normalizeText("x".repeat(400)).length).toBe(120);
  });
});

describe("word wrapping", () => {
  it("wraps a five word sentence", () => {
    expect(wrapLines("one two three four five", 10).length).toBeGreaterThan(1);
  });
  it("respects manual newlines over wrapping", () => {
    expect(wrapLines("one\ntwo", 50)).toEqual(["one", "two"]);
  });
  it("hard-breaks unfittable words", () => {
    expect(wrapLines("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
  });
});

describe("layout fitting", () => {
  it("keeps text inside the printable bounds", () => {
    const dims = getSignDimensions(SIZES.s35);
    const r = layoutText({
      text: "one two three four five",
      boxWidth: dims.width,
      boxHeight: dims.height,
      fontScale: 1.6,
    });
    expect(r.lines.length * r.fontSize * 1.22).toBeLessThanOrEqual(dims.height + 1e-6);
  });
  it("handles empty text", () => {
    expect(layoutText({ text: "  ", boxWidth: 1, boxHeight: 1, fontScale: 1 }).lines).toEqual([]);
  });
});

describe("upload validation", () => {
  it("accepts jpg, png and pdf", () => {
    expect(validateUpload({ name: "a.jpg", type: "image/jpeg", size: 100 }).ok).toBe(true);
    expect(validateUpload({ name: "a.png", type: "image/png", size: 100 }).ok).toBe(true);
    expect(validateUpload({ name: "a.pdf", type: "application/pdf", size: 100 }).kind).toBe("pdf");
  });
  it("rejects executables and oversized files", () => {
    expect(validateUpload({ name: "x.exe", type: "application/x-msdownload", size: 10 }).ok).toBe(
      false,
    );
    expect(validateUpload({ name: "a.jpg", type: "image/jpeg", size: 99 * 1024 * 1024 }).ok).toBe(
      false,
    );
  });
  it("sanitizes traversal filenames", () => {
    expect(sanitizeFilename("../../etc/pa sswd.jpg")).toBe("pa-sswd.jpg");
  });
});

describe("cart payload", () => {
  it("produces human readable rows", () => {
    const rows = buildCartPayload(base).display.map((r) => r.label);
    expect(rows).toEqual(["Design", "Size", "Power", "Custom text"]);
  });
  it("gives different personalisations different ids", () => {
    expect(buildConfigurationId(base)).not.toBe(
      buildConfigurationId({ ...base, customText: "OTHER" }),
    );
    expect(buildConfigurationId(base)).toBe(buildConfigurationId({ ...base }));
  });
});

describe("catalogue mapping", () => {
  it("maps every size to a distinct source model", () => {
    const keys = SIZE_ORDER.map((id) => SIZES[id].modelKey);
    expect(new Set(keys).size).toBe(3);
  });
  it("defines a full theme per country", () => {
    for (const id of COUNTRY_ORDER) {
      const t = COUNTRY_THEMES[id];
      expect([t.face, t.frame, t.lettering, t.accent, t.emissive].every((c) => /^#/.test(c))).toBe(
        true,
      );
    }
  });
});

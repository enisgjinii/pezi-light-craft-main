import { describe, expect, it } from "vitest";
import { normalizeText, wrapLines, layoutText, SIGN_LINE_HEIGHT_RATIO } from "../textLayout";
import { validateUpload, sanitizeFilename } from "../upload";
import { buildCartPayload, buildConfigurationId, type CartInput } from "../cartPayload";
import { configurationSchema } from "../schema";
import { SIZES, SIZE_ORDER, formatFaceSizeCm, getSignDimensions } from "@/config/sizes";
import { COUNTRY_THEMES, COUNTRY_ORDER } from "@/config/countryThemes";
import { TEXT_LIMITS } from "@/config/product";
import { purchasableCatalogId, resolveCatalogTarget } from "@/config/catalog";
import { parseArtworkReference } from "../artworkRef";
import { evaluateCheckout } from "../checkout";
import { isTrustedNavigateUrl, trustedParentOrigin } from "../embed";
import { getSignFaceLayout, panelTextFitsPreview, printableTextBox } from "../signFace";
import { dimBorderForEmissiveMask } from "../signTexture";
import { sanitizeLog } from "../log";
import { FLAG_SRC, countryFlag } from "../flags";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const base: CartInput = {
  country: "germany",
  size: "s35",
  powerType: "plug",
  customText: "PEZI",
  textSettings: { fontScale: 1 },
  artworkByPanel: {},
  panels: [
    {
      id: "panel-1",
      country: "germany",
      size: "s25",
      customText: "PEZI",
      fontScale: 1,
      expanded: true,
    },
  ],
};

describe("text normalization", () => {
  it("preserves manual line breaks", () => {
    expect(normalizeText("Hello\nWorld")).toBe("Hello\nWorld");
  });
  it("normalizes CRLF and does not drop extra lines", () => {
    expect(normalizeText("a\r\nb")).toBe("a\nb");
    expect(normalizeText("a\nb\nc\nd\ne\nf\ng").split("\n")).toHaveLength(7);
  });
  it("enforces only the technical character cap", () => {
    expect(normalizeText("x".repeat(4000)).length).toBe(TEXT_LIMITS.maxCharacters);
    expect(TEXT_LIMITS.maxCharacters).toBeGreaterThanOrEqual(400);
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
    expect(r.lines.length * r.fontSize * SIGN_LINE_HEIGHT_RATIO).toBeLessThanOrEqual(
      dims.height + 1e-6,
    );
  });
  it("handles empty text", () => {
    expect(layoutText({ text: "  ", boxWidth: 1, boxHeight: 1, fontScale: 1 }).lines).toEqual([]);
  });
  it("never splits a single place name across lines, at any size", () => {
    const mega = printableTextBox("s120", "france", false);
    for (const fontScale of [TEXT_LIMITS.minFontScale, 1, TEXT_LIMITS.maxFontScale]) {
      const result = layoutText({
        text: "Barcelone",
        boxWidth: mega.boxWidth,
        boxHeight: mega.boxHeight,
        fontScale,
      });
      expect(result.lines).toEqual(["Barcelone"]);
      expect(result.overflow).toBe(false);
    }
  });
  it("still wraps between words when a phrase cannot fit on one line", () => {
    const medium = printableTextBox("s25", "france", false);
    const result = layoutText({
      text: "Sainte Maxime Village",
      boxWidth: medium.boxWidth,
      boxHeight: medium.boxHeight,
      fontScale: 1,
    });
    expect(result.lines.join(" ")).toBe("Sainte Maxime Village");
  });
  it("uses the 3D printable box, not the full housing, for checkout fit", () => {
    const canvasWidth = 1024;
    const canvasHeight = Math.round(canvasWidth / SIZES.s25.aspect);
    const franceLayout = getSignFaceLayout(canvasWidth, canvasHeight, COUNTRY_THEMES.france);
    const france = printableTextBox("s25", "france", false);
    expect(france.boxWidth).toBe(franceLayout.printable.w);
    expect(france.boxHeight).toBe(franceLayout.printable.h);
    expect(france.boxWidth * france.boxHeight).toBeLessThan(canvasWidth * canvasHeight);

    // Artwork drops the country frame, so the face opens up to a wider
    // printable area — and lettering then takes the lower 30% of that.
    const germanyS35 = printableTextBox("s35", "germany", false);
    const artworkBox = printableTextBox("s35", "germany", true);
    const artworkHeight = Math.round(canvasWidth / SIZES.s35.aspect);
    const artworkLayout = getSignFaceLayout(
      canvasWidth,
      artworkHeight,
      COUNTRY_THEMES.germany,
      true,
    );
    expect(artworkLayout.border).toBeNull();
    expect(artworkBox.boxWidth).toBe(artworkLayout.printable.w);
    expect(artworkBox.boxHeight).toBeCloseTo(artworkLayout.printable.h * 0.3, 5);
    expect(artworkBox.boxWidth).toBeGreaterThan(germanyS35.boxWidth);

    const scene = getSignDimensions(SIZES.s25);
    expect(france.boxWidth / france.boxHeight).not.toBeCloseTo(
      scene.width / (scene.height * 0.8),
      1,
    );
    expect(
      panelTextFitsPreview(
        { customText: "PEZI", fontScale: 1, size: "s25", country: "france" },
        false,
      ),
    ).toBe(true);
    expect(
      panelTextFitsPreview(
        { customText: "SAINTE-MAXIME", fontScale: 1, size: "s35", country: "france" },
        false,
      ),
    ).toBe(true);
    expect(TEXT_LIMITS.maxFaceCharacters).toBe(40);
    expect(
      panelTextFitsPreview(
        {
          customText: "Joyeux Anniversaire à toute la famille",
          fontScale: 1,
          size: "s35",
          country: "france",
        },
        false,
      ),
    ).toBe(true);
  });
});

describe("commercial sizes", () => {
  it("exposes Medium 25×8×6 cm and Large 30×10×10 cm", () => {
    expect(SIZES.s25.faceCm).toEqual({ width: 25, height: 8, depth: 6 });
    expect(SIZES.s35.faceCm).toEqual({ width: 30, height: 10, depth: 10 });
    expect(formatFaceSizeCm(SIZES.s25, "en-US")).toBe("25 × 8 × 6 cm");
    expect(formatFaceSizeCm(SIZES.s35, "en-US")).toBe("30 × 10 × 10 cm");
    const medium = getSignDimensions(SIZES.s25);
    const large = getSignDimensions(SIZES.s35);
    expect(medium.width / medium.height).toBeCloseTo(25 / 8);
    expect(large.width / large.height).toBeCloseTo(30 / 10);
    expect(medium.depth / medium.width).toBeCloseTo(6 / 25);
    expect(large.depth / large.width).toBeCloseTo(10 / 30);
  });

  it("keeps the Medium model bounds in step with the corrected housing", () => {
    // Runtime convention is X = face height, Y = face width, Z = depth (mm).
    expect(SIZES.s25.sourceBoundsMm).toEqual({ width: 80, height: 250, depth: 60 });
    expect(SIZES.s25.aspect).toBeCloseTo(25 / 8);
  });
});

describe("upload validation", () => {
  it("accepts jpg, png, svg and pdf", () => {
    expect(validateUpload({ name: "a.jpg", type: "image/jpeg", size: 100 }).ok).toBe(true);
    expect(validateUpload({ name: "a.png", type: "image/png", size: 100 }).ok).toBe(true);
    expect(validateUpload({ name: "a.svg", type: "image/svg+xml", size: 100 }).kind).toBe("svg");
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
  it("serializes every panel plus global power", () => {
    const payload = buildCartPayload({
      ...base,
      panels: [
        {
          id: "a",
          country: "germany",
          size: "s25",
          customText: "ONE",
          fontScale: 1,
          expanded: true,
        },
        {
          id: "b",
          country: "netherlands",
          size: "s35",
          customText: "TWO",
          fontScale: 1.3,
          expanded: false,
        },
      ],
    });
    expect(payload.panels).toHaveLength(2);
    expect(payload.panels[1]?.customText).toBe("TWO");
    expect(payload.powerType).toBe("plug");
    expect(payload.display).toEqual([{ key: "power", value: "À brancher" }]);
  });
  it("carries one artwork per lamp and hashes their placement", () => {
    const panels = [
      {
        id: "a",
        country: "france" as const,
        size: "s35" as const,
        customText: "ONE",
        fontScale: 1,
        expanded: true,
      },
      {
        id: "b",
        country: "france" as const,
        size: "s35" as const,
        customText: "TWO",
        fontScale: 1,
        expanded: false,
      },
    ];
    const artwork = (filename: string, reference: string) => ({
      filename,
      mimeType: "image/png",
      size: 10,
      kind: "image" as const,
      previewUrl: null,
      reference,
      status: "ready" as const,
      scale: 1,
    });

    const payload = buildCartPayload({
      ...base,
      panels,
      artworkByPanel: { a: artwork("one.png", "pezi-att:1"), b: artwork("two.png", "pezi-att:2") },
    });
    expect(payload.panels[0]?.artworkReference).toBe("pezi-att:1");
    expect(payload.panels[1]?.artworkReference).toBe("pezi-att:2");
    expect(payload.panels[1]?.artworkFilename).toBe("two.png");
    // Stack-level fields stay populated for stores reading the legacy shape.
    expect(payload.artworkReference).toBe("pezi-att:1");

    const swapped = buildCartPayload({
      ...base,
      panels,
      artworkByPanel: { a: artwork("two.png", "pezi-att:2"), b: artwork("one.png", "pezi-att:1") },
    });
    expect(swapped.configurationId).not.toBe(payload.configurationId);
  });
  it("hashes battery and plug as distinct personalisations", () => {
    const plug = buildCartPayload(base);
    const battery = buildCartPayload({ ...base, powerType: "battery" });
    expect(plug.powerType).toBe("plug");
    expect(battery.powerType).toBe("battery");
    expect(plug.configurationId).not.toBe(battery.configurationId);
    expect(battery.display[0]?.value).toBe("Portable");
    expect(buildConfigurationId(base)).toBe(buildConfigurationId({ ...base }));
  });
  it("gives different personalisations different ids", () => {
    expect(buildConfigurationId(base)).not.toBe(
      buildConfigurationId({
        ...base,
        customText: "OTHER",
        panels: [{ ...base.panels![0]!, customText: "OTHER" }],
      }),
    );
    expect(buildConfigurationId(base)).toBe(buildConfigurationId({ ...base }));
  });
  it("accepts a validated payload", () => {
    const parsed = configurationSchema.parse({
      powerType: "battery",
      configurationId: "pezi-test",
      panels: [
        { id: "p1", country: "switzerland", size: "s35", customText: "HELLO\nTHERE", fontScale: 1 },
      ],
    });
    expect(parsed.panels[0]?.customText).toContain("\n");
  });
});

describe("catalogue mapping", () => {
  it("maps every size to a distinct source model", () => {
    const keys = SIZE_ORDER.map((id) => SIZES[id].modelKey);
    expect(new Set(keys).size).toBe(3);
  });
  it("resolves inspected store targets without inventing prices", () => {
    const medium = resolveCatalogTarget("s25", "battery");
    const grande = resolveCatalogTarget("s35", "plug");
    const mega = resolveCatalogTarget("s120", "plug");
    expect(medium.productId).toBe(11215);
    expect(medium.variationId).toBe(11428);
    expect(grande.productId).toBe(11528);
    expect(grande.variationId).toBe(11530);
    expect(mega.productId).toBe(11611);
    expect(mega.variationId).toBeNull();
    expect(purchasableCatalogId("s120", "battery")).toBe(11611);
    expect(purchasableCatalogId("s120", "plug")).toBe(11611);
    expect(resolveCatalogTarget("s120", "battery").variationId).toBeNull();
  });
  it("uses cream/red/black for France from the shared theme", () => {
    expect(COUNTRY_THEMES.france.face.toLowerCase()).toBe("#f6eedc");
    expect(COUNTRY_THEMES.france.faceBorder?.toLowerCase()).toBe("#c81018");
    expect(COUNTRY_THEMES.france.lettering.toLowerCase()).toBe("#1a1a1a");
    expect(COUNTRY_THEMES.france.frame.toLowerCase()).toBe("#ffffff");
    expect(COUNTRY_THEMES.france.emissive.toLowerCase()).toBe("#ffe9bb");
    expect(COUNTRY_THEMES.france.roadSignReference.signName).toContain("EB10");
    expect(COUNTRY_THEMES.france.roadSignReference.authenticity).toBe("official-inspired");
  });
  it("uses yellow/black for Germany from the shared theme", () => {
    expect(COUNTRY_THEMES.germany.face.toLowerCase()).toBe("#f6b800");
    expect(COUNTRY_THEMES.germany.lettering.toLowerCase()).toBe("#1a1a1a");
    expect(COUNTRY_THEMES.germany.frame.toLowerCase()).toBe("#f6b800");
    expect(COUNTRY_THEMES.germany.roadSignReference.signName).toContain("Zeichen 310");
  });
  it("uses one day/night-stable palette per country", () => {
    expect(COUNTRY_THEMES.netherlands.face.toLowerCase()).toBe("#125ea5");
    expect(COUNTRY_THEMES.netherlands.frame.toLowerCase()).toBe("#125ea5");
    expect(COUNTRY_THEMES.netherlands.lettering.toLowerCase()).toBe("#ffffff");
    expect(COUNTRY_THEMES.switzerland.face.toLowerCase()).toBe("#ffffff");
    expect(COUNTRY_THEMES.switzerland.lettering.toLowerCase()).toBe("#1a1a1a");
    expect(COUNTRY_THEMES.switzerland.faceBorder?.toLowerCase()).toBe("#1a1a1a");
    expect(COUNTRY_THEMES.switzerland.roadSignReference.authenticity).toBe("client-inspired");
    expect(COUNTRY_THEMES.spain.face.toLowerCase()).toBe("#ffffff");
    expect(COUNTRY_THEMES.spain.lettering.toLowerCase()).toBe("#1a1a1a");
    expect(COUNTRY_THEMES.spain.faceBorder?.toLowerCase()).toBe("#1a1a1a");
    for (const id of COUNTRY_ORDER) {
      const t = COUNTRY_THEMES[id];
      expect(t).not.toHaveProperty("nightFace");
      expect(t).not.toHaveProperty("dayFace");
    }
  });
  it("defines a full theme per country", () => {
    for (const id of COUNTRY_ORDER) {
      const t = COUNTRY_THEMES[id];
      expect([t.face, t.frame, t.lettering, t.accent, t.emissive].every((c) => /^#/.test(c))).toBe(
        true,
      );
      expect(t.faceBorder === null || /^#/.test(t.faceBorder)).toBe(true);
    }
  });
  it("offers every size to every lamp, in any stack order", () => {
    expect(SIZE_ORDER).toEqual(["s25", "s35", "s120"]);
    const inverted = configurationSchema.safeParse({
      powerType: "plug",
      configurationId: "pezi-test",
      panels: [
        { id: "p1", country: "germany", size: "s120", customText: "A" },
        { id: "p2", country: "germany", size: "s25", customText: "B" },
      ],
    });
    expect(inverted.success).toBe(true);
  });
});

describe("emissive mask borders", () => {
  it("keeps the France red band red instead of crushing it to grey", () => {
    const dimmed = dimBorderForEmissiveMask(COUNTRY_THEMES.france.faceBorder!);
    const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(dimmed.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(120);
    expect(r).toBeGreaterThan(g! * 4);
    expect(r).toBeGreaterThan(b! * 4);
  });
  it("leaves opaque black ink alone so it still blocks the diffuser", () => {
    expect(dimBorderForEmissiveMask("#1a1a1a")).toBe("#1a1a1a");
  });
  it("dims a white band without tinting it", () => {
    expect(dimBorderForEmissiveMask("#ffffff")).toBe("#aaaaaa");
  });
});

describe("artwork references", () => {
  it("accepts only pezi-att:<positive int>", () => {
    expect(parseArtworkReference("pezi-att:12")).toBe(12);
    expect(parseArtworkReference("pezi-att:0")).toBeNull();
    expect(parseArtworkReference("pezi-att:12.jpg")).toBeNull();
    expect(parseArtworkReference("https://evil.example/x")).toBeNull();
  });
});

describe("schema contract", () => {
  it("accepts france as a panel country", () => {
    const parsed = configurationSchema.parse({
      powerType: "plug",
      configurationId: "pezi-test",
      panels: [{ id: "p1", country: "france", size: "s35", customText: "OK", fontScale: 1 }],
    });
    expect(parsed.panels[0]?.country).toBe("france");
  });
  it("maps France to a local vertical blue-white-red flag, not CH or a CDN", () => {
    expect(countryFlag("france")).toBe("fr");
    expect(FLAG_SRC.fr).toBe("/flags/fr.svg");
    expect(FLAG_SRC.fr).not.toMatch(/flagcdn|wikipedia|emoji/i);

    const svg = readFileSync(resolve(process.cwd(), "public/flags/fr.svg"), "utf8");
    expect(svg).toContain('viewBox="0 0 3 2"');
    expect(svg).toMatch(/x="0"[^>]*fill="#002395"/);
    expect(svg).toMatch(/x="1"[^>]*fill="#FFFFFF"/);
    expect(svg).toMatch(/x="2"[^>]*fill="#ED2939"/);
    expect(svg).not.toMatch(/\by="10"/);
    expect(svg).not.toMatch(/currentColor|flagcdn|wikipedia/i);
  });
  it("rejects unsupported configuration versions", () => {
    const parsed = configurationSchema.safeParse({
      version: 2,
      powerType: "battery",
      configurationId: "pezi-test",
      panels: [{ id: "p1", country: "germany", size: "s35", customText: "OK", fontScale: 1 }],
    });
    expect(parsed.success).toBe(false);
  });
  it("rejects invalid artwork references, per stack and per panel", () => {
    expect(
      configurationSchema.safeParse({
        powerType: "plug",
        configurationId: "pezi-test",
        artworkReference: "att-1",
        panels: [{ id: "p1", country: "germany", size: "s35" }],
      }).success,
    ).toBe(false);
    expect(
      configurationSchema.safeParse({
        powerType: "plug",
        configurationId: "pezi-test",
        panels: [{ id: "p1", country: "germany", size: "s35", artworkReference: "att-1" }],
      }).success,
    ).toBe(false);
  });
});

describe("checkout validity", () => {
  const panel = {
    id: "panel-1",
    country: "germany" as const,
    size: "s35" as const,
    customText: "PEZI",
    fontScale: 1,
    expanded: true,
  };

  it("allows a normal stack when cart integration is ready", () => {
    const result = evaluateCheckout({
      panels: [panel],
      powerType: "plug",
      artworkByPanel: {},
      pricingAvailable: true,
      cartIntegrationAvailable: true,
    });
    expect(result.isValidForCheckout).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("allows a mixed 35 cm + Mega 120 stack without inventing a Mega power SKU", () => {
    const result = evaluateCheckout({
      panels: [panel, { ...panel, id: "panel-2", size: "s120" }],
      powerType: "plug",
      artworkByPanel: {},
      pricingAvailable: true,
      cartIntegrationAvailable: true,
    });
    expect(result.errors.some((error) => error.code === "store_mapping")).toBe(false);
    expect(result.isValidForCheckout).toBe(true);
    expect(purchasableCatalogId("s120", "plug")).toBe(11611);
  });

  it("blocks overflow, upload in progress, and missing integration separately", () => {
    const overflow = evaluateCheckout({
      panels: [
        { ...panel, customText: Array.from({ length: 20 }, () => "OVERFLOW LINE").join("\n") },
      ],
      powerType: "plug",
      artworkByPanel: {},
      pricingAvailable: true,
      cartIntegrationAvailable: true,
    });
    expect(overflow.isValidForCheckout).toBe(false);
    expect(overflow.errors.some((error) => error.code === "text_overflow")).toBe(true);

    const uploading = evaluateCheckout({
      panels: [panel],
      powerType: "plug",
      artworkByPanel: {
        "panel-1": {
          filename: "a.jpg",
          mimeType: "image/jpeg",
          size: 10,
          kind: "image",
          previewUrl: null,
          reference: null,
          status: "uploading",
          scale: 1,
        },
      },
      pricingAvailable: true,
      cartIntegrationAvailable: true,
    });
    expect(uploading.errors.some((error) => error.code === "upload_in_progress")).toBe(true);
    expect(uploading.errors.find((error) => error.code === "upload_in_progress")?.panelId).toBe(
      "panel-1",
    );

    // A file attached to a lamp that is no longer in the stack must not block checkout.
    const orphaned = evaluateCheckout({
      panels: [panel],
      powerType: "plug",
      artworkByPanel: {
        "panel-removed": {
          filename: "a.jpg",
          mimeType: "image/jpeg",
          size: 10,
          kind: "image",
          previewUrl: null,
          reference: null,
          status: "error",
          scale: 1,
        },
      },
      pricingAvailable: true,
      cartIntegrationAvailable: true,
    });
    expect(orphaned.isValidForCheckout).toBe(true);

    const integration = evaluateCheckout({
      panels: [panel],
      powerType: "plug",
      artworkByPanel: {},
      pricingAvailable: true,
      cartIntegrationAvailable: false,
    });
    expect(integration.errors.map((error) => error.code)).toContain("cart_integration");
    expect(integration.pricingAvailable).toBe(true);
    expect(integration.cartIntegrationAvailable).toBe(false);
  });
});

describe("embed and logs", () => {
  it("only navigates to PEZI store hosts", () => {
    expect(isTrustedNavigateUrl("https://pezi.fr/cart/?pezi_add=abc")).toBe(true);
    expect(isTrustedNavigateUrl("https://evil.example/?next=https://pezi.fr")).toBe(false);
    expect(isTrustedNavigateUrl("javascript:alert(1)")).toBe(false);
  });
  it("never uses a wildcard parent origin for iframe messages", () => {
    expect(trustedParentOrigin(undefined, null)).toBeNull();
    expect(trustedParentOrigin(undefined, "https://evil.example")).toBeNull();
    expect(trustedParentOrigin(undefined, "https://pezi.fr")).toBe("https://pezi.fr");
    expect(trustedParentOrigin(undefined, "https://www.pezi.fr")).toBe("https://www.pezi.fr");
  });
  it("redacts secrets and restore tokens from logs", () => {
    expect(sanitizeLog("Authorization: Bearer super-secret pezi_add=tok123")).not.toMatch(
      /super-secret|tok123/,
    );
  });
});

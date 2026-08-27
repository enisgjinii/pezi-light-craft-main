import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  COUNTRY_ORDER,
  COUNTRY_THEMES,
  FRANCE_FACE_BORDER_LAYOUT,
  SWISS_OFFICIAL_SIGN_VARIANTS,
  getCountryTheme,
} from "./countryThemes";
import { DEFAULTS } from "./product";
import { SIZES } from "./sizes";
import {
  RENDERER_OUTPUT_COLOR_SPACE,
  SIGN_FACE_ALBEDO_MULTIPLIER,
  SIGN_TEXTURE_COLOR_SPACE,
  applyConfiguratorColorManagement,
} from "@/lib/configurator/colorPipeline";
import { getSignFaceLayout } from "@/lib/configurator/signTexture";

function parseHex(hex: string) {
  expect(hex).toMatch(/^#[0-9a-fA-F]{6}$/);
  const value = hex.slice(1);
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function luminance({ r, g, b }: { r: number; g: number; b: number }) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("country road-sign palettes", () => {
  it("exposes one complete theme per country in stable order", () => {
    expect(COUNTRY_ORDER).toEqual([
      "france",
      "germany",
      "netherlands",
      "switzerland",
      "spain",
    ]);
    for (const id of COUNTRY_ORDER) {
      const theme = getCountryTheme(id);
      expect(theme.id).toBe(id);
      expect(theme).toBe(COUNTRY_THEMES[id]);
      const hexes = [theme.face, theme.frame, theme.lettering, theme.accent, theme.emissive];
      expect(hexes.every((color) => /^#[0-9a-fA-F]{6}$/.test(color))).toBe(true);
      expect(theme.faceBorder === null || /^#[0-9a-fA-F]{6}$/.test(theme.faceBorder)).toBe(true);
      expect(theme.emissiveIntensity).toBeGreaterThan(0);
      expect(theme.emissiveIntensity).toBeLessThanOrEqual(1);
      expect(theme).not.toHaveProperty("nightFace");
      expect(theme).not.toHaveProperty("dayFace");
    }
  });

  it("uses cream/white + red border + black EB10 convention for France", () => {
    const theme = COUNTRY_THEMES.france;
    const face = parseHex(theme.face);
    const border = parseHex(theme.faceBorder ?? "");
    const ink = parseHex(theme.lettering);
    expect(face.r).toBeGreaterThan(230);
    expect(face.g).toBeGreaterThan(220);
    expect(face.b).toBeGreaterThan(200);
    expect(luminance(face)).toBeGreaterThan(220);
    expect(border.r).toBeGreaterThan(border.g + 80);
    expect(border.r).toBeGreaterThan(border.b + 80);
    expect(luminance(ink)).toBeLessThan(40);
    expect(theme.frame.toLowerCase()).toBe("#ffffff");
    expect(theme.face.toLowerCase()).not.toBe("#ffffff");
    expect(theme.roadSignReference.signName).toMatch(/EB10/);
    expect(theme.roadSignReference.authenticity).toBe("official-inspired");
    expect(theme.roadSignReference.paletteBasis.join(" ")).toMatch(/RAL 3020/);
    expect(theme.roadSignReference.paletteBasis.join(" ")).toMatch(/RAL 9016/);
    expect(theme.roadSignReference.paletteBasis.join(" ")).toMatch(/RAL 9017/);
  });

  it("paints an inset face band on every live country theme", () => {
    expect(COUNTRY_THEMES.germany.faceBorder?.toLowerCase()).toBe("#1a1a1a");
    expect(COUNTRY_THEMES.netherlands.faceBorder?.toLowerCase()).toBe("#ffffff");
    expect(COUNTRY_THEMES.switzerland.faceBorder?.toLowerCase()).toBe("#1a1a1a");
    for (const id of COUNTRY_ORDER) {
      expect(COUNTRY_THEMES[id].faceBorder).not.toBeNull();
      expect(COUNTRY_THEMES[id].faceBorderLayout).not.toBeNull();
    }
  });

  it("uses yellow/black Zeichen 310 convention for Germany", () => {
    const theme = COUNTRY_THEMES.germany;
    const face = parseHex(theme.face);
    const ink = parseHex(theme.lettering);
    expect(face.r).toBeGreaterThan(220);
    expect(face.g).toBeGreaterThan(150);
    expect(face.b).toBeLessThan(50);
    expect(luminance(face)).toBeGreaterThan(luminance(ink) + 80);
    expect(theme.frame).toBe(theme.face);
    expect(theme.accent).toBe(theme.lettering);
    expect(theme.faceBorder?.toLowerCase()).toBe("#1a1a1a");
    expect(theme.roadSignReference.signName).toContain("Zeichen 310");
    expect(theme.roadSignReference.authenticity).toBe("official-inspired");
    expect(theme.roadSignReference.paletteBasis.join(" ")).toMatch(/RAL 1023/);
    expect(theme.roadSignReference.paletteBasis.join(" ")).toMatch(/RAL 9017/);
  });

  it("uses blue/white H1 convention for Netherlands, not a royal neon blue", () => {
    const theme = COUNTRY_THEMES.netherlands;
    const face = parseHex(theme.face);
    const lettering = parseHex(theme.lettering);
    expect(face.b).toBeGreaterThan(face.r);
    expect(face.b).toBeGreaterThan(face.g);
    expect(face.r).toBeLessThan(80);
    expect(luminance(lettering)).toBeGreaterThan(240);
    expect(theme.frame).toBe(theme.face);
    expect(theme.faceBorder?.toLowerCase()).toBe("#ffffff");
    expect(theme.face.toLowerCase()).not.toBe("#1a4fd6");
    expect(theme.roadSignReference.signName).toMatch(/H1/);
    expect(theme.roadSignReference.authenticity).toBe("official-inspired");
  });

  it("keeps Switzerland as a client-inspired white/black PEZI look matching Spain", () => {
    const theme = COUNTRY_THEMES.switzerland;
    const spain = COUNTRY_THEMES.spain;
    const face = parseHex(theme.face);
    const lettering = parseHex(theme.lettering);
    expect(luminance(face)).toBeGreaterThan(240);
    expect(luminance(lettering)).toBeLessThan(40);
    expect(theme.face).toBe(spain.face);
    expect(theme.lettering).toBe(spain.lettering);
    expect(theme.faceBorder).toBe(spain.faceBorder);
    expect(theme.frame).toBe(spain.frame);
    expect(theme.faceBorder?.toLowerCase()).toBe("#1a1a1a");
    expect(theme.roadSignReference.authenticity).toBe("client-inspired");
    expect(theme.roadSignReference.signName.toLowerCase()).toMatch(/pezi|client/);
    expect(theme.roadSignReference.note?.toLowerCase()).toMatch(/not official|spain/);
  });

  it("adds Spain as white/black with the same inset-band logic as Switzerland", () => {
    const theme = COUNTRY_THEMES.spain;
    const face = parseHex(theme.face);
    const lettering = parseHex(theme.lettering);
    expect(luminance(face)).toBeGreaterThan(240);
    expect(luminance(lettering)).toBeLessThan(40);
    expect(theme.faceBorder?.toLowerCase()).toBe("#1a1a1a");
    expect(theme.faceBorderLayout).not.toBeNull();
    expect(theme.roadSignReference.authenticity).toBe("client-inspired");
  });

  it("documents official Swiss main-road and secondary palettes without making them live", () => {
    const main = SWISS_OFFICIAL_SIGN_VARIANTS.mainRoad;
    const secondary = SWISS_OFFICIAL_SIGN_VARIANTS.secondary;
    const mainFace = parseHex(main.face);
    const secondaryFace = parseHex(secondary.face);
    expect(main.roadSignReference.signName).toContain("4.27");
    expect(secondary.roadSignReference.signName).toContain("4.29");
    expect(main.roadSignReference.authenticity).toBe("official-inspired");
    expect(secondary.roadSignReference.authenticity).toBe("official-inspired");
    expect(mainFace.b).toBeGreaterThan(mainFace.r);
    expect(luminance(parseHex(main.lettering))).toBeGreaterThan(240);
    expect(luminance(secondaryFace)).toBeGreaterThan(200);
    expect(luminance(parseHex(secondary.lettering))).toBeLessThan(50);
    expect(COUNTRY_THEMES.switzerland.face).not.toBe(main.face);
    expect(COUNTRY_THEMES.switzerland.roadSignReference.authenticity).toBe("client-inspired");
  });
});

describe("configurator colour pipeline", () => {
  it("treats sign graphics and renderer output as sRGB", () => {
    expect(SIGN_TEXTURE_COLOR_SPACE).toBe(THREE.SRGBColorSpace);
    expect(RENDERER_OUTPUT_COLOR_SPACE).toBe(THREE.SRGBColorSpace);
    expect(SIGN_FACE_ALBEDO_MULTIPLIER.toLowerCase()).toBe("#ffffff");
  });

  it("uses Neutral tone mapping instead of ACES for palette fidelity", () => {
    const gl = {
      outputColorSpace: "",
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 0,
    };
    applyConfiguratorColorManagement(gl as unknown as THREE.WebGLRenderer);
    expect(gl.outputColorSpace).toBe(THREE.SRGBColorSpace);
    expect(gl.toneMapping).toBe(THREE.NeutralToneMapping);
    expect(gl.toneMappingExposure).toBe(1);
  });
});

describe("France default and face-band layout", () => {
  it("selects France as the configurator default country", () => {
    expect(DEFAULTS.country).toBe("france");
    expect(COUNTRY_ORDER[0]).toBe("france");
  });

  it("keeps a proportional inset red band at every commercial size", () => {
    const baseWidth = 1024;
    expect(FRANCE_FACE_BORDER_LAYOUT.strokeWidth).toBeLessThan(0.07);
    expect(FRANCE_FACE_BORDER_LAYOUT.inset).toBeGreaterThan(0.07);
    for (const size of Object.values(SIZES)) {
      const width = baseWidth;
      const height = Math.round(baseWidth / size.aspect);
      const layout = getSignFaceLayout(width, height, COUNTRY_THEMES.france);
      expect(layout.border).not.toBeNull();
      const minDim = Math.min(width, height);
      const strokeRatio = (layout.border?.strokeWidth ?? 0) / minDim;
      expect(strokeRatio).toBeCloseTo(FRANCE_FACE_BORDER_LAYOUT.strokeWidth);
      const innerEdge = (layout.border?.inset ?? 0) + (layout.border?.strokeWidth ?? 0);
      expect(layout.printable.x).toBeGreaterThanOrEqual(innerEdge);
      expect(layout.printable.y).toBeGreaterThanOrEqual(innerEdge);
      expect(layout.printable.x + layout.printable.w).toBeLessThanOrEqual(width - innerEdge);
      expect(layout.printable.y + layout.printable.h).toBeLessThanOrEqual(height - innerEdge);
    }
  });

  it("applies the inset band layout to every live theme", () => {
    for (const id of COUNTRY_ORDER) {
      const theme = COUNTRY_THEMES[id];
      const layout = getSignFaceLayout(1024, 288, theme);
      expect(layout.border).not.toBeNull();
      expect(layout.border?.color.toLowerCase()).toBe(theme.faceBorder?.toLowerCase());
    }
  });
});

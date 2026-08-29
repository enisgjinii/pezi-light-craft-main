import { describe, expect, it } from "vitest";
import { COUNTRY_ORDER, COUNTRY_THEMES } from "@/config/countryThemes";
import {
  EMISSIVE_MASK_COLORS,
  LAMP_MATERIAL,
  contactShadowOpacity,
  faceCastIntensity,
  faceEmissiveIntensity,
  floorCastIntensity,
  hexLuminance,
  housingLightLeak,
  lampFillIntensity,
  printedFaceLift,
  roomHemisphere,
  roomKeyLight,
  floorSpillOpacity,
  useFaceAreaLight,
  useStudioRig,
} from "./lampLighting";
import { toEmissiveMaskTheme } from "./signTexture";

const COMBOS = [
  { night: false, lightEnabled: false, label: "Day+OFF" },
  { night: false, lightEnabled: true, label: "Day+ON" },
  { night: true, lightEnabled: false, label: "Night+OFF" },
  { night: true, lightEnabled: true, label: "Night+ON" },
] as const;

describe("lightbox illumination", () => {
  it("turns internal light with Light ON/OFF in every day/night combo", () => {
    for (const combo of COMBOS) {
      const face = faceEmissiveIntensity(combo.lightEnabled, combo.night, 0.66);
      const housing = housingLightLeak(combo.lightEnabled, combo.night);
      const area = lampFillIntensity(combo.lightEnabled, combo.night, "area", 0.66);
      const interior = lampFillIntensity(combo.lightEnabled, combo.night, "interior", 0.66);
      if (combo.lightEnabled) {
        expect(face, combo.label).toBeGreaterThan(0);
        expect(housing, combo.label).toBeGreaterThan(0);
        if (combo.night) {
          expect(area, combo.label).toBe(0);
          expect(interior, combo.label).toBe(0);
        } else {
          expect(area, combo.label).toBeGreaterThan(0);
          expect(interior, combo.label).toBeGreaterThan(0);
        }
      } else {
        expect(face, combo.label).toBe(0);
        expect(housing, combo.label).toBe(0);
        expect(area, combo.label).toBe(0);
        expect(interior, combo.label).toBe(0);
      }
    }
  });

  it("does not attach physical cast lights at night", () => {
    expect(faceCastIntensity(true, true, 0.66, true)).toBe(0);
    expect(floorCastIntensity(true, true, 0.66)).toBe(0);
    expect(useFaceAreaLight(true, true)).toBe(false);
  });

  it("makes night emissive stronger than day", () => {
    const franceDay = faceEmissiveIntensity(true, false, COUNTRY_THEMES.france.emissiveIntensity);
    const franceNight = faceEmissiveIntensity(true, true, COUNTRY_THEMES.france.emissiveIntensity);
    expect(franceNight).toBeGreaterThan(franceDay);
    expect(housingLightLeak(true, true)).toBeLessThan(franceNight);
  });

  it("lifts printed inks when the lamp is off so rings cannot crush to black", () => {
    expect(printedFaceLift(true, false)).toBe(0);
    expect(printedFaceLift(true, true)).toBe(0);
    expect(printedFaceLift(false, false)).toBeGreaterThan(0);
    expect(printedFaceLift(false, true)).toBeGreaterThan(printedFaceLift(false, false));
    expect(printedFaceLift(false, true)).toBeLessThan(0.5);
  });

  it("dims the studio at night when the lamp is on", () => {
    expect(roomHemisphere(true).intensity).toBeLessThan(roomHemisphere(false).intensity);
    expect(roomKeyLight(true).intensity).toBeLessThan(roomKeyLight(false).intensity);
    expect(useStudioRig(true, true)).toBe(false);
    expect(floorSpillOpacity(true, true)).toBeGreaterThan(0);
    expect(contactShadowOpacity(true, true)).toBe(0);
  });

  it("keeps housing plastic rougher than the backlit face", () => {
    expect(LAMP_MATERIAL.housingRoughness).toBeGreaterThan(LAMP_MATERIAL.faceRoughness);
    expect(LAMP_MATERIAL.faceMetalness).toBe(0);
    expect(LAMP_MATERIAL.housingMetalness).toBe(0);
  });
});

describe("diffuser emissive mask", () => {
  it("glows the face fill and blocks lettering / inset borders", () => {
    for (const id of COUNTRY_ORDER) {
      const theme = COUNTRY_THEMES[id];
      const mask = toEmissiveMaskTheme(theme);
      expect(mask.face).toBe(EMISSIVE_MASK_COLORS.glow);
      expect(mask.accent).toBe(EMISSIVE_MASK_COLORS.opaqueInk);
      expect(mask.faceBorder).not.toBeNull();
      expect(mask.faceBorder?.toLowerCase()).not.toBe("#000000");
      // The band reads as a print, so it stays dimmer than the diffuser — but it
      // is dimmed proportionally, so a coloured band keeps its hue rather than
      // sliding toward grey and disappearing once the room goes dark.
      expect(hexLuminance(mask.faceBorder ?? "#000000")).toBeLessThan(hexLuminance(mask.face));
      if (theme.faceBorder && hexLuminance(theme.faceBorder) > 60) {
        const ratio = (hex: string) => {
          const channel = (i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
          const [r, g, b] = [channel(1), channel(3), channel(5)];
          return (Math.max(r!, g!, b!) + 1) / (Math.min(r!, g!, b!) + 1);
        };
        expect(ratio(mask.faceBorder!)).toBeCloseTo(ratio(theme.faceBorder), 0);
      }
      if (id === "france") {
        expect(mask.lettering).toBe(EMISSIVE_MASK_COLORS.opaqueInk);
      }
      if (hexLuminance(theme.lettering) > 140) {
        expect(mask.lettering).toBe(EMISSIVE_MASK_COLORS.lightLettering);
        expect(hexLuminance(mask.lettering)).toBeLessThan(hexLuminance(mask.face) / 2);
      } else {
        expect(mask.lettering).toBe(EMISSIVE_MASK_COLORS.opaqueInk);
      }
    }
  });
});

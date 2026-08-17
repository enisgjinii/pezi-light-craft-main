import { describe, expect, it } from "vitest";
import { COUNTRY_ORDER, COUNTRY_THEMES } from "@/config/countryThemes";
import {
  EMISSIVE_MASK_COLORS,
  LAMP_MATERIAL,
  contactShadowOpacity,
  faceEmissiveIntensity,
  hexLuminance,
  housingLightLeak,
  lampFillIntensity,
  roomHemisphere,
  roomKeyLight,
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
        expect(area, combo.label).toBeGreaterThan(0);
        expect(interior, combo.label).toBeGreaterThan(0);
      } else {
        expect(face, combo.label).toBe(0);
        expect(housing, combo.label).toBe(0);
        expect(area, combo.label).toBe(0);
        expect(interior, combo.label).toBe(0);
      }
    }
  });

  it("keeps ON glow modest so cream/yellow/blue do not blow out", () => {
    const franceNight = faceEmissiveIntensity(true, true, COUNTRY_THEMES.france.emissiveIntensity);
    const germanyNight = faceEmissiveIntensity(
      true,
      true,
      COUNTRY_THEMES.germany.emissiveIntensity,
    );
    const netherlandsNight = faceEmissiveIntensity(
      true,
      true,
      COUNTRY_THEMES.netherlands.emissiveIntensity,
    );
    expect(franceNight).toBeGreaterThan(faceEmissiveIntensity(true, false, 0.66));
    expect(franceNight).toBeLessThan(0.32);
    expect(germanyNight).toBeLessThan(0.4);
    expect(netherlandsNight).toBeLessThan(0.35);
    expect(housingLightLeak(true, true)).toBeLessThan(franceNight);
  });

  it("makes the room, not the palette, carry day vs night", () => {
    const day = roomHemisphere(false);
    const night = roomHemisphere(true);
    expect(day.intensity).toBeGreaterThan(night.intensity);
    expect(roomKeyLight(false).intensity).toBeGreaterThan(roomKeyLight(true).intensity);
    expect(contactShadowOpacity(true, true)).toBeLessThan(contactShadowOpacity(true, false));
  });

  it("keeps housing plastic rougher than the backlit face", () => {
    expect(LAMP_MATERIAL.housingRoughness).toBeGreaterThan(LAMP_MATERIAL.faceRoughness);
    expect(LAMP_MATERIAL.faceMetalness).toBe(0);
    expect(LAMP_MATERIAL.housingMetalness).toBe(0);
  });
});

describe("diffuser emissive mask", () => {
  it("glows the face fill and blocks lettering / the France red band", () => {
    for (const id of COUNTRY_ORDER) {
      const theme = COUNTRY_THEMES[id];
      const mask = toEmissiveMaskTheme(theme);
      expect(mask.face).toBe(EMISSIVE_MASK_COLORS.glow);
      expect(mask.accent).toBe(EMISSIVE_MASK_COLORS.opaqueInk);
      if (id === "france") {
        expect(mask.faceBorder).toBe(EMISSIVE_MASK_COLORS.borderBlock);
        expect(mask.lettering).toBe(EMISSIVE_MASK_COLORS.opaqueInk);
      } else {
        expect(mask.faceBorder).toBeNull();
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

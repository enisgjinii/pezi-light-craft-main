import { describe, expect, it } from "vitest";
import { I18N_MESSAGES, LANGUAGES } from "@/lib/i18n";
import { POWER_ATTRIBUTE, catalogHasPowerVariation, purchasableCatalogId } from "@/config/catalog";
import { getSignDimensions, SIZES } from "@/config/sizes";
import {
  batteryCompartmentPose,
  catalogPowerLabel,
  plugCableCurve,
  plugCableRadius,
  portableBackPose,
  stackBasePowerIndex,
  stackHasSimplePowerProduct,
  stackPowerCableCount,
  stackPowerChoiceAffectsPrice,
  visiblePowerAccessories,
} from "./powerSupply";

describe("stack power accessories", () => {
  it("puts a single cable on the base lamp only in plug-in mode", () => {
    expect(stackBasePowerIndex(3)).toBe(2);
    expect(stackPowerCableCount(3, "plug")).toBe(1);
    expect(stackPowerCableCount(1, "plug")).toBe(1);
    expect(stackPowerCableCount(4, "battery")).toBe(0);
    expect(stackPowerCableCount(0, "plug")).toBe(0);
    expect(visiblePowerAccessories("plug")).toEqual(["grommet", "cable", "plug"]);
    expect(visiblePowerAccessories("battery")).toEqual(["usb", "button"]);
  });

  it("keeps the plug cable on the back face and never in front of the lamp", () => {
    const dims = getSignDimensions(SIZES.s35);
    const radius = plugCableRadius(dims);
    const floor = -dims.height / 2;
    const backFace = -dims.depth / 2;
    const curve = plugCableCurve(dims);
    expect(curve.length).toBeGreaterThanOrEqual(4);
    for (const [, y, z] of curve) {
      expect(y).toBeGreaterThanOrEqual(floor - 1e-6);
      expect(z).toBeLessThanOrEqual(backFace + 1e-6);
    }
    const [startX, startY, startZ] = curve[0]!;
    expect(startZ).toBeLessThan(backFace);
    expect(startY).toBeGreaterThan(floor + radius);
    expect(Math.abs(startX)).toBeLessThan(dims.width * 0.15);
    const last = curve[curve.length - 1]!;
    expect(last[1]).toBeLessThan(startY);
    expect(last[2]).toBeLessThan(backFace);
  });

  it("hides the battery pack on the back, opposite the viewer", () => {
    const dims = getSignDimensions(SIZES.s25);
    const pose = batteryCompartmentPose(dims);
    expect(pose.position[2]).toBeLessThan(-dims.depth * 0.45);
    expect(pose.size[0]).toBeLessThan(dims.width * 0.3);
  });

  it("places USB-C and gold button on the portable back face", () => {
    const dims = getSignDimensions(SIZES.s35);
    const pose = portableBackPose(dims);
    expect(pose.portPosition[2]).toBeLessThan(-dims.depth * 0.45);
    expect(pose.buttonPosition[2]).toBeLessThan(-dims.depth * 0.45);
  });
});

describe("catalogue power coupling", () => {
  it("maps 25/35 to Alimentation variations and keeps Mega as a simple product", () => {
    expect(catalogHasPowerVariation("s25")).toBe(true);
    expect(catalogHasPowerVariation("s35")).toBe(true);
    expect(catalogHasPowerVariation("s120")).toBe(false);
    expect(purchasableCatalogId("s25", "battery")).toBe(11428);
    expect(purchasableCatalogId("s25", "plug")).toBe(11429);
    expect(purchasableCatalogId("s35", "battery")).toBe(11529);
    expect(purchasableCatalogId("s35", "plug")).toBe(11530);
    expect(purchasableCatalogId("s120", "battery")).toBe(11611);
    expect(purchasableCatalogId("s120", "plug")).toBe(11611);
    expect(stackPowerChoiceAffectsPrice(["s25", "s35"])).toBe(true);
    expect(stackPowerChoiceAffectsPrice(["s120"])).toBe(false);
    expect(stackHasSimplePowerProduct(["s35", "s120"])).toBe(true);
    expect(stackHasSimplePowerProduct(["s25", "s35"])).toBe(false);
  });

  it("uses store Alimentation labels, not invented Mega SKUs", () => {
    expect(POWER_ATTRIBUTE.name).toBe("Alimentation");
    expect(catalogPowerLabel("battery")).toBe("Portable");
    expect(catalogPowerLabel("plug")).toBe("À brancher");
  });
});

describe("power i18n", () => {
  it("defines Portable / plug-in copy in every language including helper notes", () => {
    for (const language of LANGUAGES) {
      const messages = I18N_MESSAGES[language];
      const battery = messages.powerOptions["battery"];
      const plug = messages.powerOptions["plug"];
      expect(battery?.label).toBeTruthy();
      expect(plug?.label).toBeTruthy();
      expect(battery?.hint).toMatch(/USB-C|USB|pile|Batter|oplaad|auflad/i);
      expect(plug?.hint.toLowerCase()).toMatch(/prise|plug|kabel|snoer|netz/);
      expect(messages.powerSharedHint.length).toBeGreaterThan(8);
      expect(messages.powerMegaNote.toLowerCase()).toContain("mega");
    }
  });
});

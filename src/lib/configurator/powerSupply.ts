import {
  POWER_ATTRIBUTE,
  catalogHasPowerVariation,
  purchasableCatalogId,
  resolveCatalogTarget,
} from "@/config/catalog";
import type { PowerType } from "@/config/product";
import type { SignDimensions, SizeId } from "@/config/sizes";

export type Vec3 = [number, number, number];

export type PowerAccessoryKind = "grommet" | "cable" | "plug" | "usb" | "button";

/**
 * A stacked PEZI product shares one alimentation. Accessories live on the
 * largest / bottom lamp only — never one cable per panel.
 */
export function stackBasePowerIndex(panelCount: number): number {
  return Math.max(0, panelCount - 1);
}

export function stackPowerCableCount(panelCount: number, powerType: PowerType): number {
  if (powerType !== "plug" || panelCount < 1) return 0;
  return 1;
}

export function visiblePowerAccessories(powerType: PowerType): readonly PowerAccessoryKind[] {
  return powerType === "plug" ? ["grommet", "cable", "plug"] : ["usb", "button"];
}

export function catalogPowerLabel(powerType: PowerType): string {
  return POWER_ATTRIBUTE[powerType];
}

/** Variation when the shop has one; otherwise the simple product (Mega 120). */
export function purchasableIdForLine(size: SizeId, powerType: PowerType): number | null {
  return purchasableCatalogId(size, powerType);
}

export function stackHasSimplePowerProduct(sizes: SizeId[]): boolean {
  return sizes.some((size) => !catalogHasPowerVariation(size));
}

/**
 * True when at least one lamp has distinct Portable / À brancher SKUs.
 * Mega-only stacks share one simple-product price for both visual choices.
 */
export function stackPowerChoiceAffectsPrice(sizes: SizeId[]): boolean {
  return sizes.some((size) => {
    const battery = resolveCatalogTarget(size, "battery").variationId;
    const plug = resolveCatalogTarget(size, "plug").variationId;
    return battery != null && plug != null && battery !== plug;
  });
}

/**
 * Cord gauge, taken from the client's reference model
 * (Pezi_boite_250x80x60_cable.stl): a 4 mm round cable on a 60 mm-deep
 * housing, so the radius is 2/60 of the depth. The previous 0.052 factor made
 * the cable read almost twice as thick as the real product.
 */
const CABLE_RADIUS_PER_DEPTH = 2 / 60;

export function plugCableRadius(dims: SignDimensions): number {
  return Math.min(Math.max(dims.depth * CABLE_RADIUS_PER_DEPTH, 0.006), 0.011);
}

/**
 * Local lamp-group space: origin at the geometric centre, +Y up, +Z toward
 * the viewer (face). Cable exits the back face only and stays behind the housing.
 *
 * The reference model routes the cord straight out of the back with a single
 * gentle S-bend and no sideways travel, so the drift here is kept small: just
 * enough for the plug to lie clear of the housing footprint.
 */
export function plugCableCurve(dims: SignDimensions): Vec3[] {
  const radius = plugCableRadius(dims);
  const halfH = dims.height * 0.5;
  const halfD = dims.depth * 0.5;
  const groundY = -halfH + radius * 2.1;
  const backZ = -halfD - radius * 0.25;
  const exitX = 0;
  const exitY = -halfH + Math.max(dims.height * 0.2, radius * 5);

  return [
    [exitX, exitY, backZ],
    [exitX, exitY - dims.height * 0.08, backZ - dims.depth * 0.08],
    [exitX - dims.width * 0.04, groundY + radius * 3, backZ - dims.depth * 0.26],
    [exitX - dims.width * 0.11, groundY + radius * 0.9, backZ - dims.depth * 0.48],
    [exitX - dims.width * 0.17, groundY, backZ - dims.depth * 0.66],
    [exitX - dims.width * 0.24, groundY, backZ - dims.depth * 0.88],
  ];
}

export function plugGrommetPose(dims: SignDimensions): { position: Vec3; radius: number } {
  const [x, y, z] = plugCableCurve(dims)[0] ?? [0, 0, 0];
  return { position: [x, y, z], radius: plugCableRadius(dims) * 1.85 };
}

export function plugHeadPose(dims: SignDimensions): {
  position: Vec3;
  tangent: Vec3;
  body: Vec3;
  pinRadius: number;
  pinSpan: number;
} {
  const curve = plugCableCurve(dims);
  const last = curve[curve.length - 1] ?? [0, 0, 0];
  const prev = curve[curve.length - 2] ?? last;
  const dx = last[0] - prev[0];
  const dy = last[1] - prev[1];
  const dz = last[2] - prev[2];
  const length = Math.hypot(dx, dy, dz) || 1;
  const radius = plugCableRadius(dims);
  return {
    position: last,
    tangent: [dx / length, dy / length, dz / length],
    body: [radius * 4.8, radius * 3.1, radius * 7.2],
    pinRadius: radius * 0.72,
    pinSpan: radius * 1.65,
  };
}

/** Recessed AA pack on the back of the base lamp — hidden in plug-in mode. */
export function batteryCompartmentPose(dims: SignDimensions): {
  position: Vec3;
  size: Vec3;
  cellRadius: number;
  cellLength: number;
  doorInset: number;
} {
  const packW = dims.width * 0.22;
  const packH = dims.height * 0.16;
  const packD = Math.max(dims.depth * 0.055, 0.01);
  return {
    position: [0, -dims.height * 0.14, -dims.depth * 0.5 - packD * 0.42],
    size: [packW, packH, packD],
    cellRadius: packW * 0.095,
    cellLength: packH * 0.78,
    doorInset: packD * 0.18,
  };
}

/** USB-C port + 1 cm gold button on the back of the portable base lamp. */
export function portableBackPose(dims: SignDimensions): {
  portPosition: Vec3;
  portSize: Vec3;
  buttonPosition: Vec3;
  buttonDepth: number;
} {
  const backZ = -dims.depth * 0.5;
  const portW = Math.min(Math.max(dims.width * 0.085, 0.028), 0.045);
  const portH = portW * 0.32;
  const portD = Math.max(dims.depth * 0.04, 0.006);
  const buttonDepth = Math.max(dims.depth * 0.028, 0.004);
  return {
    portPosition: [dims.width * 0.16, -dims.height * 0.08, backZ - portD * 0.35],
    portSize: [portW, portH, portD],
    buttonPosition: [-dims.width * 0.14, -dims.height * 0.08, backZ - buttonDepth * 0.35],
    buttonDepth,
  };
}

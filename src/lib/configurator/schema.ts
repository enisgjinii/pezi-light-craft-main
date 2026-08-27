import { z } from "zod";
import { TEXT_LIMITS } from "@/config/product";
import { SIZE_ORDER, type SizeId } from "@/config/sizes";
import { panelTextFitsPreview } from "./signFace";

export const CONFIGURATION_VERSION = 1 as const;

export const countrySchema = z.enum(["france", "germany", "netherlands", "switzerland", "spain"]);
export const sizeSchema = z.enum(["s25", "s35", "s120"]);
export const powerTypeSchema = z.enum(["battery", "plug"]);

const artworkReferenceSchema = z
  .union([z.null(), z.literal(""), z.string().regex(/^pezi-att:[1-9]\d{0,17}$/)])
  .optional()
  .transform((value) => (value ? value : null));

export const panelSchema = z.object({
  id: z.string().min(1).max(64),
  country: countrySchema,
  size: sizeSchema,
  customText: z
    .string()
    .max(TEXT_LIMITS.maxFaceCharacters)
    .refine((value) => value.split("\n").length <= TEXT_LIMITS.maxLines, {
      message: "Custom text has too many lines.",
    })
    .default(""),
  fontScale: z.number().min(TEXT_LIMITS.minFontScale).max(TEXT_LIMITS.maxFontScale).default(1),
});

export const configurationSchema = z
  .object({
    version: z.literal(CONFIGURATION_VERSION).default(CONFIGURATION_VERSION),
    powerType: powerTypeSchema,
    artworkReference: artworkReferenceSchema,
    artworkFilename: z.string().max(200).nullable().default(null),
    configurationId: z.string().min(1).max(64),
    panels: z.array(panelSchema).min(1).max(6),
  })
  .superRefine((value, ctx) => {
    if (!isValidStackOrder(value.panels.map((panel) => panel.size))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Panel sizes must stay equal or increase toward the base of the stack.",
        path: ["panels"],
      });
    }
    const hasArtwork = Boolean(value.artworkReference);
    value.panels.forEach((panel, index) => {
      if (!panelTextFitsPreview(panel, hasArtwork)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Custom text does not fit the printable area.",
          path: ["panels", index, "customText"],
        });
      }
    });
  });

export type ConfigurationPayload = z.infer<typeof configurationSchema>;
export type PanelPayload = z.infer<typeof panelSchema>;

/**
 * Physical column rule: a lamp cannot sit on a smaller lamp.
 * `SIZE_ORDER` is top → bottom, non-decreasing. Keep FE, Zod and PHP aligned.
 * Client sign-off still required if PEZI wants mixed/inverted stacks later.
 */
export function isValidStackOrder(sizes: SizeId[]): boolean {
  for (let index = 1; index < sizes.length; index += 1) {
    const previous = SIZE_ORDER.indexOf(sizes[index - 1] ?? "s35");
    const current = SIZE_ORDER.indexOf(sizes[index] ?? "s35");
    if (current < previous) return false;
  }
  return true;
}

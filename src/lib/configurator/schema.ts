import { z } from "zod";
import { TEXT_LIMITS } from "@/config/product";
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
  /** Each lamp carries its own customer file — see `artworkByPanel` in the store. */
  artworkReference: artworkReferenceSchema,
  artworkFilename: z.string().max(200).nullable().default(null),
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
    /** First panel's file, kept so an un-upgraded store plugin still sees an artwork. */
    artworkReference: artworkReferenceSchema,
    artworkFilename: z.string().max(200).nullable().default(null),
    configurationId: z.string().min(1).max(64),
    panels: z.array(panelSchema).min(1).max(6),
  })
  .superRefine((value, ctx) => {
    value.panels.forEach((panel, index) => {
      const hasArtwork = Boolean(panel.artworkReference);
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

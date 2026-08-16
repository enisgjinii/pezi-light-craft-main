import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  resolvePricing,
  submitConfiguredCartItem,
  storeArtwork,
  type PricingResult,
} from "./woo.server";

const configurationSchema = z.object({
  country: z.enum(["germany", "netherlands", "switzerland"]),
  size: z.enum(["s25", "s35", "s120"]),
  powerType: z.enum(["battery", "plug"]),
  customText: z.string().max(120).default(""),
  fontScale: z.number().min(0.5).max(1.6).default(1),
  artworkReference: z.string().max(200).nullable().default(null),
  artworkFilename: z.string().max(200).nullable().default(null),
  configurationId: z.string().max(64),
});

export type ConfigurationInput = z.infer<typeof configurationSchema>;

/** Price always comes from the store; the client never sends an amount. */
export const getPricing = createServerFn({ method: "GET" })
  .validator((data: unknown) =>
    configurationSchema.pick({ size: true, powerType: true }).parse(data),
  )
  .handler(async ({ data }): Promise<PricingResult> => resolvePricing(data));

export const addConfiguredItemToCart = createServerFn({ method: "POST" })
  .validator((data: unknown) => configurationSchema.parse(data))
  .handler(async ({ data }) => submitConfiguredCartItem(data));

export const uploadArtwork = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Expected multipart form data");
    const file = data.get("file");
    if (!(file instanceof File)) throw new Error("Missing file");
    return { file };
  })
  .handler(async ({ data }) => storeArtwork(data.file));

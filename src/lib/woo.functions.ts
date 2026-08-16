import { createServerFn } from "@tanstack/react-start";
import { configurationSchema, type ConfigurationPayload } from "./configurator/schema";
import { sizeSchema, powerTypeSchema } from "./configurator/schema";
import { z } from "zod";

export type { ConfigurationPayload };

const pricingInputSchema = z.object({
  powerType: powerTypeSchema,
  sizes: z.array(sizeSchema).min(1).max(6),
});

export const getPricing = createServerFn({ method: "POST" })
  .validator((data: unknown) => pricingInputSchema.parse(data))
  .handler(async ({ data }) => {
    const { resolvePricing } = await import("./woo.server");
    return resolvePricing(data);
  });

export const addConfiguredItemToCart = createServerFn({ method: "POST" })
  .validator((data: unknown) => configurationSchema.parse(data))
  .handler(async ({ data }) => {
    const { submitConfiguredCartItem } = await import("./woo.server");
    return submitConfiguredCartItem(data);
  });

export const uploadArtwork = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Expected multipart form data");
    const file = data.get("file");
    if (!(file instanceof File)) throw new Error("Missing file");
    const replace = data.get("replace");
    return {
      file,
      replace: typeof replace === "string" ? replace : null,
    };
  })
  .handler(async ({ data }) => {
    const { storeArtwork } = await import("./woo.server");
    return storeArtwork(data.file, data.replace);
  });

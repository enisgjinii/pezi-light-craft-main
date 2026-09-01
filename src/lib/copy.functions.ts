import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { LANGUAGES } from "./i18n";

const languageSchema = z.enum(LANGUAGES);

export const getPublishedCopy = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchPublishedCopy } = await import("./copy.server");
  return fetchPublishedCopy();
});

export const publishCopy = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        language: languageSchema,
        overrides: z.record(z.string(), z.string()),
        expectedVersion: z.number().int().nonnegative().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { publishCopyToStore } = await import("./copy.server");
    return publishCopyToStore({
      language: data.language,
      overrides: data.overrides,
      ...(data.expectedVersion !== undefined ? { expectedVersion: data.expectedVersion } : {}),
    });
  });

export const revertPublishedCopyRemote = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        language: languageSchema.optional(),
        expectedVersion: z.number().int().nonnegative().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { revertPublishedCopy } = await import("./copy.server");
    return revertPublishedCopy({
      ...(data.language !== undefined ? { language: data.language } : {}),
      ...(data.expectedVersion !== undefined ? { expectedVersion: data.expectedVersion } : {}),
    });
  });

export const getCopyPublishStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { copyPublishReady } = await import("./copy.server");
  return { ready: copyPublishReady() };
});

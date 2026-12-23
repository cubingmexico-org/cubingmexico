import { z } from "zod";
import {
  PODIUM_KINDS,
  PODIUM_ROUND_SOURCES,
  podiumAgeSchema,
} from "@workspace/shared/podium";

export const competitionIdSchema = z.string().regex(/^[A-Za-z0-9]+$/);

export const podiumRequestSchema = z
  .object({
    competitionId: competitionIdSchema,
    filterByCountry: z.boolean().default(false),
    country: z.string().nullish(),
    template: z.enum(PODIUM_KINDS),
    round: z.enum(PODIUM_ROUND_SOURCES).default("final"),
    minAge: podiumAgeSchema.optional(),
    maxAge: podiumAgeSchema.optional(),
  })
  .refine(
    (data) =>
      data.minAge === undefined ||
      data.maxAge === undefined ||
      data.minAge <= data.maxAge,
    { message: "Rango de edad inválido.", path: ["maxAge"] },
  );

export type PodiumRequest = z.input<typeof podiumRequestSchema>;

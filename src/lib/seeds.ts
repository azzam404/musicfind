import { z } from "zod";

export const SEED_COUNT = 3;

const seedsSchema = z
  .string()
  .transform((value) => value.split(",").map((part) => part.trim()))
  .pipe(z.array(z.string().regex(/^\d{1,12}$/).transform(Number)).length(SEED_COUNT))
  .refine((ids) => new Set(ids).size === ids.length, "Seeds must be three different songs");

/** Parses `?seeds=1,2,3` into three distinct Deezer track ids, or null if the value is invalid. */
export function parseSeeds(value: string | string[] | undefined): number[] | null {
  if (typeof value !== "string") return null;
  const parsed = seedsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function seedsParam(ids: readonly number[]): string {
  return ids.join(",");
}

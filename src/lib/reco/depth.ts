import type { POPULARITY_WEIGHT } from "./config";

/** The familiar ↔ deep cuts setting. */
export type Depth = keyof typeof POPULARITY_WEIGHT;

export const DEPTHS: readonly Depth[] = ["familiar", "balanced", "deep"];

/** Leans slightly toward discovery, because finding new music is the point of the app. */
export const DEFAULT_DEPTH: Depth = "balanced";

export const DEPTH_LABELS: Record<Depth, string> = {
  familiar: "Familiar",
  balanced: "Balanced",
  deep: "Deep cuts",
};

/** Parses `?depth=…`, falling back to the default for anything unknown. */
export function parseDepth(value: string | string[] | undefined): Depth {
  return typeof value === "string" && (DEPTHS as readonly string[]).includes(value) ? (value as Depth) : DEFAULT_DEPTH;
}

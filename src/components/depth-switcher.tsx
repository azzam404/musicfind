import Link from "next/link";
import { DEPTH_LABELS, DEPTHS, type Depth } from "@/lib/reco/depth";
import { seedsParam } from "@/lib/seeds";

/** Rebuild the same seeds at another depth. */
export function DepthSwitcher({ seedIds, current }: { seedIds: readonly number[]; current: Depth }) {
  return (
    <nav aria-label="How new should it feel?" className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">How new:</span>
      {DEPTHS.map((depth) =>
        depth === current ? (
          <span key={depth} aria-current="page" className="rounded-md bg-ink px-3 py-1 font-medium text-paper">
            {DEPTH_LABELS[depth]}
          </span>
        ) : (
          <Link
            key={depth}
            href={`/playlist?seeds=${seedsParam(seedIds)}&depth=${depth}`}
            className="rounded-md border-2 border-rule px-3 py-1 font-medium hover:border-blue hover:text-blue"
          >
            {DEPTH_LABELS[depth]}
          </Link>
        ),
      )}
    </nav>
  );
}

import { DEFAULT_DEPTH, DEPTH_LABELS, DEPTHS, type Depth } from "@/lib/reco/depth";

const HINTS: Record<Depth, string> = {
  familiar: "More songs you may already half-know",
  balanced: "A mix, leaning new",
  deep: "Mostly songs few people play",
};

/** Familiar ↔ deep cuts, as a three-way radio group submitted with the seed form. */
export function DepthPicker({ defaultValue = DEFAULT_DEPTH }: { defaultValue?: Depth }) {
  return (
    <fieldset className="mt-8">
      <legend className="font-medium">How new should it feel?</legend>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {DEPTHS.map((depth) => (
          <label
            key={depth}
            className="cursor-pointer rounded-md border-2 border-rule px-4 py-3 has-checked:border-blue has-checked:bg-blue/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue"
          >
            <input type="radio" name="depth" value={depth} defaultChecked={depth === defaultValue} className="sr-only" />
            <span className="block font-display text-xl font-extrabold">{DEPTH_LABELS[depth]}</span>
            <span className="block text-sm text-muted">{HINTS[depth]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

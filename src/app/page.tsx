import { Overprint } from "@/components/overprint";
import { SeedPicker } from "@/components/seed-picker";

export default function Home() {
  return (
    <section className="pt-14 sm:pt-20">
      <h1 className="font-display text-[clamp(3.25rem,11vw,6.5rem)] leading-[0.88] font-black tracking-tight uppercase">
        <Overprint text="Three songs you love." />
        <span className="mt-2 block text-ink">Twenty-five you haven&apos;t heard.</span>
      </h1>
      <p className="mt-8 max-w-[52ch] text-lg leading-relaxed text-muted">
        Pick three songs. We find what people who play them also play, and turn it into a playlist you can preview
        right here.
      </p>
      <SeedPicker />
    </section>
  );
}

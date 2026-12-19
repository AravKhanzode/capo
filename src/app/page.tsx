import Link from "next/link";
import { TOOLS } from "@/lib/tools";
import { Fretboard } from "@/components/Fretboard";
import { StringDivider } from "@/components/ui";

const FLOW = [
  { step: "Listen", text: "Your recording is analysed in the browser by Spotify's Basic Pitch model, or split into stems by Meta's Demucs." },
  { step: "Think", text: "Claude reads the raw notes like a seasoned player. It cleans up detection noise, finds the key and picks real fingerings." },
  { step: "Play", text: "You get playable tab, a solo plan with licks, or a backing track with the guitar taken out." },
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="pt-10">
        <p className="text-accent text-sm uppercase tracking-widest mb-4">A toolkit for guitarists</p>
        <h1 className="text-5xl sm:text-6xl leading-[1.05] max-w-3xl">From what you hear to what you play.</h1>
        <p className="text-muted text-lg mt-5 max-w-2xl">
          Capo turns recordings into tabs, strips the guitar out of songs so you can solo over them, and gives you a
          Claude-powered bandmate for every gig.
        </p>
        <div className="flex gap-3 mt-8">
          <Link href="/tabs" className="px-5 py-3 rounded-md bg-accent text-on-accent font-medium hover:brightness-110">
            Turn audio into tab
          </Link>
          <Link href="/backing" className="px-5 py-3 rounded-md border border-foreground/30 hover:border-accent">
            Make a backing track
          </Link>
        </div>
        <div className="mt-12">
          <Fretboard />
        </div>
      </section>

      <StringDivider />

      <section>
        <h2 className="text-2xl mb-2">The tools</h2>
        <ul className="divide-y divide-line border-y border-line">
          {TOOLS.map((t) => (
            <li key={t.href}>
              <Link href={t.href} className="flex gap-6 py-5 items-baseline hover:text-accent">
                <span aria-hidden="true" className="w-3 h-3 rounded-full bg-inlay border border-line shrink-0 self-center" />
                <span className="text-xl font-display w-56 shrink-0">{t.label}</span>
                <span className="text-muted text-sm">{t.blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <StringDivider />

      <section>
        <h2 className="text-2xl mb-4">How it works</h2>
        <ol className="grid sm:grid-cols-3 gap-8">
          {FLOW.map((f, i) => (
            <li key={f.step}>
              <p className="font-mono text-sm text-accent">Fret {[3, 5, 7][i]}</p>
              <h3 className="text-xl mt-1">{f.step}</h3>
              <p className="text-muted text-sm mt-2">{f.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

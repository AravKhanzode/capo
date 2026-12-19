"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TOOLS } from "@/lib/tools";
import { OPEN_STRINGS, pluck } from "@/lib/pluck";
import { SoundToggle, ThemeToggle } from "./ThemeToggle";

const STRING_Y = [14, 22, 30, 38, 46, 54]; // percent, top to bottom

/**
 * The header is a fretboard: Capo sits on the headstock, a bone nut follows,
 * and each tool lives between two frets. Clicking a tool plucks an open string.
 */
export function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-10 bg-wood-dark text-inlay shadow-[0_2px_0_var(--fret)]">
      <nav className="relative max-w-5xl mx-auto flex items-stretch h-14 overflow-x-auto">
        {/* strings run across the whole board */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {STRING_Y.map((y, i) => (
            <div
              key={i}
              className="absolute left-0 right-0 bg-string"
              style={{ top: `${y + 16}%`, height: `${0.6 + i * 0.3}px`, opacity: 0.45 }}
            />
          ))}
        </div>

        <Link
          href="/"
          onMouseDown={() => pluck(40, 0.1)}
          className="relative flex items-center pl-5 pr-4 font-display text-2xl tracking-wide"
        >
          Capo
        </Link>
        {/* the nut */}
        <div aria-hidden="true" className="relative w-[5px] my-1 rounded-[1px] bg-inlay/85" />

        {TOOLS.map((t, i) => {
          const active = path === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              onMouseDown={() => pluck(OPEN_STRINGS[i + 1], 0.1)}
              className={`relative flex items-center px-5 text-sm whitespace-nowrap border-r-[3px] border-fret/80 ${
                active ? "text-wood-dark" : "text-inlay/80 hover:text-inlay"
              }`}
            >
              {active && <span aria-hidden="true" className="absolute inset-x-2 inset-y-3 rounded-full bg-inlay" />}
              <span className="relative">{t.label}</span>
            </Link>
          );
        })}

        <div className="relative ml-auto flex items-center gap-2 pr-5 pl-3">
          <SoundToggle />
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}

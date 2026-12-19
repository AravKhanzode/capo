"use client";

import { useState } from "react";
import { midiToName } from "@/lib/music";
import { OPEN_STRINGS, pluck } from "@/lib/pluck";

const FRETS = 12;
const W = 960;
const H = 190;
const NUT_X = 40;
const INLAYS = [3, 5, 7, 9];

// Fret spacing follows the real 12th-root-of-2 rule, scaled to fit 12 frets.
const scale = (W - NUT_X - 10) / (1 - Math.pow(2, -FRETS / 12));
const fretX = (n: number) => NUT_X + scale * (1 - Math.pow(2, -n / 12));
const stringY = (s: number) => 24 + (5 - s) * ((H - 48) / 5); // s = 0 is low E, drawn at the bottom

/** A playable fretboard: tap any fret on any string to hear and see the note. */
export function Fretboard() {
  const [last, setLast] = useState<{ s: number; f: number } | null>(null);
  const [ringing, setRinging] = useState<number | null>(null);

  function play(s: number, f: number) {
    pluck(OPEN_STRINGS[s] + f, 0.22);
    setLast({ s, f });
    setRinging(null);
    requestAnimationFrame(() => setRinging(s));
  }

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-md select-none" role="group" aria-label="Playable fretboard">
        <defs>
          <filter id="fb-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.003 0.18" numOctaves="2" seed="11" />
            <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.6 -0.25" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="var(--wood-dark)" />
        <rect x="0" y="0" width={W} height={H} fill="#000" filter="url(#fb-grain)" />
        {/* inlays */}
        {INLAYS.map((n) => (
          <circle key={n} cx={(fretX(n - 1) + fretX(n)) / 2} cy={H / 2} r="8" fill="var(--inlay)" opacity="0.85" />
        ))}
        {[H / 2 - 34, H / 2 + 34].map((y) => (
          <circle key={y} cx={(fretX(11) + fretX(12)) / 2} cy={y} r="8" fill="var(--inlay)" opacity="0.85" />
        ))}
        {/* nut and frets */}
        <rect x={NUT_X - 8} y="0" width="8" height={H} fill="var(--inlay)" />
        {Array.from({ length: FRETS }, (_, i) => (
          <rect key={i} x={fretX(i + 1) - 1.5} y="0" width="3" height={H} fill="var(--fret)" />
        ))}
        {/* strings */}
        {OPEN_STRINGS.map((_, s) => (
          <line
            key={s}
            x1="0"
            x2={W}
            y1={stringY(s)}
            y2={stringY(s)}
            stroke="var(--string)"
            strokeWidth={0.9 + (5 - s) * 0.4}
            className={ringing === s ? "string-ring" : ""}
          />
        ))}
        {/* hit areas */}
        {OPEN_STRINGS.map((_, s) =>
          Array.from({ length: FRETS + 1 }, (_, f) => {
            const x1 = f === 0 ? 0 : fretX(f - 1);
            const x2 = f === 0 ? NUT_X - 8 : fretX(f);
            const active = last?.s === s && last?.f === f;
            return (
              <g key={`${s}-${f}`} onMouseDown={() => play(s, f)} className="cursor-pointer">
                <rect x={x1} y={stringY(s) - 12} width={x2 - x1} height={24} fill="transparent" />
                {active && (
                  <>
                    <circle cx={(x1 + x2) / 2} cy={stringY(s)} r="11" fill="var(--accent)" />
                    <text
                      x={(x1 + x2) / 2}
                      y={stringY(s) + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="var(--on-accent)"
                    >
                      {midiToName(OPEN_STRINGS[s] + f).replace(/-?\d+$/, "")}
                    </text>
                  </>
                )}
              </g>
            );
          }),
        )}
      </svg>
      <p className="text-sm text-muted mt-2 font-mono">
        {last
          ? `${midiToName(OPEN_STRINGS[last.s] + last.f)} · string ${6 - last.s}, ${last.f === 0 ? "open" : `fret ${last.f}`}`
          : "Tap the fretboard."}
      </p>
    </div>
  );
}

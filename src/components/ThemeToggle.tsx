"use client";

import { useState, useSyncExternalStore } from "react";
import { pluck, setSoundOn, soundOn, subscribeSound } from "@/lib/pluck";
import { Peg } from "./Peg";

// The theme lives on <html class="dark">, set before first paint by a script in the layout.
const themeListeners = new Set<() => void>();
const subscribeTheme = (cb: () => void) => {
  themeListeners.add(cb);
  return () => themeListeners.delete(cb);
};
const isDark = () => document.documentElement.classList.contains("dark");

const knob =
  "flex items-center gap-1.5 rounded-full border border-inlay/30 bg-black/20 pl-1.5 pr-3 py-1 text-xs text-inlay/85 hover:text-inlay hover:border-inlay/60 whitespace-nowrap";

/** Switches between light and dark mode and remembers the choice. A peg turn, a low pluck. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, isDark, () => null);
  const [turn, setTurn] = useState(0);

  function toggle() {
    const next = !isDark();
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("capo-theme", next ? "dark" : "light");
    } catch {}
    themeListeners.forEach((l) => l());
    setTurn((t) => t + 1);
    pluck(next ? 45 : 52, 0.1);
  }

  return (
    <button onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} className={knob}>
      <Peg turn={turn} className="w-4 h-4" />
      {dark === null ? "Theme" : dark ? "Maple" : "Rosewood"}
    </button>
  );
}

/** Turns the button plucks on or off. */
export function SoundToggle() {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => null);
  const [turn, setTurn] = useState(0);
  return (
    <button
      onClick={() => {
        setSoundOn(!on);
        setTurn((t) => t + 1);
        if (!on) pluck(64, 0.1);
      }}
      aria-label={on ? "Turn button sounds off" : "Turn button sounds on"}
      aria-pressed={on ?? undefined}
      className={knob}
    >
      <Peg turn={turn} className="w-4 h-4" />
      {on === null ? "Sound" : on ? "Sound on" : "Sound off"}
    </button>
  );
}

"use client";

import { useSyncExternalStore } from "react";

// The theme lives on <html class="dark">, set before first paint by a script in the layout.
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const isDark = () => document.documentElement.classList.contains("dark");

/** Switches between light and dark mode and remembers the choice. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => null);

  function toggle() {
    const next = !isDark();
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("capo-theme", next ? "dark" : "light");
    } catch {}
    listeners.forEach((l) => l());
  }

  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="ml-auto text-sm border border-line rounded-md px-3 py-1 text-muted hover:text-foreground hover:border-accent whitespace-nowrap"
    >
      {dark === null ? "Theme" : dark ? "Light mode" : "Dark mode"}
    </button>
  );
}

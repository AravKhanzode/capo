"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TOOLS } from "@/lib/tools";
import { ThemeToggle } from "./ThemeToggle";



export function Nav() {
  const path = usePathname();
  return (
    <header className="border-b border-line bg-background/80 backdrop-blur sticky top-0 z-10">
      <nav className="max-w-5xl mx-auto px-5 h-14 flex items-center gap-6">
        <Link href="/" className="font-display text-2xl">
          Capo
        </Link>
        <div className="flex gap-4 text-sm overflow-x-auto">
          {TOOLS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`whitespace-nowrap hover:text-accent ${path === t.href ? "text-accent" : "text-muted"}`}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <ThemeToggle />
      </nav>
    </header>
  );
}

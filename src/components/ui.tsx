"use client";

import { useState, type ReactNode } from "react";
import { pluckNext } from "@/lib/pluck";
import { Peg } from "./Peg";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line wood-card p-5 shadow-[0_1px_0_var(--line)] ${className}`}>{children}</div>;
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-4xl">{title}</h1>
      {children && <p className="text-muted mt-2 max-w-2xl">{children}</p>}
    </div>
  );
}

/**
 * Buttons carry a tuning peg that turns a quarter turn on each press,
 * and every press plucks the next note of a pentatonic riff.
 */
export function Button({
  children,
  variant = "primary",
  onClick,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) {
  const [turn, setTurn] = useState(0);
  const base =
    "inline-flex items-center gap-2 pl-2.5 pr-4 py-2 rounded-md text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed";
  const styles =
    variant === "primary"
      ? "bg-accent text-on-accent hover:brightness-110 shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)]"
      : "border border-line bg-field/60 text-foreground hover:border-accent";
  return (
    <button
      {...props}
      onClick={(e) => {
        setTurn((t) => t + 1);
        pluckNext(variant === "primary" ? 1 : 0);
        onClick?.(e);
      }}
      className={`${base} ${styles} ${props.className ?? ""}`}
    >
      <Peg turn={turn} className="w-4 h-4 opacity-80" />
      {children}
    </button>
  );
}

/** Six strings of increasing gauge, used as a section divider. */
export function StringDivider({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex flex-col gap-[5px] py-2 ${className}`}>
      {[0.6, 0.8, 1, 1.4, 1.8, 2.2].map((h, i) => (
        <div key={i} className="bg-string" style={{ height: `${h}px`, opacity: 0.55 + i * 0.07 }} />
      ))}
    </div>
  );
}

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="text-sm text-red-400 mt-3">{error}</p>;
}

export function TabBlock({ tab }: { tab: string }) {
  return <pre className="tab-block text-sm bg-tabbg border border-line rounded-lg p-4 text-foreground">{tab}</pre>;
}

export const inputClass =
  "w-full bg-field border border-line rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent";

/** Placeholder shown while Claude is working on a structured result. */
export function ResultSkeleton({ label }: { label: string }) {
  return (
    <Card className="space-y-4" aria-busy="true">
      <p className="text-sm text-muted">{label}</p>
      <div className="skeleton h-5 w-2/3" />
      <div className="flex gap-2">
        <div className="skeleton h-6 w-24" />
        <div className="skeleton h-6 w-20" />
        <div className="skeleton h-6 w-28" />
      </div>
      <div className="skeleton h-32 w-full" />
      <div className="skeleton h-4 w-5/6" />
      <div className="skeleton h-4 w-1/2" />
    </Card>
  );
}

import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-card p-5 ${className}`}>{children}</div>;
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-4xl">{title}</h1>
      {children && <p className="text-muted mt-2 max-w-2xl">{children}</p>}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) {
  const base = "px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed";
  const styles =
    variant === "primary"
      ? "bg-accent text-on-accent hover:brightness-110"
      : "border border-line text-foreground hover:border-accent";
  return (
    <button {...props} className={`${base} ${styles} ${props.className ?? ""}`}>
      {children}
    </button>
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

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "ghost" | "danger";
const BTN: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover border border-transparent",
  secondary: "bg-surface text-fg border border-border-strong hover:bg-surface-2",
  ghost: "text-fg-2 hover:bg-surface-2 hover:text-fg border border-transparent",
  danger: "bg-surface text-negative border border-border-strong hover:bg-negative-soft",
};
const btnBase = "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors duration-[var(--dur)] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";
export const btn = (v: Variant = "secondary", size: "sm" | "md" = "md") => cx(btnBase, BTN[v], size === "sm" ? "h-7 px-2.5 text-[13px]" : "h-9 px-3.5 text-sm");

export function Button({ variant = "secondary", size = "md", className, ...p }: ComponentProps<"button"> & { variant?: Variant; size?: "sm" | "md" }) {
  return <button type="button" {...p} className={cx(btn(variant, size), className)} />;
}

export function LinkButton({ variant = "secondary", size = "md", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: "sm" | "md" }) {
  return <Link {...p} className={cx(btn(variant, size), className)} />;
}

export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span aria-hidden> ↗</span>
      <span className="sr-only"> (abre em nova aba)</span>
    </a>
  );
}

type Tone = "neutral" | "accent" | "positive" | "warning" | "negative" | "info";
const TONE: Record<Tone, string> = {
  neutral: "bg-surface-2 text-fg-2",
  accent: "bg-accent-soft text-accent-text",
  positive: "bg-positive-soft text-positive",
  warning: "bg-warning-soft text-warning",
  negative: "bg-negative-soft text-negative",
  info: "bg-info-soft text-info",
};
export function Badge({ tone = "neutral", children, className, title }: { tone?: Tone; children: ReactNode; className?: string; title?: string }) {
  return <span title={title} className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONE[tone], className)}>{children}</span>;
}

export function Card({ children, className, ...p }: ComponentProps<"section">) {
  return <section {...p} className={cx("rounded-lg border border-border bg-surface", className)}>{children}</section>;
}

export function CardHeader({ title, children, hint }: { title: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-4 py-3">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-fg-3">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-fg-2">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-border-strong px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-fg-2">{children}</div>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: Exclude<Tone, "neutral" | "accent">; title?: string; children: ReactNode }) {
  return (
    <div role={tone === "negative" ? "alert" : "status"} className={cx("rounded-md px-3 py-2 text-sm", TONE[tone])}>
      {title && <p className="font-semibold">{title}</p>}
      <div className="text-[13px] leading-relaxed">{children}</div>
    </div>
  );
}

export function scoreTone(score: number, veredito?: string): Tone {
  if (veredito === "baixa") return "neutral";
  if (score >= 75) return "positive";
  if (score >= 55) return "warning";
  return "neutral";
}

export function Score({ score, veredito, size = "md" }: { score: number; veredito?: string; size?: "md" | "lg" }) {
  const t = scoreTone(score, veredito);
  return (
    <span
      className={cx("tnum inline-flex items-center justify-center rounded-md font-semibold", TONE[t], size === "lg" ? "h-12 w-14 text-xl" : "h-7 w-10 text-sm")}
      title="Compatibilidade estimada (0–100). Não é garantia."
    >
      {score}
    </span>
  );
}

export const inputCls = "h-9 w-full rounded-md border border-border-strong bg-surface px-2.5 text-sm text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none";
export const labelCls = "mb-1 block text-xs font-medium text-fg-2";

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className={labelCls}>{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-fg-3">{hint}</span>}
    </label>
  );
}

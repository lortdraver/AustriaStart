import Link from "next/link";
import type { Tone } from "./sections";
import type { ReactNode } from "react";
import { BadgeCheck, CircleAlert, CircleHelp, FlaskConical, Scale, GraduationCap, Lightbulb, Hourglass, TriangleAlert } from "lucide-react";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90 transition disabled:opacity-50",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-surface-2 transition disabled:opacity-50",
  ghost: "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:text-ink hover:bg-surface-2 transition",
  small:
    "inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-2 transition disabled:opacity-50",
  danger:
    "inline-flex items-center justify-center gap-1.5 rounded-full bg-danger px-3 py-1.5 text-xs font-semibold text-accent-ink hover:opacity-90 transition",
};

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${className}`}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  lead,
  children,
  tone,
}: {
  eyebrow?: string;
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
  /** Section colour for the banner (see SECTIONS); without it the banner is neutral. */
  tone?: Tone;
}) {
  return (
    <header className={tone ? `section-banner tone-${tone}` : "border-b border-line bg-surface"}>
      <Container className="py-10 sm:py-14">
        {eyebrow && <p className={`mb-3 text-xs font-semibold uppercase tracking-[0.14em] ${tone ? "tone-eyebrow" : "text-accent"}`}>{eyebrow}</p>}
        <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
        {lead && <div className="prose-text mt-4 text-base text-muted sm:text-lg">{lead}</div>}
        {children && <div className="mt-6">{children}</div>}
      </Container>
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>{children}</div>;
}

const STATUS: Record<string, { label: string; cls: string; Icon: typeof BadgeCheck }> = {
  VERIFIED: { label: "Verified", cls: "bg-ok-soft text-ok", Icon: BadgeCheck },
  NEEDS_VERIFICATION: { label: "Needs verification", cls: "bg-warn-soft text-warn", Icon: CircleHelp },
  CONFLICTING_SOURCES: { label: "Conflicting sources", cls: "bg-danger-soft text-danger", Icon: CircleAlert },
  UNAVAILABLE: { label: "Unavailable", cls: "bg-surface-2 text-muted", Icon: CircleAlert },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS.NEEDS_VERIFICATION;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>
      <s.Icon size={13} aria-hidden />
      {s.label}
    </span>
  );
}

export function DemoBadge({ label = "DEMO DATA" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-demo bg-demo-soft px-2.5 py-0.5 text-xs font-bold tracking-wide text-demo">
      <FlaskConical size={13} aria-hidden />
      {label}
    </span>
  );
}

export function DemoBanner({ children }: { children: ReactNode }) {
  return (
    <div role="note" className="flex items-start gap-3 rounded-xl border border-demo bg-demo-soft p-4 text-sm text-demo">
      <FlaskConical size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div>
        <strong className="font-bold tracking-wide">DEMO DATA. </strong>
        {children}
      </div>
    </div>
  );
}

export function Notice({ tone = "warn", children }: { tone?: "warn" | "info" | "danger" | "ok"; children: ReactNode }) {
  const cls = {
    warn: "border-warn/40 bg-warn-soft text-warn",
    info: "border-legal/30 bg-legal-soft text-legal",
    danger: "border-danger/40 bg-danger-soft text-danger",
    ok: "border-ok/30 bg-ok-soft text-ok",
  }[tone];
  return (
    <div role="note" className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${cls}`}>
      <TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div className="text-ink/90 [&_strong]:text-inherit">{children}</div>
    </div>
  );
}

export const KIND_META = {
  LEGAL: { label: "Legal deadline", cls: "bg-legal-soft text-legal border-legal/30", Icon: Scale },
  UNIVERSITY: { label: "University deadline", cls: "bg-uni-soft text-uni border-uni/30", Icon: GraduationCap },
  RECOMMENDED: { label: "Recommended timeframe", cls: "bg-recommend-soft text-recommend border-recommend/30", Icon: Lightbulb },
  PROCESSING: { label: "Estimated processing time", cls: "bg-estimate-soft text-estimate border-estimate/30", Icon: Hourglass },
  // A date the student added from their own letter: not verified by AustriaStart.
  DOCUMENT: { label: "From your document (check the original)", cls: "bg-warn-soft text-warn border-warn/30", Icon: CircleAlert },
} as const;

export const CONDITION_META = {
  LEGAL_REQUIREMENT: { label: "Legal requirement", cls: "bg-legal-soft text-legal" },
  OFFICIAL_GUIDANCE: { label: "Official guidance", cls: "bg-surface-2 text-ink" },
  RECOMMENDATION: { label: "Recommendation", cls: "bg-recommend-soft text-recommend" },
} as const;

export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-muted ${className}`}>
      {children}
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
      {action && (
        <Link href={action.href} className={`${btn.primary} mt-5`}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const CATEGORY_LABEL: Record<string, string> = {
  ADMIN: "Administrative procedures",
  UNIVERSITY: "University life",
  EMPLOYMENT: "Employment",
  EVERYDAY: "Everyday life",
  UKRAINE: "For Ukrainians",
  TAX: "Tax & refunds",
  WORK: "Work",
  SELF_EMPLOYMENT: "Self-employment",
  FINANCIAL_SUPPORT: "Financial support",
  DISCOUNT: "Discounts & savings",
};

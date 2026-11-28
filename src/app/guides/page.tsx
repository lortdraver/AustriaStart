import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { parseJson, type Deadline } from "@/lib/json";
import { Container, PageHeader, StatusBadge, CATEGORY_LABEL, KIND_META } from "@/components/ui";

export const metadata: Metadata = { title: "After Arrival guides" };

const CATS = ["ADMIN", "UNIVERSITY", "EMPLOYMENT", "EVERYDAY"] as const;

const CATEGORY_COLORS = {
  ADMIN: { filter: "bg-legal-soft text-legal", section: "border-s-legal [--guide-accent:var(--legal)] [--guide-tint:var(--legal-soft)]" },
  UNIVERSITY: { filter: "bg-uni-soft text-uni", section: "border-s-uni [--guide-accent:var(--uni)] [--guide-tint:var(--uni-soft)]" },
  EMPLOYMENT: { filter: "bg-recommend-soft text-recommend", section: "border-s-recommend [--guide-accent:var(--recommend)] [--guide-tint:var(--recommend-soft)]" },
  EVERYDAY: { filter: "bg-estimate-soft text-estimate", section: "border-s-estimate [--guide-accent:var(--estimate)] [--guide-tint:var(--estimate-soft)]" },
} satisfies Record<(typeof CATS)[number], { filter: string; section: string }>;

export default async function GuidesPage(props: PageProps<"/guides">) {
  const sp = await props.searchParams;
  const active = typeof sp.category === "string" && (CATS as readonly string[]).includes(sp.category) ? sp.category : null;
  const guides = await db.guide.findMany({
    where: { category: active ? active : { in: [...CATS] }, isDemo: false },
    orderBy: [{ category: "asc" }, { title: "asc" }],
  });

  return (
    <>
      <PageHeader
        tone="arrival"
        eyebrow="After Arrival"
        title="Guides for life in Austria — after you’ve arrived"
        lead="Procedures and practical issues you face once you live here: registration, permits, insurance, university, work and everyday life. Each guide shows who needs it, the deadlines that apply and the official sources."
      >
        <nav aria-label="Guide categories" className="flex flex-wrap gap-2">
          <Link href="/guides" aria-current={!active ? "page" : undefined} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${!active ? "border-ink bg-ink text-paper" : "border-line bg-surface hover:bg-surface-2"}`}>
            All
          </Link>
          {CATS.map((c) => (
            <Link
              key={c}
              href={`/guides?category=${c}`}
              aria-current={active === c ? "page" : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${CATEGORY_COLORS[c].filter} ${active === c ? "border-current" : "border-transparent hover:border-current"}`}
            >
              {CATEGORY_LABEL[c]}
            </Link>
          ))}
        </nav>
      </PageHeader>
      <Container className="py-10">
        {CATS.filter((c) => !active || c === active).map((cat) => {
          const list = guides.filter((g) => g.category === cat);
          if (list.length === 0) return null;
          return (
            <section key={cat} className={`mb-8 rounded-3xl border border-s-4 border-line p-4 sm:p-6 ${CATEGORY_COLORS[cat].section}`} aria-labelledby={`cat-${cat}`}>
              <h2 id={`cat-${cat}`} className="text-2xl font-semibold">{CATEGORY_LABEL[cat]}</h2>
              <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((g) => {
                  const legal = parseJson<Deadline[]>(g.deadlines, []).find((d) => d.kind === "LEGAL");
                  return (
                    <li key={g.slug}>
                      <Link href={`/guides/${g.slug}`} className="flex h-full flex-col rounded-2xl border border-line bg-surface p-5 text-ink transition-colors hover:border-(--guide-accent) hover:bg-(--guide-tint) focus-visible:border-(--guide-accent) focus-visible:bg-(--guide-tint)">
                        <h3 className="font-sans text-base font-semibold">{g.title}</h3>
                        <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-muted">{g.summary}</p>
                        {legal && (
                          <p className={`mt-3 w-fit rounded-full border px-2.5 py-0.5 text-xs font-semibold ${KIND_META.LEGAL.cls}`}>Legal deadline applies</p>
                        )}
                        <div className="mt-4 flex items-center justify-between">
                          <StatusBadge status={g.verificationStatus} />
                          <ArrowRight size={16} className="text-muted" aria-hidden />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </Container>
    </>
  );
}

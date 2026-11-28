import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { evaluateBenefit } from "@/lib/benefits";
import { parseJson, type Condition, type Deadline, type SourceRef } from "@/lib/json";
import { Container, CATEGORY_LABEL, DemoBanner, Notice } from "@/components/ui";
import { ConditionList, FreshnessNotice, SourcesBlock, TimeSection } from "@/components/content";
import { RelevanceBadge } from "@/components/benefit-label";

export async function generateMetadata(props: PageProps<"/benefits/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const b = await db.benefit.findUnique({ where: { slug }, select: { name: true, provides: true } });
  return b ? { title: b.name, description: b.provides } : {};
}

export default async function BenefitPage(props: PageProps<"/benefits/[slug]">) {
  const { slug } = await props.params;
  const b = await db.benefit.findUnique({ where: { slug } });
  if (!b) notFound();
  const user = await getCurrentUser();
  const profile = user ? await db.studentProfile.findUnique({ where: { userId: user.id } }) : null;
  const ev = evaluateBenefit(b, profile);
  const conditions = parseJson<Condition[]>(b.conditions, []);
  const documents = parseJson<string[]>(b.documents, []);
  const deadlines = parseJson<Deadline[]>(b.deadlines, []);
  const sources = parseJson<SourceRef[]>(b.sources, []);

  return (
    <article>
      <header className="section-banner tone-benefits">
        <Container className="py-10">
          <Link href="/benefits" className="text-sm font-semibold text-ink/70 hover:text-ink">← Benefits &amp; opportunities</Link>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] tone-eyebrow">{CATEGORY_LABEL[b.category] ?? b.category}</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold sm:text-4xl">{b.name}</h1>
          <p className="prose-text mt-4 text-lg text-ink/75">{b.provides}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <RelevanceBadge label={ev.label} />
            {ev.reasons.map((r, i) => (
              <span key={i} className="text-sm text-ink/75">{r}</span>
            ))}
          </div>
        </Container>
      </header>
      <Container className="grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-8">
          {b.isDemo && <DemoBanner>Simulated entry for demonstration.</DemoBanner>}
          <FreshnessNotice lastVerifiedAt={b.lastVerifiedAt} needsReview={b.needsReview} />
          <section>
            <h2 className="text-xl font-semibold">Who may qualify</h2>
            <p className="prose-text mt-2 text-sm">{b.whoMayQualify}</p>
          </section>
          {conditions.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Eligibility conditions</h2>
              <div className="mt-4"><ConditionList conditions={conditions} /></div>
            </section>
          )}
          <section>
            <h2 className="text-xl font-semibold">How to apply</h2>
            <p className="prose-text mt-2 whitespace-pre-line text-sm">{b.howToApply}</p>
          </section>
          <TimeSection deadlines={deadlines} />
          <SourcesBlock sources={sources} status={b.verificationStatus} lastVerifiedAt={b.lastVerifiedAt} />
        </div>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">What it provides</h2>
            <p className="mt-2 text-sm">{b.amounts ?? "No verified amount recorded."}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Documents &amp; information</h2>
            {documents.length ? (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">{documents.map((d, i) => <li key={i}>{d}</li>)}</ul>
            ) : (
              <p className="mt-2 text-sm text-muted">None recorded.</p>
            )}
          </div>
          <Notice tone="info">
            AustriaStart does not decide eligibility. The responsible authority makes the final decision.
          </Notice>
        </aside>
      </Container>
    </article>
  );
}

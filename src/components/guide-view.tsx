import Link from "next/link";
import { MapPin, Euro, Users, CalendarClock, FileText, AlertTriangle } from "lucide-react";
import type { Guide } from "@prisma/client";
import { db } from "@/lib/db";
import { parseJson, type Condition, type Deadline, type SourceRef } from "@/lib/json";
import { Container, DemoBanner, CATEGORY_LABEL, Pill } from "./ui";
import { ConditionList, FreshnessNotice, RelatedLinks, SourcesBlock, TimeSection } from "./content";

const AUDIENCE_LABEL: Record<string, string> = {
  ALL: "All international students",
  EU: "EU/EEA citizens",
  THIRD_COUNTRY: "Third-country nationals",
  UKRAINE: "People from Ukraine",
};

export async function GuideView({ guide, backHref, backLabel }: { guide: Guide; backHref: string; backLabel: string }) {
  const steps = parseJson<string[]>(guide.steps, []);
  const documents = parseJson<string[]>(guide.documents, []);
  const deadlines = parseJson<Deadline[]>(guide.deadlines, []);
  const conditions = parseJson<Condition[]>(guide.conditions, []);
  const mistakes = parseJson<string[]>(guide.commonMistakes, []);
  const sources = parseJson<SourceRef[]>(guide.sources, []);
  const audience = parseJson<string[]>(guide.audience, ["ALL"]);
  const relatedSlugs = parseJson<string[]>(guide.relatedSlugs, []);

  // Research data cross-links guides, documents and benefits by slug.
  const [relatedGuides, relatedBenefits, relatedDocs] = await Promise.all([
    db.guide.findMany({ where: { slug: { in: relatedSlugs } }, select: { slug: true, title: true, category: true } }),
    db.benefit.findMany({ where: { slug: { in: relatedSlugs } }, select: { slug: true, name: true } }),
    db.document.findMany({
      where: { OR: [{ relatedGuideSlugs: { contains: `"${guide.slug}"` } }, { slug: { in: relatedSlugs } }] },
      select: { slug: true, name: true },
    }),
  ]);
  const related = [
    ...relatedGuides.map((r) => ({ href: r.category === "UKRAINE" ? `/ukraine/${r.slug}` : `/guides/${r.slug}`, title: r.title })),
    ...relatedBenefits.map((b) => ({ href: `/benefits/${b.slug}`, title: `${b.name} (benefit)` })),
  ];

  return (
    <article>
      <header className={`section-banner tone-${guide.category === "UKRAINE" ? "ukraine" : "arrival"}`}>
        <Container className="py-10 sm:py-12">
          <Link href={backHref} className="text-sm font-semibold text-muted hover:text-ink">
            ← {backLabel}
          </Link>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] tone-eyebrow">{CATEGORY_LABEL[guide.category] ?? guide.category}</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold sm:text-4xl">{guide.title}</h1>
          <p className="prose-text mt-4 text-lg text-muted">{guide.summary}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {audience.map((a) => (
              <Pill key={a}>{AUDIENCE_LABEL[a] ?? a}</Pill>
            ))}
          </div>
        </Container>
      </header>

      <Container className="grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          {guide.isDemo && <DemoBanner>This guide is a simulated example used to demonstrate change monitoring. It is not real guidance.</DemoBanner>}
          <FreshnessNotice lastVerifiedAt={guide.lastVerifiedAt} needsReview={guide.needsReview} />

          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-4">
              <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted"><Users size={14} aria-hidden /> Who needs it</dt>
              <dd className="mt-1.5 text-sm">{guide.whoNeedsIt}</dd>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted"><CalendarClock size={14} aria-hidden /> When to complete it</dt>
              <dd className="mt-1.5 text-sm">{guide.whenToComplete}</dd>
            </div>
          </dl>

          <TimeSection deadlines={deadlines} processingTime={guide.processingTime} />

          {steps.length > 0 && (
            <section aria-labelledby="steps-heading">
              <h2 id="steps-heading" className="text-xl font-semibold">Step by step</h2>
              <ol className="mt-4 space-y-3">
                {steps.map((s, i) => (
                  <li key={i} className="grid grid-cols-[2rem_1fr] gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sm font-bold text-paper" aria-hidden>
                      {i + 1}
                    </span>
                    <p className="prose-text pt-1 text-[0.95rem]">{s}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {conditions.length > 0 && (
            <section aria-labelledby="conditions-heading">
              <h2 id="conditions-heading" className="text-xl font-semibold">Requirements &amp; advice</h2>
              <p className="mt-1 text-sm text-muted">Legal requirements are kept separate from recommendations.</p>
              <div className="mt-4">
                <ConditionList conditions={conditions} />
              </div>
            </section>
          )}

          {mistakes.length > 0 && (
            <section aria-labelledby="mistakes-heading" className="rounded-2xl border border-warn/30 bg-warn-soft p-5">
              <h2 id="mistakes-heading" className="flex items-center gap-2 text-lg font-semibold text-warn">
                <AlertTriangle size={18} aria-hidden /> Common mistakes
              </h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
                {mistakes.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </section>
          )}

          <SourcesBlock sources={sources} status={guide.verificationStatus} lastVerifiedAt={guide.lastVerifiedAt} />
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="flex items-center gap-2 font-sans text-sm font-bold uppercase tracking-wide text-muted">
              <FileText size={15} aria-hidden /> Required documents
            </h2>
            {documents.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {documents.map((d, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                    {d}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">No document list recorded.</p>
            )}
            {relatedDocs.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-xs font-semibold text-muted">In the documents database</p>
                <RelatedLinks items={relatedDocs.map((d) => ({ href: `/documents/${d.slug}`, title: d.name }))} />
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="flex items-center gap-2 font-sans text-sm font-bold uppercase tracking-wide text-muted">
              <MapPin size={15} aria-hidden /> Where to apply
            </h2>
            <p className="mt-2 text-sm">{guide.whereToApply ?? "Not verified yet — check the official source."}</p>
            <h2 className="mt-5 flex items-center gap-2 font-sans text-sm font-bold uppercase tracking-wide text-muted">
              <Euro size={15} aria-hidden /> Costs
            </h2>
            <p className="mt-2 text-sm">{guide.costs ?? "No verified cost information."}</p>
          </div>
          {related.length > 0 && (
            <div className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Related</h2>
              <div className="mt-3">
                <RelatedLinks items={related} />
              </div>
            </div>
          )}
          <Link href={`/assistant?q=${encodeURIComponent(`Tell me about: ${guide.title}`)}`} className="block rounded-2xl bg-ink p-5 text-paper hover:opacity-95">
            <p className="text-sm font-semibold">Still unsure?</p>
            <p className="mt-1 text-sm text-paper/75">Ask the assistant about your specific situation →</p>
          </Link>
        </aside>
      </Container>
    </article>
  );
}

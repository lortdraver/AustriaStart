import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { parseJson, type Deadline, type SourceRef } from "@/lib/json";
import { Container, DemoBanner } from "@/components/ui";
import { FreshnessNotice, RelatedLinks, SourcesBlock, TimeSection } from "@/components/content";

export async function generateMetadata(props: PageProps<"/documents/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const d = await db.document.findUnique({ where: { slug }, select: { name: true, whatItIs: true } });
  return d ? { title: d.name, description: d.whatItIs } : {};
}

export default async function DocumentPage(props: PageProps<"/documents/[slug]">) {
  const { slug } = await props.params;
  const d = await db.document.findUnique({ where: { slug } });
  if (!d) notFound();
  const supporting = parseJson<string[]>(d.supportingDocuments, []);
  const deadlines = parseJson<Deadline[]>(d.deadlines, []);
  const sources = parseJson<SourceRef[]>(d.sources, []);
  const guideSlugs = parseJson<string[]>(d.relatedGuideSlugs, []);
  const guides = await db.guide.findMany({ where: { slug: { in: guideSlugs } }, select: { slug: true, title: true, category: true } });

  const rows: [string, string | null][] = [
    ["What it is", d.whatItIs],
    ["Why you need it", d.whyNeeded],
    ["Who needs it", d.whoNeedsIt],
    ["When it is required", d.whenRequired],
    ["Where to obtain it", d.whereToObtain],
    ["How to complete it", d.howToComplete],
    ["How to submit it", d.howToSubmit],
    ["Responsible authority", d.authority],
    ["Costs", d.costs ?? "No verified cost information."],
  ];

  return (
    <article>
      <header className="section-banner tone-documents">
        <Container className="py-10">
          <Link href="/documents" className="text-sm font-semibold text-muted hover:text-ink">← Documents database</Link>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] tone-eyebrow">Document</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold sm:text-4xl">{d.name}</h1>
          <p className="prose-text mt-4 text-lg text-muted">{d.whatItIs}</p>
        </Container>
      </header>
      <Container className="grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-8">
          {d.isDemo && <DemoBanner>Simulated document entry used for demonstration.</DemoBanner>}
          <FreshnessNotice lastVerifiedAt={d.lastVerifiedAt} needsReview={d.needsReview} />
          <dl className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {rows.map(([k, v]) => (
              <div key={k} className="grid gap-1 p-4 sm:grid-cols-[200px_1fr] sm:gap-4">
                <dt className="text-sm font-semibold text-muted">{k}</dt>
                <dd className="prose-text text-sm">{v ?? "Not verified yet."}</dd>
              </div>
            ))}
          </dl>
          <TimeSection deadlines={deadlines} processingTime={d.processingTime} />
          <SourcesBlock sources={sources} status={d.verificationStatus} lastVerifiedAt={d.lastVerifiedAt} />
        </div>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Supporting documents</h2>
            {supporting.length ? (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">{supporting.map((s, i) => <li key={i}>{s}</li>)}</ul>
            ) : (
              <p className="mt-2 text-sm text-muted">None recorded.</p>
            )}
          </div>
          {guides.length > 0 && (
            <div className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Used in these procedures</h2>
              <div className="mt-3">
                <RelatedLinks items={guides.map((g) => ({ href: g.category === "UKRAINE" ? `/ukraine/${g.slug}` : `/guides/${g.slug}`, title: g.title }))} />
              </div>
            </div>
          )}
        </aside>
      </Container>
    </article>
  );
}

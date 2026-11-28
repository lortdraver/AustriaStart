import Link from "next/link";
import type { Metadata } from "next";
import { FileText, Search } from "lucide-react";
import { db } from "@/lib/db";
import { search } from "@/lib/search";
import { Container, PageHeader, StatusBadge, EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Documents database" };

export default async function DocumentsPage(props: PageProps<"/documents">) {
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 200) : "";
  let docs = await db.document.findMany({ orderBy: { name: "asc" } });
  if (q) {
    const hits = await search(q, { kinds: ["document"], limit: 50 });
    const order = hits.map((h) => h.slug);
    docs = docs.filter((d) => order.includes(d.slug)).sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug));
  }
  return (
    <>
      <PageHeader
        tone="documents"
        eyebrow="Documents database"
        title="Every document you’ll be asked for"
        lead="What each document is, why you need it, where to get it, how to submit it — and how much time you have."
      >
        <form action="/documents" role="search" className="flex max-w-xl gap-2">
          <label htmlFor="doc-q" className="sr-only">Search documents</label>
          <input id="doc-q" name="q" defaultValue={q} placeholder="e.g. Meldezettel, Lohnzettel, proof of study success" className="field" />
          <button className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-paper">
            <Search size={16} aria-hidden /> Search
          </button>
        </form>
      </PageHeader>
      <Container className="py-10">
        {docs.length === 0 ? (
          <EmptyState title="No matching documents">Try another term — for example the German name of the document.</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {docs.map((d) => (
              <li key={d.slug}>
                <Link href={`/documents/${d.slug}`} className="flex h-full flex-col rounded-2xl border border-line bg-surface p-5 hover:border-ink/30">
                  <FileText size={20} className="text-accent" aria-hidden />
                  <h2 className="mt-3 font-sans text-base font-semibold">{d.name}</h2>
                  <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-muted">{d.whatItIs}</p>
                  {d.authority && <p className="mt-3 text-xs text-muted">Issued by: {d.authority}</p>}
                  <div className="mt-3">
                    <StatusBadge status={d.verificationStatus} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}

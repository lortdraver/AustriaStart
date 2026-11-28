import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { parseJson, type SourceRef } from "@/lib/json";
import { Container, StatusBadge, Notice, btn } from "@/components/ui";

export const metadata: Metadata = { title: "For Ukrainians · Для українців" };

const UK_TITLES: Record<string, string> = {
  "ua-temporary-protection": "Тимчасовий захист",
  "ua-registration-documents": "Реєстрація та документи",
  "ua-healthcare": "Медичне обслуговування",
  "ua-accommodation-assistance": "Житло та допомога",
  "ua-employment": "Працевлаштування",
  "ua-education": "Освіта",
  "ua-family": "Сімейні питання",
  "ua-support-organizations": "Організації підтримки",
};

export default async function UkrainePage() {
  const user = await getCurrentUser();
  const [guides, places, profile] = await Promise.all([
    db.guide.findMany({ where: { category: "UKRAINE" }, orderBy: { title: "asc" } }),
    db.place.findMany({ where: { relevantFor: { contains: "UKRAINE" } } }),
    user ? db.studentProfile.findUnique({ where: { userId: user.id } }) : null,
  ]);
  const order = Object.keys(UK_TITLES);
  const rank = (slug: string) => (order.includes(slug) ? order.indexOf(slug) : order.length);
  guides.sort((a, b) => rank(a.slug) - rank(b.slug));

  const ukResources = guides
    .flatMap((g) => parseJson<SourceRef[]>(g.sources, []))
    .filter((s, i, arr) => arr.findIndex((x) => x.url === s.url) === i)
    .filter((s) => /ukrain|україн|\/uk\b|lang=uk|ukr/i.test(`${s.url} ${s.title}`));

  const isUkrainian = profile?.citizenshipGroup === "UKRAINE";

  return (
    <>
      <header className="section-banner tone-ukraine">
        <Container className="py-8 sm:py-12">
          <div className="mb-4 flex items-center divide-x divide-line" lang="uk">
            <div className="flex items-center gap-2 pr-3.5">
              <span
                role="img"
                aria-label="Прапор України"
                className="h-[21px] w-8 rounded-sm bg-[linear-gradient(#0057b7_50%,#ffd700_50%)] shadow-sm"
              />
              <Image
                src="/ukraine/ukraine-coat-of-arms.png"
                alt="Герб України"
                width={69}
                height={96}
                unoptimized
                className="h-[26px] w-[23px] object-contain opacity-80 saturate-50"
              />
            </div>
            <div className="flex items-center gap-2 pl-3.5">
              <span
                role="img"
                aria-label="Прапор Австрії"
                className="h-[21px] w-8 rounded-sm bg-[linear-gradient(#ed2939_33.33%,#fff_33.33%,#fff_66.67%,#ed2939_66.67%)] shadow-sm"
              />
              <Image
                src="/ukraine/austria-coat-of-arms.png"
                alt="Герб Австрії"
                width={91}
                height={96}
                unoptimized
                className="h-[26px] w-[23px] object-contain opacity-80 saturate-50"
              />
            </div>
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] tone-eyebrow">For Ukrainians · <span lang="uk">Для українців</span></p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold sm:text-4xl">Support and procedures for people from Ukraine in Austria</h1>
          <p lang="uk" className="prose-text mt-3 text-lg font-medium">Підтримка та процедури для українців в Австрії</p>
          <p className="prose-text mt-4 text-muted">
            Temporary protection, registration, healthcare, accommodation support, work, education and family matters. Not every person from Ukraine has the same legal
            status or eligibility — each guide separates official requirements from practical advice.
          </p>
          <p lang="uk" className="prose-text mt-2 text-sm text-muted">
            Не всі громадяни України мають однаковий правовий статус. Перевіряйте свою ситуацію в офіційних джерелах.
          </p>
        </Container>
      </header>

      <Container className="space-y-10 py-10">
        {isUkrainian ? (
          <div className="rounded-2xl border border-legal/30 bg-legal-soft p-5">
            <p className="font-semibold">Personalised for you</p>
            <p className="mt-1 text-sm text-ink/80">
              Your profile says you are from Ukraine
              {profile?.residenceStatus === "TEMPORARY_PROTECTION" ? " with temporary protection" : ""}. Your checklist includes the steps that apply to you.
            </p>
            <Link href="/dashboard/checklist" className={`${btn.small} mt-3`}>Open my checklist</Link>
          </div>
        ) : (
          <Notice tone="info">
            <strong>Tip:</strong> sign in and set your citizenship to Ukraine in your profile to get recommendations for your situation.
          </Notice>
        )}

        <section aria-labelledby="ua-guides">
          <h2 id="ua-guides" className="text-2xl font-semibold">Guides · <span lang="uk">Посібники</span></h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={`/ukraine/${g.slug}`} className="flex h-full flex-col rounded-2xl border border-line bg-surface p-5 hover:border-ink/30">
                  <h3 className="font-sans text-base font-semibold">{g.title}</h3>
                  {UK_TITLES[g.slug] && <p lang="uk" className="text-sm text-legal">{UK_TITLES[g.slug]}</p>}
                  <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted">{g.summary}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <StatusBadge status={g.verificationStatus} />
                    <ArrowRight size={16} className="text-muted" aria-hidden />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {ukResources.length > 0 && (
          <section aria-labelledby="ua-res">
            <h2 id="ua-res" className="text-2xl font-semibold">Official Ukrainian-language resources · <span lang="uk">Офіційні ресурси українською</span></h2>
            <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
              {ukResources.map((s) => (
                <li key={s.url} className="p-4">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-legal hover:underline">
                    {s.title} <ExternalLink size={14} aria-hidden />
                  </a>
                  <p className="text-xs text-muted">{s.publisher}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {places.length > 0 && (
          <section aria-labelledby="ua-places">
            <h2 id="ua-places" className="text-2xl font-semibold">Where to get help in Carinthia · <span lang="uk">Де отримати допомогу</span></h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {places.map((p) => (
                <li key={p.slug} className="rounded-2xl border border-line bg-surface p-4">
                  <p className="font-semibold">{p.name}</p>
                  {p.address && <p className="text-sm text-muted">{p.address}</p>}
                  <Link href={`/places#${p.slug}`} className="mt-2 inline-block text-sm font-semibold text-legal hover:underline">Details →</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}

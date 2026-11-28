import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { evaluateBenefit } from "@/lib/benefits";
import { Container, CATEGORY_LABEL, Notice, StatusBadge, btn } from "@/components/ui";
import { RelevanceBadge } from "@/components/benefit-label";

export const metadata: Metadata = { title: "Benefits & opportunities" };

const CATS = ["TAX", "WORK", "SELF_EMPLOYMENT", "FINANCIAL_SUPPORT", "DISCOUNT"];

export default async function BenefitsPage() {
  const user = await getCurrentUser();
  const [benefits, profile] = await Promise.all([
    db.benefit.findMany({ orderBy: { name: "asc" } }),
    user ? db.studentProfile.findUnique({ where: { userId: user.id } }) : null,
  ]);
  const evaluated = benefits.map((b) => ({ b, ev: evaluateBenefit(b, profile) }));
  const forYou = evaluated.filter((x) => x.ev.matched && x.ev.label !== "NOT_ELIGIBLE_CONFIRMED");

  return (
    <>
      <header className="section-banner tone-benefits">
        <Container className="py-12 sm:py-16">
          <p className="tone-eyebrow text-xs font-semibold uppercase tracking-[0.14em]">Discover</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold sm:text-5xl">Benefits &amp; opportunities you might be missing</h1>
          <p className="prose-text mt-4 text-lg text-ink/75">
            Tax refunds, social insurance refunds, telework allowances, grants, support funds and student discounts in Austria. We explain the conditions and link the
            official application — the responsible authority always makes the final decision.
          </p>
        </Container>
      </header>

      <Container className="space-y-12 py-10">
        {!user || !profile ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
            <p className="text-sm">
              <strong>Personalise this page.</strong> Tell us whether you work, freelance or need financial support, and we’ll highlight what may be relevant.
            </p>
            <Link href={user ? "/onboarding" : "/register"} className={btn.primary}>
              {user ? "Complete your profile" : "Create a free account"}
            </Link>
          </div>
        ) : (
          <section aria-labelledby="for-you">
            <h2 id="for-you" className="flex items-center gap-2 text-2xl font-semibold">
              <Sparkles size={20} className="text-recommend" aria-hidden /> Potentially relevant for you
            </h2>
            <p className="mt-1 text-sm text-muted">Based on your profile. This is not an eligibility decision.</p>
            {forYou.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Nothing specific matched your profile yet — browse all opportunities below.</p>
            ) : (
              <ul className="mt-5 grid gap-4 md:grid-cols-2">
                {forYou.map(({ b, ev }) => (
                  <li key={b.slug} className="rounded-2xl border border-recommend/30 bg-surface p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <RelevanceBadge label={ev.label} />
                      {b.isDemo && <span className="text-xs font-bold text-demo">DEMO DATA</span>}
                    </div>
                    <h3 className="mt-3 font-sans text-lg font-semibold">{b.name}</h3>
                    <p className="mt-1 text-sm text-muted">{b.provides}</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      {ev.reasons.map((r, i) => (
                        <li key={i} className="text-recommend">→ {r}</li>
                      ))}
                    </ul>
                    <Link href={`/benefits/${b.slug}`} className={`${btn.small} mt-4`}>
                      Conditions &amp; how to apply <ArrowRight size={14} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <Notice tone="info">
          <strong>No guarantees.</strong> Whether you receive a refund, grant or allowance depends on your individual situation and the decision of the responsible
          authority. Amounts change yearly — check the year stated on each item.
        </Notice>

        {CATS.map((cat) => {
          const list = evaluated.filter((x) => x.b.category === cat);
          if (list.length === 0) return null;
          return (
            <section key={cat} aria-labelledby={`b-${cat}`}>
              <h2 id={`b-${cat}`} className="text-2xl font-semibold">{CATEGORY_LABEL[cat]}</h2>
              <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map(({ b, ev }) => (
                  <li key={b.slug}>
                    <Link href={`/benefits/${b.slug}`} className="flex h-full flex-col rounded-2xl border border-line bg-surface p-5 hover:border-ink/30">
                      <div className="flex flex-wrap gap-2">
                        {profile ? <RelevanceBadge label={ev.label} /> : <StatusBadge status={b.verificationStatus} />}
                      </div>
                      <h3 className="mt-3 font-sans text-base font-semibold">{b.name}</h3>
                      <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-muted">{b.provides}</p>
                      {b.amounts && <p className="mt-3 line-clamp-2 text-xs font-semibold text-recommend">{b.amounts}</p>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </Container>
    </>
  );
}

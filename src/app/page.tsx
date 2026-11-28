import Link from "next/link";
import { ArrowRight, BadgeCheck, Radar, MessageSquareText, GraduationCap, ListChecks, PiggyBank, Landmark } from "lucide-react";
import { db } from "@/lib/db";
import { DEMO_MODE } from "@/lib/config";
import { Container, DemoBadge, StatusBadge, btn } from "@/components/ui";

export default async function Home() {
  const [guides, counts, sources, benefitCount] = await Promise.all([
    db.guide.findMany({
      where: { category: "ADMIN", isDemo: false },
      orderBy: { title: "asc" },
      take: 6,
      select: { slug: true, title: true, summary: true, verificationStatus: true },
    }),
    db.guide.groupBy({ by: ["verificationStatus"], _count: true, where: { isDemo: false } }),
    db.monitoredSource.count({ where: { isDemo: false } }),
    db.benefit.count({ where: { isDemo: false } }),
  ]);
  const verified = counts.find((c) => c.verificationStatus === "VERIFIED")?._count ?? 0;
  const totalGuides = counts.reduce((s, c) => s + c._count, 0);

  return (
    <>
      {/* Hero */}
      <section className="border-b border-line">
        <Container className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rise">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> For international students already living in Austria · starting in Klagenfurt
            </p>
            <h1 className="text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.6rem]">
              Everything you need to navigate student life in Austria.
            </h1>
            <p className="prose-text mt-6 text-lg text-muted">
              Manage your university progress, understand Austrian bureaucracy, discover financial benefits, and get reliable answers in one place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className={btn.primary}>
                Get started with your university email <ArrowRight size={16} aria-hidden />
              </Link>
              {DEMO_MODE && (
                <Link href="/login?demo=1" className={btn.secondary}>
                  Explore the demo account
                </Link>
              )}
            </div>
            <p className="mt-4 text-xs text-muted">Free · no university password ever required · every rule linked to its official source</p>
          </div>

          {/* Dashboard preview */}
          <div className="rise rounded-3xl border border-line bg-surface p-5 shadow-[0_1px_0_var(--line),0_20px_40px_-24px_rgba(0,0,0,0.25)]" aria-label="Example dashboard preview">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Your semester at a glance</p>
              <DemoBadge label="EXAMPLE" />
            </div>
            <div className="mt-5 grid grid-cols-[auto_1fr] items-center gap-5">
              <svg width="108" height="108" viewBox="0 0 36 36" role="img" aria-label="62 of 120 ECTS completed">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--surface-2)" strokeWidth="3.5" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--accent)" strokeWidth="3.5" strokeDasharray={`${(62 / 120) * 97.4} 97.4`} strokeLinecap="round" transform="rotate(-90 18 18)" />
                <text x="18" y="17.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--ink)">62</text>
                <text x="18" y="23.5" textAnchor="middle" fontSize="3.4" fill="var(--muted)">of 120 ECTS</text>
              </svg>
              <ul className="space-y-2.5 text-sm">
                <li className="flex justify-between gap-2"><span className="text-muted">This academic year</span><span className="font-semibold">18 ECTS</span></li>
                <li className="flex justify-between gap-2"><span className="text-muted">In progress</span><span className="font-semibold">24 ECTS</span></li>
                <li className="flex justify-between gap-2"><span className="text-muted">Weighted average</span><span className="font-semibold">2.1</span></li>
              </ul>
            </div>
            <div className="mt-6 space-y-2">
              {[
                { t: "Residence permit renewal", d: "Prepare documents before expiry", c: "bg-legal-soft text-legal", k: "Legal" },
                { t: "Re-register for summer semester", d: "University deadline", c: "bg-uni-soft text-uni", k: "University" },
                { t: "Arbeitnehmerveranlagung", d: "You may get money back — check conditions", c: "bg-recommend-soft text-recommend", k: "Opportunity" },
              ].map((x) => (
                <div key={x.t} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-semibold">{x.t}</p>
                    <p className="text-xs text-muted">{x.d}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${x.c}`}>{x.k}</span>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Demo video: what the site is for, told by Starty (recorded on DEMO DATA) */}
      <section aria-labelledby="demo-video-title" className="border-b border-line">
        <Container className="py-14 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Watch the demo</p>
          <h2 id="demo-video-title" className="mt-2 text-3xl font-semibold">See AustriaStart in 90 seconds</h2>
          <p className="prose-text mt-3 max-w-2xl text-muted">Starty, our assistant, shows what the site does: guides with deadlines, your checklist, questions by voice and a letter that turns into a to-do.</p>
          <div className="mt-8 overflow-hidden rounded-3xl border border-line bg-[#16181b] shadow-[0_30px_70px_-30px_rgba(27,29,31,0.6)]">
            <video
              className="block aspect-video w-full"
              controls
              playsInline
              preload="metadata"
              poster="/video/austriastart-demo-poster.jpg"
              aria-label="AustriaStart demo video, 90 seconds, narrated by Starty, with burned-in English subtitles"
            >
              <source src="/video/austriastart-demo.mp4" type="video/mp4" />
              Your browser can’t play this video. <a href="/video/austriastart-demo.mp4">Download it (MP4, 8 MB)</a>.
            </video>
          </div>
          <p className="mt-3 text-xs text-muted">Recorded on the live site with DEMO DATA (a fictional student, Sofia). Narration voice generated with ElevenLabs.</p>
        </Container>
      </section>

      {/* Features */}
      <section>
        <Container className="py-16">
          <h2 className="max-w-2xl text-3xl font-semibold">One place for the things nobody explains after you arrive.</h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { I: GraduationCap, t: "Academic dashboard", d: "ECTS per semester and academic year, grades, courses in progress — imported from your transcript or entered manually." },
              { I: ListChecks, t: "Personal checklist", d: "Tasks generated from your situation: Meldezettel, insurance, permit renewal, re-registration — with the right kind of deadline." },
              { I: Landmark, t: "After Arrival guides", d: "Step-by-step procedures, required documents, where to apply, and “How much time do you have?” for each." },
              { I: PiggyBank, t: "Benefits you might be missing", d: "Tax refunds, social insurance refunds, grants, telework allowances and student discounts — matched to your profile." },
              { I: MessageSquareText, t: "AI administrative assistant", d: "Ask in your own words. Answers come first, with the official sources and their verification status." },
              { I: Radar, t: "Official-source monitoring", d: "We watch official pages for changes. Editors review every change before guidance is updated." },
            ].map((f) => (
              <div key={f.t} className="border-t border-line pt-5">
                <f.I size={22} className="text-accent" aria-hidden />
                <h3 className="mt-3 text-lg font-semibold">{f.t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.d}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Popular guides */}
      <section className="border-y border-line bg-surface">
        <Container className="py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">After Arrival</p>
              <h2 className="mt-2 text-3xl font-semibold">Popular administrative guides</h2>
            </div>
            <Link href="/guides" className={btn.secondary}>
              All guides <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <ul className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((g) => (
              <li key={g.slug} className="bg-surface">
                <Link href={`/guides/${g.slug}`} className="block h-full p-5 hover:bg-paper">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-sans text-base font-semibold">{g.title}</h3>
                    <ArrowRight size={16} className="mt-1 shrink-0 text-muted" aria-hidden />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-muted">{g.summary}</p>
                  <div className="mt-3">
                    <StatusBadge status={g.verificationStatus} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Benefits + assistant */}
      <section>
        <Container className="grid gap-6 py-16 lg:grid-cols-2">
          <div className="rounded-3xl bg-recommend-soft p-7 sm:p-9">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-recommend">Benefits &amp; opportunities</p>
            <h2 className="mt-2 text-2xl font-semibold">Worked a student job last year? You might get money back.</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/80">
              Many students never file an <em>Arbeitnehmerveranlagung</em>. AustriaStart explains the employee tax assessment, social insurance refunds, grants and
              discounts — and shows which may be relevant for you, without promising outcomes.
            </p>
            <p className="mt-4 text-sm font-semibold">{benefitCount} opportunities documented</p>
            <Link href="/benefits" className={`${btn.primary} mt-6`}>
              Discover benefits <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <div className="rounded-3xl border border-line bg-surface p-7 sm:p-9">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">AI assistant</p>
            <h2 className="mt-2 text-2xl font-semibold">Ask like you would ask a friend who knows the system.</h2>
            <div className="mt-5 space-y-3 text-sm">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-4 py-2.5 text-paper">How can I renew my student residence permit?</p>
              <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-line bg-paper px-4 py-3">
                <p className="font-semibold">Direct answer</p>
                <p className="mt-1 text-muted">Apply for the extension before your current permit expires, with proof of study success and your other documents… </p>
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-legal">
                  <BadgeCheck size={13} aria-hidden /> Official sources attached
                </p>
              </div>
            </div>
            <Link href="/assistant" className={`${btn.secondary} mt-6`}>
              Open the assistant <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </Container>
      </section>

      {/* Verification */}
      <section className="border-y border-line bg-ink text-paper">
        <Container className="grid gap-10 py-16 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Official information, verified</p>
            <h2 className="mt-2 max-w-2xl text-3xl font-semibold">Every rule, deadline and amount is traceable to an official source.</h2>
            <p className="prose-text mt-4 text-paper/75">
              Each guide shows its sources, when they were last checked and a verification status. When an official page changes, our monitoring flags it and an editor
              reviews the change before anything is published. Legal changes are never published automatically.
            </p>
            <Link href="/sources" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-paper underline underline-offset-4">
              How we verify information <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <dl className="grid grid-cols-3 gap-6 self-center lg:grid-cols-1">
            <div>
              <dt className="text-xs text-paper/60">Guides verified</dt>
              <dd className="font-display text-3xl font-semibold">{verified}/{totalGuides}</dd>
            </div>
            <div>
              <dt className="text-xs text-paper/60">Official sources monitored</dt>
              <dd className="font-display text-3xl font-semibold">{sources}</dd>
            </div>
            <div>
              <dt className="text-xs text-paper/60">Auto-published legal changes</dt>
              <dd className="font-display text-3xl font-semibold">0</dd>
            </div>
          </dl>
        </Container>
      </section>

      {/* Ukraine */}
      <section>
        <Container className="py-16">
          <div className="grid gap-6 overflow-hidden rounded-3xl border border-line bg-surface sm:grid-cols-[12px_1fr]">
            <div className="hidden sm:block" style={{ background: "linear-gradient(#0057B7 50%, #FFD700 50%)" }} aria-hidden />
            <div className="p-7 sm:p-9">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-legal">For Ukrainians</p>
              <h2 className="mt-2 text-2xl font-semibold">
                A dedicated section for Ukrainian newcomers · <span lang="uk">Розділ для українців</span>
              </h2>
              <p className="prose-text mt-3 text-sm text-muted">
                Temporary protection, registration, healthcare, accommodation support, work and education — with official Ukrainian-language resources where they exist.
                Situations differ, so we separate official requirements from practical advice.
              </p>
              <Link href="/ukraine" className={`${btn.secondary} mt-6`}>
                Open the Ukrainian section <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

/* Seeds AustriaStart from the sourced research files in docs/research/data
 * plus clearly labelled DEMO DATA (demo accounts, demo courses, demo monitoring).
 * Run: npm run db:seed  (idempotent — safe to re-run) */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { demoCourses } from "../src/lib/demo-data";
import { resetDemoMonitoring } from "../src/lib/demo-setup";
import { DEMO_ACCOUNTS, demoSeedPassword, shouldSeedDemo } from "../src/lib/demo-accounts";
import { generateChecklist } from "../src/lib/checklist";

const db = new PrismaClient();
const DATA = path.join(process.cwd(), "docs", "research", "data");

type Src = { url: string; title: string; publisher: string; accessed?: string };

function load<T>(file: string): T[] {
  const p = path.join(DATA, file);
  if (!existsSync(p)) {
    console.warn(`  ! ${file} not found — skipped`);
    return [];
  }
  const raw = JSON.parse(readFileSync(p, "utf8"));
  return Array.isArray(raw) ? raw : [raw];
}

const j = (v: unknown, fallback: unknown = []) => JSON.stringify(v ?? fallback);

function lastVerified(status: string, sources: Src[] | undefined): Date | null {
  if (status !== "VERIFIED" || !sources?.length) return null;
  const dates = sources.map((s) => s.accessed).filter(Boolean).map((d) => new Date(d!)).filter((d) => !Number.isNaN(d.getTime()));
  return dates.length ? new Date(Math.max(...dates.map((d) => d.getTime()))) : null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = Record<string, any>;

async function seedGuides() {
  const guides = [
    ...load<Any>("guides-legal.json"),
    ...load<Any>("guides-employment.json"),
    ...load<Any>("guides-university-everyday.json"),
  ];
  const seen = new Set<string>();
  for (const g of guides) {
    if (!g.slug || seen.has(g.slug)) continue;
    seen.add(g.slug);
    const status = g.verificationStatus ?? "NEEDS_VERIFICATION";
    const data = {
      title: g.title,
      category: g.category,
      summary: g.summary ?? "",
      whoNeedsIt: g.whoNeedsIt ?? "",
      audience: j(g.audience, ["ALL"]),
      whenToComplete: g.whenToComplete ?? "",
      steps: j(g.steps),
      documents: j(g.documents),
      whereToApply: g.whereToApply ?? null,
      costs: g.costs ?? null,
      processingTime: g.processingTime ?? null,
      deadlines: j(g.deadlines),
      conditions: j(g.conditions),
      commonMistakes: j(g.commonMistakes),
      relatedSlugs: j(g.relatedSlugs),
      sources: j(g.sources),
      verificationStatus: status,
      lastVerifiedAt: lastVerified(status, g.sources),
      isDemo: false,
    };
    await db.guide.upsert({ where: { slug: g.slug }, create: { slug: g.slug, ...data }, update: data });
  }
  console.log(`  guides: ${seen.size}`);
}

async function seedDocuments() {
  const docs = load<Any>("documents.json");
  for (const d of docs) {
    const status = d.verificationStatus ?? "NEEDS_VERIFICATION";
    const data = {
      name: d.name,
      whatItIs: d.whatItIs ?? "",
      whyNeeded: d.whyNeeded ?? "",
      whoNeedsIt: d.whoNeedsIt ?? "",
      whenRequired: d.whenRequired ?? "",
      whereToObtain: d.whereToObtain ?? "",
      howToComplete: d.howToComplete ?? "",
      howToSubmit: d.howToSubmit ?? "",
      supportingDocuments: j(d.supportingDocuments),
      costs: d.costs ?? null,
      processingTime: d.processingTime ?? null,
      authority: d.authority ?? null,
      deadlines: j(d.deadlines),
      sources: j(d.sources),
      relatedGuideSlugs: j(d.relatedGuideSlugs),
      verificationStatus: status,
      lastVerifiedAt: lastVerified(status, d.sources),
    };
    await db.document.upsert({ where: { slug: d.slug }, create: { slug: d.slug, ...data }, update: data });
  }
  console.log(`  documents: ${docs.length}`);
}

async function seedBenefits() {
  const list = load<Any>("benefits.json");
  for (const b of list) {
    const status = b.verificationStatus ?? "NEEDS_VERIFICATION";
    const data = {
      name: b.name,
      category: b.category,
      provides: b.provides ?? "",
      whoMayQualify: b.whoMayQualify ?? "",
      conditions: j(b.conditions),
      amounts: b.amounts ?? null,
      howToApply: b.howToApply ?? "",
      documents: j(b.documents),
      deadlines: j(b.deadlines),
      triggers: j(b.triggers, {}),
      exclusions: j(b.exclusions),
      sources: j(b.sources),
      verificationStatus: status,
      lastVerifiedAt: lastVerified(status, b.sources),
    };
    await db.benefit.upsert({ where: { slug: b.slug }, create: { slug: b.slug, ...data }, update: data });
  }
  console.log(`  benefits: ${list.length}`);
}

async function seedPlaces() {
  const list = load<Any>("places.json");
  for (const p of list) {
    const status = p.verificationStatus ?? "NEEDS_VERIFICATION";
    const data = {
      name: p.name,
      category: p.category,
      address: p.address ?? null,
      phone: p.phone ?? null,
      email: p.email ?? null,
      website: p.website ?? null,
      openingHours: p.openingHours ?? null,
      services: j(p.services),
      relevantFor: j(p.relevantFor, ["ALL"]),
      sourceUrl: p.sourceUrl ?? null,
      verificationStatus: status,
      lastVerifiedAt: status === "VERIFIED" && p.accessed ? new Date(p.accessed) : null,
    };
    await db.place.upsert({ where: { slug: p.slug }, create: { slug: p.slug, ...data }, update: data });
  }
  console.log(`  places: ${list.length}`);
}

async function seedUniversity() {
  const [u] = load<Any>("university.json");
  const info = u?.university ?? { name: "University of Klagenfurt", shortName: "AAU", city: "Klagenfurt", website: "https://www.aau.at", studentEmailDomains: [] };
  const options: Any[] = u?.integrationOptions ?? [];
  const verifiedOfficial = options.find((o) => o.status === "VERIFIED" && /api|sso|saml|edugain/i.test(o.name ?? ""));
  const notes = options.length
    ? options.map((o) => `${o.name}: ${o.status}`).join(" · ")
    : "No authorised data-sharing interface is available to AustriaStart.";
  const data = {
    name: info.name,
    shortName: info.shortName ?? "AAU",
    city: info.city ?? "Klagenfurt",
    region: "Carinthia",
    website: info.website ?? null,
    studentEmailDomains: j(info.studentEmailDomains ?? []),
    portalName: info.portalName ?? null,
    portalUrl: info.portalUrl ?? null,
    // Even a technically available SSO is not usable without the university's authorisation.
    integrationStatus: "NOT_AVAILABLE",
    integrationNotes: `No integration between AustriaStart and ${info.shortName ?? "the university"} has been authorised, so direct sync is disabled. Research findings — ${notes}${verifiedOfficial ? " (an official route exists but requires the university's approval)" : ""}.`,
    sources: j(info.sources ?? []),
  };
  const uni = await db.university.upsert({ where: { slug: "aau" }, create: { slug: "aau", ...data }, update: data });
  for (const p of (u?.sampleProgrammes ?? []) as Any[]) {
    const existing = await db.program.findFirst({ where: { universityId: uni.id, name: p.name } });
    const pd = { name: p.name, degree: p.degree ?? "", ectsTotal: p.ects ?? null, semesters: p.semesters ?? null, sourceUrl: p.sourceUrl ?? null };
    if (existing) await db.program.update({ where: { id: existing.id }, data: pd });
    else await db.program.create({ data: { universityId: uni.id, ...pd } });
  }
  console.log(`  university: ${uni.name}, domains ${data.studentEmailDomains}, programmes ${(u?.sampleProgrammes ?? []).length}`);
  return uni;
}

const MONITOR_DOMAINS = /(^|\.)((gv\.at)|ams\.at|gesundheitskasse\.at|sozialversicherung\.at|oead\.at|stipendium\.at|arbeiterkammer\.at|svs\.at|aau\.at|klagenfurt\.at|integrationsfonds\.at|usp\.gv\.at)$/;

async function seedMonitoredSources() {
  // Register the official pages that VERIFIED guides, documents and benefits rely on.
  const byUrl = new Map<string, { name: string; org: string; linked: { type: string; slug: string }[]; category: string }>();
  const add = (type: string, slug: string, category: string, sources: Src[]) => {
    for (const s of sources) {
      try {
        const u = new URL(s.url);
        if (u.protocol !== "https:" || !MONITOR_DOMAINS.test(u.hostname) || /\.pdf$/i.test(u.pathname)) continue;
        const e = byUrl.get(s.url) ?? { name: s.title, org: s.publisher, linked: [], category };
        if (!e.linked.some((l) => l.type === type && l.slug === slug)) e.linked.push({ type, slug });
        byUrl.set(s.url, e);
      } catch {
        /* skip invalid URL */
      }
    }
  };
  for (const g of await db.guide.findMany({ where: { isDemo: false, verificationStatus: "VERIFIED" } })) add("GUIDE", g.slug, g.category === "UKRAINE" ? "Ukrainian section" : g.category === "ADMIN" ? "Residence & administration" : g.category === "EMPLOYMENT" ? "Employment & tax" : "University & everyday", JSON.parse(g.sources));
  for (const d of await db.document.findMany({ where: { verificationStatus: "VERIFIED" } })) add("DOCUMENT", d.slug, "Documents", JSON.parse(d.sources));
  for (const b of await db.benefit.findMany({ where: { verificationStatus: "VERIFIED" } })) add("BENEFIT", b.slug, "Benefits & financial thresholds", JSON.parse(b.sources));

  // Prefer the sources most content depends on.
  const top = [...byUrl.entries()].sort((a, b) => b[1].linked.length - a[1].linked.length).slice(0, 25);
  for (const [url, e] of top) {
    await db.monitoredSource.upsert({
      where: { url },
      create: { url, name: e.name.slice(0, 120), organization: e.org.slice(0, 120), category: e.category, linkedContent: JSON.stringify(e.linked) },
      update: { linkedContent: JSON.stringify(e.linked) },
    });
  }
  console.log(`  monitored sources: ${top.length}`);
}

async function seedDemo(universityId: string) {
  const seedPw = demoSeedPassword(process.env);
  if (seedPw.generated) console.log("  SEED_DEMO_PASSWORD is empty: demo accounts got a random password (use the demo buttons on /login).");
  const password = await bcrypt.hash(seedPw.password, 12);
  const programs = await db.program.findMany({ where: { universityId } });
  const master = programs.find((p) => /master|msc/i.test(`${p.degree} ${p.name}`) && p.ectsTotal === 120) ?? programs[0];
  const bachelor = programs.find((p) => /bachelor|bsc|ba\b/i.test(`${p.degree} ${p.name}`)) ?? programs[0];

  const accounts = [
    {
      ...DEMO_ACCOUNTS.student,
      role: "STUDENT",
      profile: {
        citizenshipGroup: "THIRD_COUNTRY",
        residenceStatus: "STUDENT_PERMIT",
        permitExpiry: new Date("2027-02-15T00:00:00Z"),
        arrivedAt: new Date("2024-09-25T00:00:00Z"),
        hasMeldezettel: true,
        hasHealthInsurance: true,
        hasBankAccount: true,
        employment: "PART_TIME",
        currentSemester: 5,
        studyStart: "2024W",
        programId: master?.id ?? null,
      },
      courses: true,
    },
    {
      ...DEMO_ACCOUNTS.ukraine,
      role: "STUDENT",
      profile: {
        citizenshipGroup: "UKRAINE",
        residenceStatus: "TEMPORARY_PROTECTION",
        // Demo date: moved in two days before "today" in the demo (2026-11-27), so the legal 3-day window is visible.
        arrivedAt: new Date(Date.now() - 2 * 86400000),
        hasMeldezettel: false,
        hasHealthInsurance: false,
        hasBankAccount: false,
        employment: "NONE",
        financialDifficulty: true,
        currentSemester: 1,
        studyStart: "2026W",
        programId: bachelor?.id ?? null,
      },
      courses: false,
    },
    { ...DEMO_ACCOUNTS.admin, role: "ADMIN", profile: null, courses: false },
  ];

  for (const a of accounts) {
    const user = await db.user.upsert({
      where: { email: a.email },
      create: { email: a.email, name: a.name, role: a.role, passwordHash: password, emailVerifiedAt: new Date(), universityEmailVerified: false, isDemo: true },
      update: { name: a.name, role: a.role, passwordHash: password, isDemo: true, emailVerifiedAt: new Date() },
    });
    if (a.profile) {
      const p = { ...a.profile, universityId, city: "Klagenfurt", onboardingCompleted: true };
      await db.studentProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...p }, update: p });
      await db.course.deleteMany({ where: { userId: user.id, isDemo: true } });
      if (a.courses) await db.course.createMany({ data: demoCourses().map((c) => ({ ...c, userId: user.id })) });
      await db.universityConnection.upsert({
        where: { userId: user.id },
        create: { userId: user.id, mode: a.courses ? "DEMO" : "NOT_CONNECTED", connectedAt: a.courses ? new Date() : null },
        update: { mode: a.courses ? "DEMO" : "NOT_CONNECTED" },
      });
      await db.checklistTask.deleteMany({ where: { userId: user.id } });
      await generateChecklist(user.id, db);
    }
  }
  await resetDemoMonitoring(db);
  console.log("  demo accounts, demo courses and demo monitoring source: ok (all labelled DEMO DATA)");
}

async function main() {
  console.log("Seeding AustriaStart…");
  const uni = await seedUniversity();
  await seedGuides();
  await seedDocuments();
  await seedBenefits();
  await seedPlaces();
  await seedMonitoredSources();
  if (shouldSeedDemo(process.env)) {
    await seedDemo(uni.id);
  } else {
    // Demo accounts have a shared password and the demo tools are disabled: never create them outside demo mode.
    console.log("  DEMO_MODE is not \"true\": skipping demo accounts and DEMO DATA.");
  }
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

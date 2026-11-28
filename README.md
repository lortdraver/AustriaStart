# AustriaStart

**Your personal guide to student life in Austria.** A platform for international students who have *already arrived* in Austria, starting with Klagenfurt, Carinthia and the University of Klagenfurt (AAU). It combines academic progress, administrative guidance, financial opportunities and AI-assisted verification of official information.

> Hackathon build. It works end to end. Everything that is simulated is labelled **DEMO DATA**. See [What is real and what is simulated](#what-is-real-and-what-is-simulated).

## Features

| Area | What it does |
|---|---|
| Student accounts | Registration restricted to the verified AAU student domain (`@edu.aau.at`), email verification, onboarding, profile, data export and account deletion |
| Academic dashboard and ECTS tracker | ECTS per semester and per academic year, recognised credits, credits in progress, weighted grade average (Austrian 1–5 scale), courses, a study-success information panel that never gives a pass/fail verdict |
| Connect your university account | An honest status page (no authorised AAU integration exists), transcript PDF upload with optional AI extraction that you review before import, manual entry, demo data |
| Personal checklist | Generated from the profile; tasks carry their deadline type (legal / university / recommended / processing), due dates only from verified rules; mark done, reopen, add notes, regenerate |
| After Arrival guides | 45 guides: administration, university, employment, everyday life and the Ukrainian section. Each has a "How much time do you have?" block, steps, documents, where to apply, verified costs and times, sources and the last-verified date |
| Documents database | 12 documents, searchable, with deadlines, authority and sources |
| Benefits and opportunities | 14 items (Arbeitnehmerveranlagung, SV-Rückerstattung, Telearbeitspauschale, Studienbeihilfe, AMS UGP and more), personalised as *Potentially relevant*, *Check eligibility*, *Not eligible based on confirmed information* or *Needs verification* |
| For Ukrainians | A dedicated bilingual (EN/UK) section with 8 guides, official resources, local help points and personalised tasks |
| Useful Places | 19 Klagenfurt and Carinthia offices. Contact details appear only when found on an official page |
| Global search | Across guides, documents, benefits and places, with synonyms and German terms |
| AI assistant | Natural-language Q&A, retrieval-augmented over the knowledge base, uses the student's profile and ECTS data, gives the answer first, cites sources with verification status. Falls back to retrieval-only without an API key |
| Source monitoring | Registry of 25 official pages, SSRF-safe fetching, normalised snapshots, diffs, a material/minor classification, AI change analysis with proposed edits |
| Admin | Role-protected pages: detected changes (diff, analysis, approve / reject / request verification), sources, content verification and editing, flagged AI answers, revision history and audit log, demo tools |

## Tech stack

- **Next.js 16.4** (App Router, server components, server actions) + **React 19** + **TypeScript**
- **Tailwind CSS 4** with a design-token system (`src/app/globals.css`), light and dark themes
- **Prisma 6**: SQLite locally, PostgreSQL (e.g. Neon) in production
- **AI provider** for the assistant, change analysis and transcript extraction: **Google Gemini** (`@google/genai`, default model `gemini-3.8-flash`, free tier available) or the **Claude API** (`@anthropic-ai/sdk`, model `claude-opus-5-5`). `src/lib/ai.ts` picks one from the environment.
- Own session auth: bcrypt password hashes, random session tokens stored as SHA-256 hashes, httpOnly cookies
- Tests: Node test runner (unit) and Playwright (end to end, desktop and 360px mobile)

## Local development

Requirements: Node.js 20.9 or newer, npm.

```bash
npm install                 # also runs prisma generate
cp .env.example .env        # Windows: copy .env.example .env
npm run setup               # create the SQLite DB and seed research content + DEMO DATA
npm run dev                 # http://localhost:3000
```

Demo accounts (with `DEMO_MODE="true"`): use the buttons on `/login`. They sign you in as a fictional student (Sofia), a fictional Ukrainian newcomer (Olena) or a demo administrator. The demo password for direct sign-in is the `SEED_DEMO_PASSWORD` you set in `.env` (there is no default: if it is empty the seed sets a random password, and the demo buttons still work). The seed creates demo accounts only when `DEMO_MODE="true"`, and demo accounts cannot sign in while demo mode is off. The emails use the reserved `.invalid` domain.

Useful scripts:

| Script | Purpose |
|---|---|
| `npm run db:seed` | Re-import `docs/research/data/*.json` and reset the demo accounts (idempotent) |
| `npm run db:reset` | Wipe the database and seed again |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run test:unit` | Unit tests |
| `npm run build && npm run test:e2e` | Playwright end-to-end tests (start their own server on port 3100) |
| `npx tsx scripts/check-data.ts` | Integrity check of the seeded content |

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | `file:./dev.db` (SQLite) or a PostgreSQL URL (Neon: the pooled connection string). The Prisma provider follows it automatically (`scripts/prisma-provider.mjs`) |
| `DIRECT_URL` | no | PostgreSQL only: the non-pooled connection (Neon: "direct") used for `prisma db push` |
| `APP_URL` | yes | Public base URL, used in verification links |
| `DEMO_ADMIN_LOGIN` | no | `"true"` shows the *Enter as demo admin* button in a production build. Off by default in production, so a public demo does not let everyone approve content changes |
| `DEMO_MODE` | no | `"true"` enables demo logins, the development mailbox (`/dev-mailbox`) and demo tools. **Leave unset in production.** |
| `AI_PROVIDER` | no | `gemini` or `anthropic`. Empty means automatic: Gemini if `GEMINI_API_KEY` is set, else Anthropic if `ANTHROPIC_API_KEY` is set |
| `GEMINI_API_KEY` | no | Turns on AI answers, AI change analysis and transcript extraction through Google Gemini. Free key at aistudio.google.com |
| `GEMINI_MODEL` | no | Overrides the Gemini model (default `gemini-3.8-flash`) |
| `ANTHROPIC_API_KEY` | no | The same features through Claude (paid). Without any AI key the assistant runs in retrieval-only mode and change analysis is heuristic, both labelled in the UI |
| `ANTHROPIC_MODEL` | no | Overrides the Claude model (default `claude-opus-5-5`) |

> **Gemini free tier:** Google may use prompts and responses from the free tier to improve its products. Use it for the hackathon demo with **DEMO DATA only** (demo accounts, demo transcripts). Do not enter real personal data or real transcripts. For real users, use a paid tier or another provider and update the privacy notice.
| `SEED_DEMO_PASSWORD` | no | Password for direct sign-in to the seeded demo accounts (at least 10 characters; empty = random) |

Secrets live only in environment variables; `.env*` is git-ignored.

## Database

The schema is in `prisma/schema.prisma`: users, sessions, email tokens, universities, programmes, student profiles, university connections, courses, transcript uploads, checklist tasks, guides, documents, benefits, places, content revisions, conversations, messages, monitored sources, snapshots, detected changes and audit logs. List fields are stored as JSON strings so the same schema runs on SQLite and PostgreSQL. Demo records carry `isDemo = true`.

Content comes from `docs/research/data/*.json`. The research agents produced these files from official pages fetched on 2026-11-27. Every item has sources and a verification status, and open questions are listed in `docs/research/*/README.md`.

## Deployment (e.g. Vercel + Neon)

1. Create a PostgreSQL database (e.g. Neon) and set `DATABASE_URL` (pooled) and `DIRECT_URL` (direct). The npm scripts switch the Prisma provider to PostgreSQL by themselves when `DATABASE_URL` is a `postgres://` URL.
2. Uploaded letters and transcripts: on Vercel they go to the instance temp folder (ephemeral, enough for a demo). Use object storage (e.g. Vercel Blob) for real users.
3. Set `APP_URL` and, optionally, an AI key (`GEMINI_API_KEY` or `ANTHROPIC_API_KEY`). Do **not** set `DEMO_MODE` on a public deployment.
4. Run `npx prisma db push && npm run db:seed` once against the production database. The seed creates demo accounts; delete them, or use them only behind `DEMO_MODE`.
5. Deploy (`npm run build`).
6. Before going public:
   - Replace the development outbox in `src/lib/email.ts` with a real email provider.
   - Move transcript storage from the local `storage/` folder to private object storage (serverless file systems are ephemeral).
   - Replace the in-memory rate limiter with a shared store.
   - Schedule source checks (e.g. a cron job that calls `checkSource` for active sources).

## Architecture

```
src/
  app/                     routes (server components) + server actions in app/actions
    guides, documents, benefits, ukraine, places, search, sources   public knowledge base
    register, login, verify, onboarding, dashboard/*, assistant     student area (requireUser)
    admin/*                                                          admin area (requireAdmin)
  lib/
    auth.ts        sessions, password hashing, role guards, rate limiting
    search.ts      corpus + ranking (also the retrieval step for the assistant)
    assistant.ts   RAG prompt, profile context, citations, retrieval-only fallback
    monitor*.ts    SSRF-safe fetch, HTML normalisation, diff, significance, AI analysis, approval
    checklist.ts   profile → tasks, deadlines only from verified guide data
    benefits.ts    relevance labels (never an eligibility decision)
    academic.ts    ECTS / academic-year calculations
  components/      design system (ui.tsx), content blocks, charts, forms
prisma/            schema + seed
docs/research/     sourced research data (JSON) + open questions
.claude/agents/    the specialised agent team used to build and maintain this
```

## What is real and what is simulated

| Real | Simulated (labelled DEMO DATA) | Not built |
|---|---|---|
| Registration, email-domain check, verification flow | Demo student, Ukrainian and admin accounts | A direct AAU integration: none is authorised, and the "Connect via university login" button stays disabled |
| All guides, documents, benefits and places with official sources | Demo academic records (course titles end in "(demo)") | A real email provider (the demo uses a development outbox) |
| Checklist, ECTS calculations, benefit matching | The monitoring demo: a simulated page on a `.invalid` domain and a simulated guide | Government integrations of any kind |
| Source fetching and diffing of real official pages ("Check now") | | Automatic eligibility decisions (by design) |
| AI assistant and analysis (with an API key) | | Community features (out of scope by design) |

AustriaStart provides information, not legal advice. Authorities and universities make all decisions.

## More

- Hackathon demo script: [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- Test results: [`docs/qa/TEST_RESULTS.md`](docs/qa/TEST_RESULTS.md)
- University integration assessment: [`docs/specs/university/integration-assessment.md`](docs/specs/university/integration-assessment.md)
- Work log and open issues: [`docs/WORKLOG.md`](docs/WORKLOG.md)

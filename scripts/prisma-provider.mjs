// Picks the Prisma datasource provider from DATABASE_URL before `prisma generate` / `db push`:
// SQLite locally (file:...), PostgreSQL in production (postgres:// or postgresql://, e.g. Neon).
// The schema is otherwise identical for both. With PostgreSQL, DIRECT_URL (Neon's non-pooled
// connection) is used for schema changes when it is set. Reads .env if the variable is not set.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const SCHEMA = "prisma/schema.prisma";

function fromDotEnv(name) {
  if (!existsSync(".env")) return undefined;
  const m = readFileSync(".env", "utf8").match(new RegExp(`^${name}\\s*=\\s*"?([^"\\r\\n]*)"?`, "m"));
  return m?.[1];
}

const url = process.env.DATABASE_URL ?? fromDotEnv("DATABASE_URL") ?? "";
const directUrl = process.env.DIRECT_URL ?? fromDotEnv("DIRECT_URL");
const postgres = /^postgres(ql)?:\/\//.test(url);

const datasource = postgres
  ? `datasource db {\n  provider = "postgresql"\n  url      = env("DATABASE_URL")${directUrl ? '\n  directUrl = env("DIRECT_URL")' : ""}\n}`
  : `datasource db {\n  provider = "sqlite"\n  url      = env("DATABASE_URL")\n}`;

const raw = readFileSync(SCHEMA, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
const next = raw.replace(/datasource db \{[\s\S]*?\r?\n\}/, datasource.replace(/\n/g, eol));
if (next !== raw) writeFileSync(SCHEMA, next);
console.log(`prisma provider: ${postgres ? "postgresql" : "sqlite"}${postgres && directUrl ? " (with DIRECT_URL)" : ""}`);

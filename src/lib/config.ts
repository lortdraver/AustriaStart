import { PROVIDER_COMPANIES, PROVIDER_LABELS, selectProvider } from "./ai-core";

/** Opt-in: demo logins, the development mailbox and demo tools exist only when DEMO_MODE="true". */
export const DEMO_MODE = process.env.DEMO_MODE === "true";
/** The demo admin login (approves content changes) is off in production unless DEMO_ADMIN_LOGIN="true". */
export const DEMO_ADMIN_LOGIN = DEMO_MODE && (process.env.DEMO_ADMIN_LOGIN === "true" || process.env.NODE_ENV !== "production");

export const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

/** True when an AI provider (Gemini or Anthropic) is configured. */
export function aiEnabled(): boolean {
  return selectProvider(process.env) !== null;
}

/** Human-readable name of the active AI provider, e.g. "Google Gemini", or null. */
export function aiProviderLabel(): string | null {
  const p = selectProvider(process.env);
  return p ? PROVIDER_LABELS[p] : null;
}

/** Company that processes AI requests (for the privacy notice), or null. */
export function aiProcessor(): string | null {
  const p = selectProvider(process.env);
  return p ? PROVIDER_COMPANIES[p] : null;
}

/** Content not re-verified within this many days shows a freshness warning. */
export const FRESHNESS_DAYS = 180;

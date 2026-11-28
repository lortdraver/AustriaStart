// DEMO DATA — fictional people. Emails use the reserved ".invalid" TLD so they
// can never belong to a real person or receive mail.
export const DEMO_ACCOUNTS = {
  student: { email: "sofia.demo@demo.austriastart.invalid", name: "Sofia (demo student)" },
  ukraine: { email: "olena.demo@demo.austriastart.invalid", name: "Olena (demo student)" },
  admin: { email: "admin@demo.austriastart.invalid", name: "Demo administrator" },
} as const;

/**
 * Demo accounts share a documented password, so they may only sign in while DEMO_MODE="true".
 * The demo admin additionally needs demoAdminLogin (DEMO_ADMIN_LOGIN, off in production), for
 * password logins and existing sessions as well as the demo button.
 * Pure helper (no server imports) so it can be unit-tested.
 */
export function demoAccountAllowed(isDemo: boolean, demoMode: boolean, role = "STUDENT", demoAdminLogin = true): boolean {
  if (!isDemo) return true;
  return demoMode && (role !== "ADMIN" || demoAdminLogin);
}

/** Whether the seed may create demo accounts and DEMO DATA. */
export function shouldSeedDemo(env: Record<string, string | undefined>): boolean {
  return env.DEMO_MODE === "true";
}

/**
 * Password for the seeded demo accounts. There is no built-in default: SEED_DEMO_PASSWORD if set
 * (at least 10 characters), otherwise a random one nobody knows. The demo buttons on /login do not
 * need a password, so a fresh clone still gets working demo accounts after `npm run setup`.
 */
export function demoSeedPassword(
  env: Record<string, string | undefined>,
  random: () => string = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join(""),
): { password: string; generated: boolean } {
  const pw = env.SEED_DEMO_PASSWORD?.trim();
  if (!pw) return { password: random(), generated: true };
  if (pw.length < 10) throw new Error("SEED_DEMO_PASSWORD must be at least 10 characters (or leave it empty for a random one).");
  return { password: pw, generated: false };
}

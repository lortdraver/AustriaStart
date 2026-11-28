import Link from "next/link";
import { Search, Menu, LayoutDashboard, Shield } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Container, btn } from "./ui";
import { ThemeSelect } from "./theme-select";
import { AssistantWidget } from "./assistant-widget";
import { aiProviderLabel } from "@/lib/config";

const NAV = [
  { href: "/guides", label: "After Arrival" },
  { href: "/documents", label: "Documents" },
  { href: "/benefits", label: "Benefits" },
  { href: "/ukraine", label: "For Ukrainians" },
  { href: "/places", label: "Useful Places" },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="AustriaStart home">
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
        <rect width="30" height="30" rx="8" fill="var(--accent)" />
        <rect x="0" y="11" width="30" height="8" fill="var(--paper)" />
        <path d="M9 22 L15 7 L21 22" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className="font-display text-lg font-semibold tracking-tight max-[359px]:sr-only">AustriaStart</span>
    </Link>
  );
}

export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Container className="flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <ThemeSelect />
          <Link href="/search" className={`${btn.ghost} max-sm:hidden`} aria-label="Search">
            <Search size={18} aria-hidden />
          </Link>
          {user ? (
            <>
              {user.role === "ADMIN" && (
                <Link href="/admin" className={`${btn.ghost} max-sm:hidden`}>
                  <Shield size={16} aria-hidden /> Admin
                </Link>
              )}
              <Link href="/dashboard" className={`${btn.primary} !px-3.5 !py-2`} aria-label="Dashboard">
                <LayoutDashboard size={16} aria-hidden /> <span className="max-sm:hidden">Dashboard</span>
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className={`${btn.ghost} max-sm:hidden`}>
                Sign in
              </Link>
              <Link href="/register" className={`${btn.primary} whitespace-nowrap !px-3.5 !py-2`}>
                Get started
              </Link>
            </>
          )}
          <details className="relative lg:hidden">
            <summary className={`${btn.ghost} cursor-pointer list-none`} aria-label="Open menu">
              <Menu size={20} aria-hidden />
            </summary>
            <nav aria-label="Mobile" className="absolute right-0 mt-2 w-60 rounded-2xl border border-line bg-surface p-2 shadow-lg">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
                  {n.label}
                </Link>
              ))}
              <Link href="/search" className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
                Search
              </Link>
              <Link href="/sources" className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
                How we verify
              </Link>
              {!user && (
                <Link href="/login" className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
                  Sign in
                </Link>
              )}
              {user?.role === "ADMIN" && (
                <Link href="/admin" className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
                  Admin
                </Link>
              )}
            </nav>
          </details>
        </div>
      </Container>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <Container className="grid gap-8 py-10 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 text-muted">Your personal guide to student life in Austria.</p>
        </div>
        <div>
          <p className="font-semibold">Guidance</p>
          <ul className="mt-2 space-y-1.5 text-muted">
            <li><Link href="/guides" className="hover:text-ink">After Arrival guides</Link></li>
            <li><Link href="/documents" className="hover:text-ink">Documents database</Link></li>
            <li><Link href="/benefits" className="hover:text-ink">Benefits &amp; opportunities</Link></li>
            <li><Link href="/ukraine" className="hover:text-ink">For Ukrainians</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold">Trust</p>
          <ul className="mt-2 space-y-1.5 text-muted">
            <li><Link href="/sources" className="hover:text-ink">How we verify information</Link></li>
            <li><Link href="/places" className="hover:text-ink">Useful places</Link></li>
            <li><Link href="/privacy" className="hover:text-ink">Privacy</Link></li>
          </ul>
        </div>
        <div className="text-muted">
          <p className="font-semibold text-ink">Important</p>
          <p className="mt-2">
            AustriaStart provides information, not legal advice. Decisions are made by the responsible authorities and universities. Always confirm with the linked official
            source.
          </p>
        </div>
      </Container>
    </footer>
  );
}

/** Floating assistant on every page (except the full chat page), with the visitor's access state. */
export async function AssistantLauncher() {
  const user = await getCurrentUser();
  const access = !user ? "signin" : !user.emailVerifiedAt ? "verify" : "ok";
  return <AssistantWidget access={access} aiLabel={aiProviderLabel()} isDemo={Boolean(user?.isDemo)} />;
}

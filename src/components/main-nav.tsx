"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SECTIONS } from "./sections";

/** Main section links; the current section is marked with aria-current and its colour. */
export function MainNav({ variant }: { variant: "bar" | "menu" }) {
  const pathname = usePathname();
  return SECTIONS.map((s) => {
    const current = pathname === s.href || pathname.startsWith(`${s.href}/`);
    return variant === "bar" ? (
      <Link
        key={s.href}
        href={s.href}
        aria-current={current ? "page" : undefined}
        className={`nav-tone tone-${s.tone} rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-ink`}
      >
        {s.label}
      </Link>
    ) : (
      <Link
        key={s.href}
        href={s.href}
        aria-current={current ? "page" : undefined}
        className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2 ${current ? "bg-surface-2" : ""}`}
      >
        <span className={`nav-dot tone-${s.tone}`} aria-hidden />
        {s.label}
      </Link>
    );
  });
}

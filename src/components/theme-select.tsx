"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useRef } from "react";

const themeStorageKey = "austriastart-theme";

export function ThemeSelect() {
  const control = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const theme = document.documentElement.dataset.theme;
      if (control.current) control.current.checked = theme ? theme === "dark" : systemTheme.matches;
    };
    sync();
    systemTheme.addEventListener("change", sync);
    return () => systemTheme.removeEventListener("change", sync);
  }, []);

  return (
    <label className="relative inline-flex cursor-pointer items-center">
      <input
        ref={control}
        type="checkbox"
        role="switch"
        aria-label="Dark theme"
        className="peer sr-only"
        onChange={(event) => {
          const theme = event.currentTarget.checked ? "dark" : "light";
          document.documentElement.dataset.theme = theme;
          try {
            localStorage.setItem(themeStorageKey, theme);
          } catch {
            // The theme still applies when browser storage is unavailable.
          }
        }}
      />
      <span aria-hidden className="flex h-8 w-14 items-center justify-between rounded-full border border-line bg-surface-2 px-2 text-muted peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-legal">
        <Sun size={12} />
        <Moon size={12} />
      </span>
      <span aria-hidden className="pointer-events-none absolute left-1 size-6 rounded-full border border-line bg-surface shadow-sm transition-transform peer-checked:translate-x-6 motion-reduce:transition-none" />
    </label>
  );
}

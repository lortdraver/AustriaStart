"use client";

import { useEffect, useRef } from "react";

export const themeStorageKey = "austriastart-theme";

export function ThemeSelect() {
  const select = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (select.current) select.current.value = document.documentElement.dataset.theme ?? "system";
  }, []);

  return (
    <select
      ref={select}
      aria-label="Site theme"
      defaultValue="system"
      className="max-w-full rounded-full border border-line bg-surface px-2 py-1.5 text-sm text-ink"
      onChange={(event) => {
        const theme = event.currentTarget.value;
        if (theme === "system") delete document.documentElement.dataset.theme;
        else document.documentElement.dataset.theme = theme;

        try {
          if (theme === "system") localStorage.removeItem(themeStorageKey);
          else localStorage.setItem(themeStorageKey, theme);
        } catch {
          // The selected theme still applies when storage is unavailable.
        }
      }}
    >
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  );
}

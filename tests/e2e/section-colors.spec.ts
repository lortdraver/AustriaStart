import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

const SECTIONS = [
  { path: "/guides", tone: "arrival", nav: "After Arrival" },
  { path: "/documents", tone: "documents", nav: "Documents" },
  { path: "/benefits", tone: "benefits", nav: "Benefits" },
  { path: "/ukraine", tone: "ukraine", nav: "For Ukrainians" },
  { path: "/places", tone: "places", nav: "Useful Places" },
];

test("each section has its own banner colour and marks itself in the main nav", async ({ page }) => {
  const backgrounds = new Set<string>();
  for (const s of SECTIONS) {
    await page.goto(s.path);
    const banner = page.locator(`header.section-banner.tone-${s.tone}`);
    await expect(banner).toBeVisible();
    backgrounds.add(await banner.evaluate((el) => getComputedStyle(el).backgroundImage));
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: s.nav })).toHaveAttribute("aria-current", "page");
  }
  expect(backgrounds.size).toBe(SECTIONS.length);
});

test("detail pages inherit their section colour", async ({ page }) => {
  for (const s of [
    { list: "/guides", tone: "arrival" },
    { list: "/documents", tone: "documents" },
    { list: "/benefits", tone: "benefits" },
    { list: "/ukraine", tone: "ukraine" },
  ]) {
    await page.goto(s.list);
    const href = await page.locator(`main a[href^="${s.list}/"]`).first().getAttribute("href");
    await page.goto(href!);
    await expect(page.locator(`header.section-banner.tone-${s.tone}`)).toBeVisible();
  }
});

test("capture section banners in light and dark", async ({ page }) => {
  test.skip(!process.env.CAPTURE, "Set CAPTURE=1 to capture screenshots");
  const dir = "docs/qa/screenshots";
  mkdirSync(dir, { recursive: true });
  await page.addInitScript(() => sessionStorage.setItem("as-assistant-bubble-dismissed", "1"));
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    for (const s of SECTIONS) {
      await page.goto(s.path);
      const box = (await page.locator("header.section-banner").boundingBox())!;
      await page.screenshot({ path: `${dir}/section-${s.tone}-${scheme}.png`, clip: { x: 0, y: 0, width: 1280, height: Math.min(800, box.y + box.height + 24) } });
    }
  }
});

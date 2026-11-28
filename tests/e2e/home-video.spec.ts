import { test, expect } from "@playwright/test";

test("the home page shows the 90-second demo video, playable from the same origin", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "See AustriaStart in 90 seconds" })).toBeVisible();
  const video = page.locator("video[aria-label^='AustriaStart demo video']");
  await expect(video).toBeVisible();
  // Never autoplays (with or without sound); the visitor starts it.
  expect(await video.evaluate((v: HTMLVideoElement) => v.autoplay || !v.paused)).toBe(false);
  // Metadata loads under the CSP (same-origin media) and the file is about 90 s long.
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
  const duration = await video.evaluate((v: HTMLVideoElement) => v.duration);
  expect(duration).toBeGreaterThan(80);
  expect(duration).toBeLessThan(100);
  expect((await request.get("/video/austriastart-demo-poster.jpg")).status()).toBe(200);
});

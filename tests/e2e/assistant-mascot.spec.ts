import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

// The launcher's aria-label flips between "Open…" and "Close the assistant", so target it by class.
const launcher = (page: Page) => page.locator(".assistant-launcher");
const dock = (page: Page) => page.locator(".assistant-dock");
const panel = (page: Page) => page.getByRole("dialog", { name: "AustriaStart assistant" });

async function home(page: Page) {
  await page.goto("/guides");
  await expect(launcher(page)).toBeVisible();
}

/** A real pointer click (detail 1) without moving the mouse first, so the sulking dodge doesn't trigger. */
const poke = (page: Page) => launcher(page).evaluate((el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })));

test("every page load plays the greeting: hop, look around, happy, bubble, then idle", async ({ page }) => {
  await page.clock.install();
  await page.goto("/guides");
  await page.clock.runFor(100);
  await expect(dock(page)).toHaveClass(/is-greeting/);
  await expect(launcher(page)).toHaveAttribute("data-mood", "greeting");
  await page.clock.runFor(1_600);
  await expect(launcher(page)).toHaveAttribute("data-mood", "greeted");
  await expect(launcher(page).locator(".fx-ring")).toHaveCount(1);
  // Nothing may cover the tile: the ring is an outline only, the body stays logo red.
  expect(await launcher(page).locator(".fx-ring").evaluate((el) => getComputedStyle(el).fill)).toBe("none");
  expect(await launcher(page).locator(".mascot-tile").first().evaluate((el) => getComputedStyle(el).fill)).not.toMatch(/^(rgb(0, 0, 0)|none|rgba(0, 0, 0, 0))$/);
  await page.clock.runFor(500);
  const bubble = page.getByRole("button", { name: "Hi there! How can I help? Ask me anything." });
  await expect(bubble).toBeVisible();
  await page.clock.runFor(2_000);
  await expect(dock(page)).not.toHaveClass(/is-greeting/);
  await page.clock.runFor(7_000);
  await expect(bubble).toHaveCount(0);
  await expect(launcher(page)).toHaveAttribute("data-mood", "idle");
  // A reload greets again.
  await page.reload();
  await page.clock.runFor(2_200);
  await expect(bubble).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`the mascot is red with white eyes in the ${scheme} theme, also while greeting`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.clock.install();
    await page.goto("/guides");
    for (const t of [100, 1_700, 2_500]) {
      await page.clock.runFor(t === 100 ? 100 : t - 100);
      const fills = await launcher(page).evaluate((el) => {
        const tile = el.querySelector(".mascot-tile")!;
        const eye = el.querySelector(".mascot-white");
        const covers = [...el.querySelectorAll(".mascot-fx rect, .mascot-fx circle")].filter((n) => getComputedStyle(n).fill === "rgb(0, 0, 0)");
        return { tile: getComputedStyle(tile).fill, eye: eye ? getComputedStyle(eye).fill : "rgb(255, 255, 255)", covers: covers.length };
      });
      expect(fills.tile).not.toMatch(/^rgb(0, 0, 0)$|none/);
      expect(fills.eye).toBe("rgb(255, 255, 255)");
      expect(fills.covers).toBe(0);
    }
  });
}

test("clicking during the greeting opens the chat straight away", async ({ page }) => {
  await page.goto("/guides");
  await expect(dock(page)).toHaveClass(/is-greeting/);
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(dock(page)).not.toHaveClass(/is-greeting/);
});

test("launcher is bigger and sits the same distance from the right and bottom edges", async ({ page }) => {
  await home(page);
  const vp = page.viewportSize()!;
  const box = (await launcher(page).boundingBox())!;
  expect(Math.round(box.width)).toBe(68);
  const right = vp.width - (box.x + box.width);
  const bottom = vp.height - (box.y + box.height);
  expect(Math.abs(right - bottom)).toBeLessThanOrEqual(1);
});

test("at 360px the bigger launcher causes no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await home(page);
  const box = (await launcher(page).boundingBox())!;
  expect(Math.abs(360 - (box.x + box.width) - (780 - (box.y + box.height)))).toBeLessThanOrEqual(1);
  // Compare with the launcher hidden, so only the launcher and its effects layer are measured
  // (the anonymous header has its own 360px overflow, tracked separately).
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const withLauncher = await overflow();
  await dock(page).evaluate((el) => (el.style.display = "none"));
  expect(withLauncher).toBeLessThanOrEqual(await overflow());
});

test("a single click opens the chat; Enter on the focused launcher does too", async ({ page }) => {
  await home(page);
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await launcher(page).focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
});

test("click spam: Ouch → sulks → runs around → comes home and forgives", async ({ page }) => {
  await home(page);
  for (let i = 0; i < 4; i++) await poke(page);
  await expect(page.getByRole("status").filter({ hasText: "Ouch! That hurts!" })).toBeVisible();
  await expect(launcher(page)).toHaveAttribute("data-mood", "hurt");
  await expect(panel(page)).toHaveCount(0);

  await expect(page.getByRole("status").filter({ hasText: "Hmph!" })).toBeVisible({ timeout: 4_000 });
  await expect(launcher(page)).toHaveAttribute("data-mood", "offended");

  await poke(page);
  await expect(dock(page)).toHaveAttribute("data-antic", "running");
  await expect(panel(page)).toHaveCount(0);
  // While running, clicks don't open the chat.
  await poke(page);
  await expect(panel(page)).toHaveCount(0);

  await expect(page.getByRole("status").filter({ hasText: "Okay, I forgive you." })).toBeVisible({ timeout: 12_000 });
  await expect(dock(page)).toHaveAttribute("data-antic", "none");
  expect(await dock(page).evaluate((el) => el.style.transform)).toBe("");
  await expect(page.locator(".assistant-dock.is-running")).toHaveCount(0);
});

test("keyboard users never get the antics: Enter opens the chat even while sulking", async ({ page }) => {
  await home(page);
  for (let i = 0; i < 4; i++) await poke(page);
  await expect(page.getByRole("status").filter({ hasText: "Hmph!" })).toBeVisible({ timeout: 4_000 });
  await launcher(page).focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(dock(page)).toHaveAttribute("data-antic", "none");
});

test("dragging grumbles, stays where dropped and does not open the chat", async ({ page }) => {
  await home(page);
  const b = (await launcher(page).boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y - 30, { steps: 4 });
  await page.mouse.move(x - 200, y - 150, { steps: 8 });
  await expect(page.getByRole("status").filter({ hasText: "Hey! Put me down!" })).toBeVisible();
  await expect(launcher(page)).toHaveAttribute("data-mood", "angry");
  await page.mouse.up();
  await expect(panel(page)).toHaveCount(0);
  const after = (await launcher(page).boundingBox())!;
  expect(after.x).toBeLessThan(b.x - 150);
  expect(after.y).toBeLessThan(b.y - 100);
  // A normal click afterwards still opens the chat.
  await page.waitForTimeout(700);
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
});

test("capture mascot effect screenshots", async ({ page }) => {
  test.skip(!process.env.CAPTURE, "Set CAPTURE=1 to capture screenshots");
  const dir = "docs/qa/screenshots";
  mkdirSync(dir, { recursive: true });
  await home(page);
  const shot = async (name: string) => {
    const g = (await launcher(page).boundingBox())!;
    await page.screenshot({ path: `${dir}/${name}.png`, clip: { x: g.x - 220, y: g.y - 60, width: g.width + 260, height: g.height + 90 } });
  };
  // The greeting face right after load: happy, with sparkles and a heart.
  await page.waitForTimeout(600);
  await shot("mascot-happy");
  for (let i = 0; i < 4; i++) await poke(page);
  await page.waitForTimeout(500);
  await shot("mascot-ouch");
  await expect(page.getByRole("status").filter({ hasText: "Hmph!" })).toBeVisible({ timeout: 4_000 });
  await page.waitForTimeout(500);
  await shot("mascot-offended");
});

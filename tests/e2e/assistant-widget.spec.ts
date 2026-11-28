import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

async function demoLogin(page: Page) {
  await page.goto("/login?demo=1");
  await page.getByRole("button", { name: "Enter as demo student" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

const launcher = (page: Page) => page.getByRole("button", { name: "Open the assistant" });
const panel = (page: Page) => page.getByRole("dialog", { name: "AustriaStart assistant" });

test("the assistant is a floating launcher, not a navigation tab", async ({ page }) => {
  await demoLogin(page);
  await page.goto("/dashboard");
  await expect(page.locator("header nav").getByRole("link", { name: "Assistant", exact: true })).toHaveCount(0);
  await expect(page.locator("main").getByRole("link", { name: "Assistant", exact: true })).toHaveCount(0);
  await expect(launcher(page)).toBeVisible();
  // The full chat page still works and has no floating launcher of its own.
  await page.goto("/assistant");
  await expect(page.getByLabel("Your question")).toBeVisible();
  await expect(launcher(page)).toHaveCount(0);
});

test("anonymous visitors get a sign-in prompt; Esc closes and focus returns to the launcher", async ({ page }) => {
  await page.goto("/guides");
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).getByText("How can we help?")).toBeVisible();
  await expect(panel(page).getByText("Sign in to chat with the assistant")).toBeVisible();
  await expect(panel(page).getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(panel(page).getByLabel("Your question")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(launcher(page)).toBeFocused();
});

test("signed-in student asks a question in the floating chat (retrieval-only without an AI key)", async ({ page }) => {
  await demoLogin(page);
  await page.goto("/dashboard");
  await launcher(page).click();
  await expect(panel(page).getByText("DEMO DATA account")).toBeVisible();
  await panel(page).getByRole("button", { name: /Ask us anything/ }).click();
  const input = panel(page).getByLabel("Your question");
  await expect(input).toBeFocused();
  await input.fill("Where can I register my address?");
  await panel(page).getByRole("button", { name: "Send question" }).click();
  const answer = panel(page).locator("article").last();
  await expect(answer).toContainText("Matching verified content", { timeout: 20_000 });
  await expect(answer.getByRole("link").first()).toBeVisible();
  await expect(answer.getByText(/Verified|Needs verification|Conflicting sources/).first()).toBeVisible();

  // The conversation is saved and opens on the full history page.
  await panel(page).getByRole("button", { name: "More options" }).click();
  await panel(page).getByRole("menuitem", { name: "Open full history" }).click();
  await expect(page).toHaveURL(/\/assistant\?c=/);
  await expect(page.getByText("Where can I register my address?").first()).toBeVisible();
});

test("the launcher glows and calls for attention until opened once", async ({ page }) => {
  await page.goto("/guides");
  await expect(page.locator(".assistant-glow.is-calling")).toBeVisible();
  await launcher(page).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".assistant-glow")).toBeVisible();
  await expect(page.locator(".assistant-glow.is-calling")).toHaveCount(0);
  await page.goto("/documents");
  await page.waitForTimeout(2_000);
  await expect(page.locator(".assistant-glow.is-calling")).toHaveCount(0);
});

test("falls asleep when idle and wakes up startled, then happy, with a greeting", async ({ page }) => {
  await page.clock.install();
  await page.goto("/guides");
  // Dismiss the regular greeting so the wake-up bubble is the one we see later.
  await page.clock.runFor(3_500);
  await page.getByRole("button", { name: "Dismiss the greeting" }).click();
  await page.mouse.move(10, 10);
  await page.clock.runFor(61_000);
  const btn = launcher(page);
  await expect(btn).toHaveAttribute("data-mood", "sleepy");
  await expect(btn.locator(".mascot-zzz span")).toHaveCount(3);
  await expect(btn.locator(".mascot-closed")).toHaveCount(2);
  // Moving the pointer elsewhere does not wake it up.
  await page.mouse.move(200, 200);
  await page.clock.runFor(1_000);
  await expect(btn).toHaveAttribute("data-mood", "sleepy");

  await btn.hover();
  await expect(btn).toHaveAttribute("data-mood", "startled");
  await expect(btn.locator(".mascot-zzz")).toHaveCount(0);
  await page.clock.runFor(450);
  await expect(btn).toHaveAttribute("data-mood", "talking");
  await page.clock.runFor(650);
  await expect(btn).toHaveAttribute("data-mood", "happy");
  await expect(page.getByRole("button", { name: "How can I help?" })).toBeVisible();
});

test("the greeting bubble can be dismissed, and greets again on the next page load", async ({ page }) => {
  await page.goto("/");
  const bubble = page.getByRole("button", { name: "How can I help?" });
  await expect(bubble).toBeVisible({ timeout: 8_000 });
  await page.getByRole("button", { name: "Dismiss the greeting" }).click();
  await expect(bubble).toHaveCount(0);
  await page.goto("/guides");
  await expect(page.getByRole("button", { name: "How can I help?" })).toBeVisible({ timeout: 8_000 });
});

test("at 360px the panel is a full-screen sheet without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await demoLogin(page);
  await page.goto("/dashboard");
  // The glowing launcher and its attention ripple must not create sideways scroll.
  await expect(page.locator(".assistant-glow.is-calling")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await launcher(page).click();
  // Poll past the short opening animation.
  await expect.poll(async () => Math.round((await panel(page).boundingBox())?.width ?? 0)).toBe(360);
  await panel(page).getByRole("button", { name: /Ask us anything/ }).click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(panel(page).getByRole("button", { name: "Close the assistant" })).toBeVisible();
  await panel(page).getByRole("button", { name: "Close the assistant" }).click();
  await expect(panel(page)).toHaveCount(0);
});

test("capture assistant screenshots", async ({ page }) => {
  test.skip(!process.env.CAPTURE, "Set CAPTURE=1 to capture screenshots");
  const dir = "docs/qa/screenshots";
  mkdirSync(dir, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await demoLogin(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/dashboard");
  await expect(page.locator(".assistant-glow.is-calling")).toBeVisible();
  await page.screenshot({ path: `${dir}/assistant-launcher-desktop.png` });
  const g = (await page.locator(".assistant-glow").boundingBox())!;
  const clip = { x: g.x - 40, y: g.y - 40, width: g.width + 70, height: g.height + 70 };
  await page.screenshot({ path: `${dir}/assistant-launcher-glow-light.png`, clip });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.screenshot({ path: `${dir}/assistant-launcher-desktop-dark.png` });
  await page.screenshot({ path: `${dir}/assistant-launcher-glow-dark.png`, clip });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await launcher(page).click();
  await page.screenshot({ path: `${dir}/assistant-welcome-desktop.png` });
  await panel(page).getByRole("button", { name: /Ask us anything/ }).click();
  await panel(page).getByLabel("Your question").fill("How many ECTS do I need for my permit?");
  await panel(page).getByRole("button", { name: "Send question" }).click();
  await expect(panel(page).locator("article").last()).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: `${dir}/assistant-chat-desktop.png` });

  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/dashboard");
  await page.screenshot({ path: `${dir}/assistant-launcher-360.png` });
  await launcher(page).click();
  await page.screenshot({ path: `${dir}/assistant-welcome-360.png` });
  await panel(page).getByRole("button", { name: /Ask us anything/ }).click();
  await page.screenshot({ path: `${dir}/assistant-chat-360.png` });
});

test("capture the sleeping assistant", async ({ page }) => {
  test.skip(!process.env.CAPTURE, "Set CAPTURE=1 to capture screenshots");
  const dir = "docs/qa/screenshots";
  mkdirSync(dir, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/guides");
  await page.clock.runFor(3_500);
  await page.getByRole("button", { name: "Dismiss the greeting" }).click();
  await page.mouse.move(10, 10);
  await page.clock.runFor(61_000);
  const g = (await page.locator(".assistant-glow").boundingBox())!;
  const clip = { x: g.x - 40, y: g.y - 50, width: g.width + 70, height: g.height + 80 };
  await page.screenshot({ path: `${dir}/assistant-sleeping.png`, clip });
  await launcher(page).hover();
  await page.clock.runFor(1_200);
  await page.screenshot({ path: `${dir}/assistant-woken-up.png`, clip: { x: g.x - 220, y: g.y - 50, width: g.width + 250, height: g.height + 80 } });
});

test("voice input fills the question box (mocked speech recognition)", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = "";
      continuous = false;
      interimResults = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        (window as unknown as { __voiceLang: string }).__voiceLang = this.lang;
        setTimeout(() => {
          this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "Where can I" } }] });
          setTimeout(() => {
            this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "Where can I register my address?" } }] });
            this.onend?.();
          }, 300);
        }, 100);
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    }
    // Newer Chromium also exposes the unprefixed SpeechRecognition: replace both.
    const w = window as unknown as Record<string, unknown>;
    w.webkitSpeechRecognition = FakeRecognition;
    w.SpeechRecognition = FakeRecognition;
  });
  await demoLogin(page);
  await page.goto("/dashboard");
  await launcher(page).click();
  await panel(page).getByRole("button", { name: /Ask us anything/ }).click();
  await panel(page).getByLabel("Voice language").selectOption("de-AT");
  await panel(page).getByRole("button", { name: "Start voice input" }).click();
  await expect(panel(page).getByLabel("Your question")).toHaveValue("Where can I register my address?");
  expect(await page.evaluate(() => (window as unknown as { __voiceLang: string }).__voiceLang)).toBe("de-AT");
  await expect(panel(page).getByRole("button", { name: "Start voice input" })).toBeVisible();
});

test("the mic button is hidden when the browser has no speech recognition", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.webkitSpeechRecognition;
    delete w.SpeechRecognition;
  });
  await demoLogin(page);
  await page.goto("/dashboard");
  await launcher(page).click();
  await panel(page).getByRole("button", { name: /Ask us anything/ }).click();
  await expect(panel(page).getByLabel("Your question")).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Start voice input" })).toHaveCount(0);
});

test("a DEMO letter in the chat becomes an explanation card, a task and a calendar file", async ({ page, browser }) => {
  await demoLogin(page);
  await page.goto("/dashboard");
  await launcher(page).click();
  await panel(page).getByRole("button", { name: /Ask us anything/ }).click();
  await panel(page).getByRole("button", { name: "Attach a document" }).click();
  await expect(panel(page).getByText(/Upload DEMO documents only/)).toBeVisible();
  await panel(page).getByRole("button", { name: "Magistrat Klagenfurt" }).click();

  const card = panel(page).getByTestId("document-card");
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card).toContainText("DEMO DATA");
  await expect(card).toContainText("4 December 2026");
  await expect(card).toContainText("at the latest by 4 December 2026");
  await expect(card.getByRole("link", { name: "Read the guide for this" })).toHaveAttribute("href", "/guides/residence-permit-renewal");

  const download = page.waitForEvent("download");
  await card.getByRole("button", { name: "Add to calendar" }).click();
  expect((await download).suggestedFilename()).toBe("deadline-2026-12-04.ics");

  await card.getByRole("button", { name: "Add to my tasks" }).click();
  await card.getByLabel("Task").fill("Send study success and insurance proof to Magistrat");
  await card.getByRole("button", { name: "Save task" }).click();
  await expect(card.getByText("Added to your tasks.")).toBeVisible();

  await page.goto("/dashboard/checklist");
  await expect(page.getByRole("heading", { name: "Send study success and insurance proof to Magistrat" })).toBeVisible();
  await expect(page.getByText("From your document (check the original)").first()).toBeVisible();

  // Another student sees neither the document nor the task (ownership).
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto("/login?demo=1");
  await p2.getByRole("button", { name: "Enter as demo Ukrainian student" }).click();
  await p2.waitForURL((u) => !u.pathname.startsWith("/login"));
  const exported = await (await p2.request.get("/api/me/export")).text();
  expect(exported).not.toContain("DEMO-magistrat-residence-permit.pdf");
  await p2.goto("/dashboard/checklist");
  await expect(p2.getByText("Send study success and insurance proof to Magistrat")).toHaveCount(0);
  await other.close();

  // The owner's export lists the document (metadata, no file).
  const mine = await (await page.request.get("/api/me/export")).text();
  expect(mine).toContain("DEMO-magistrat-residence-permit.pdf");
});

test("attach panel and document card fit at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await demoLogin(page);
  await page.goto("/dashboard");
  await launcher(page).click();
  await panel(page).getByRole("button", { name: /Ask us anything/ }).click();
  await panel(page).getByRole("button", { name: "Attach a document" }).click();
  await panel(page).getByRole("button", { name: "Work contract" }).click();
  await expect(panel(page).getByTestId("document-card")).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expect(panel(page).getByTestId("document-card")).toContainText("No explicit deadline");
});

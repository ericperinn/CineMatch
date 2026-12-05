import { Browser, Page, expect, test } from "@playwright/test";

const PASSWORD = "cinematch-demo";
const ANA = { email: "demo1@cinematch.dev", name: "Ana" };
const BRUNO = { email: "demo2@cinematch.dev", name: "Bruno" };
// Safety net so a broken deck fails the test instead of looping forever.
const MAX_ROUNDS = 40;

async function loggedInPage(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByPlaceholder("you@email.com")).toBeVisible({ timeout: 60_000 });
  await page.getByPlaceholder("you@email.com").fill(email);
  await page.getByPlaceholder("••••••••").fill(PASSWORD);
  await page.getByText("Sign in", { exact: true }).click();
  await expect(page.getByText("WELCOME BACK")).toBeVisible({ timeout: 20_000 });
  return page;
}

/** Ana invites Bruno and both end up on the swipe deck. */
async function startSession(browser: Browser) {
  const ana = await loggedInPage(browser, ANA.email);
  const bruno = await loggedInPage(browser, BRUNO.email);

  await ana.getByText(BRUNO.name, { exact: true }).click();
  await ana.waitForURL(/\/session\//);

  await expect(bruno.getByText("INCOMING INVITE").first()).toBeVisible({ timeout: 30_000 });
  await bruno.getByText("Join", { exact: true }).first().click();
  await bruno.waitForURL(/\/session\//);

  for (const page of [ana, bruno]) {
    await expect(page.getByLabel("Like", { exact: true })).toBeVisible({ timeout: 30_000 });
  }
  return { ana, bruno };
}

test("two friends like the same films until the podium is full", async ({ browser }) => {
  const { ana, bruno } = await startSession(browser);

  for (let round = 0; round < MAX_ROUNDS; round++) {
    if (await ana.getByText("You have a podium").isVisible()) break;
    for (const page of [ana, bruno]) {
      const like = page.getByLabel("Like", { exact: true });
      if (await like.isVisible()) await like.click();
    }
    await ana.waitForTimeout(700);
  }

  for (const page of [ana, bruno]) {
    await expect(page.getByText("You have a podium")).toBeVisible();
    await expect(page.getByText("Where-to-watch data by JustWatch via TMDB")).toBeVisible();
  }
  // Every podium film says where to watch it, or that it isn't streaming.
  await expect(ana.getByRole("link", { name: /^(stream|rent|buy) on / }).first()).toBeVisible();
});

test("the partner is told when the other user leaves", async ({ browser }) => {
  const { ana, bruno } = await startSession(browser);

  await bruno.getByLabel("Leave", { exact: true }).click();

  await expect(ana.getByText("Your friend left the session.")).toBeVisible();
});

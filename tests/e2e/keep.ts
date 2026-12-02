import type { Page } from "@playwright/test";

export const KEY = "todolist";

/**
 * Keeps `raw` under the app's key before the app first reads it: written by an init script, once per test
 * (a session flag), so a reload finds what the app has saved since, and nothing can race the app's own
 * first save.
 */
export async function keep(page: Page, raw: string) {
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("kept")) return;
      sessionStorage.setItem("kept", "1");
      localStorage.setItem(key, value);
    },
    [KEY, raw],
  );
}

/** Waits for the rows to stop moving (they pop in, and glide when moved), so their boxes can be measured. */
export const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));

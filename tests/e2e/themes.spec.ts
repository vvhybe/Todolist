import { expect, test, type Page } from "@playwright/test";
import { keep } from "./keep";

const rootVar = (page: Page, name: string) =>
  page.evaluate((n) => document.documentElement.style.getPropertyValue(n), name);
const bar = (page: Page) => page.locator('meta[name="theme-color"]');
const list = (page: Page) => page.getByRole("region", { name: "todolist" });
const palette = (page: Page) => page.getByRole("button", { name: "themes" });
const swatches = (page: Page) => page.getByRole("radiogroup", { name: "theme" });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("it opens in blue, the icon's colour", async ({ page }) => {
  await expect(bar(page)).toHaveAttribute("content", "#1d377c");
  expect(await rootVar(page, "--todo")).toBe("#609ffd");
  expect(await list(page).evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("/waves/blue.svg");
});

test("the palette holds the eleven colours, and wearing one rewrites the root, the waves and the bar", async ({
  page,
}) => {
  await palette(page).click();
  await expect(palette(page)).toHaveAttribute("aria-expanded", "true");
  await expect(swatches(page).getByRole("radio")).toHaveCount(11);
  await expect(swatches(page).getByRole("radio", { name: "blue" })).toBeChecked();

  await swatches(page).getByRole("radio", { name: "coral" }).check();
  expect(await rootVar(page, "--todo")).toBe("#c4483c");
  expect(await rootVar(page, "--todo-deep")).toBe("#b6463c");
  expect(await rootVar(page, "--todo-dark")).toBe("#68192e");
  await expect(bar(page)).toHaveAttribute("content", "#68192e");
  await expect
    .poll(() => list(page).evaluate((el) => getComputedStyle(el).backgroundImage))
    .toContain("/waves/coral.svg");
  // the tasks wear it too
  const task = page.getByRole("list", { name: "tasks" }).getByRole("listitem").first();
  await expect.poll(() => task.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
});

test("the arrow keys try the colours, and Esc puts them away with the focus back on the palette", async ({ page }) => {
  await palette(page).focus();
  await page.keyboard.press("Enter");
  await expect(swatches(page).getByRole("radio", { name: "blue" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(swatches(page).getByRole("radio", { name: "keppel" })).toBeChecked();
  await expect(bar(page)).toHaveAttribute("content", "#135152");
  await page.keyboard.press("Escape");
  await expect(swatches(page)).toBeHidden();
  await expect(palette(page)).toBeFocused();
});

test("a click anywhere else puts the colours away", async ({ page }) => {
  await palette(page).click();
  await expect(swatches(page)).toBeVisible();
  await page.getByLabel("new task").click();
  await expect(swatches(page)).toBeHidden();
  await expect(palette(page)).toHaveAttribute("aria-expanded", "false");
});

test("the colours go away once the focus leaves them, and leave Esc to whatever has it then", async ({ page }) => {
  await palette(page).focus();
  await page.keyboard.press("Enter");
  await expect(swatches(page).getByRole("radio", { name: "blue" })).toBeFocused();
  // past the palette button, out to the field
  await page.keyboard.press("Tab");
  await expect(swatches(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("new task")).toBeFocused();
  await expect(swatches(page)).toBeHidden();

  // a rename's Esc is the rename's: the focus goes back to its pencil
  await palette(page).click();
  const pencil = page.getByRole("button", { name: "rename pick a colour, top right" });
  await pencil.focus();
  await expect(swatches(page)).toBeHidden();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(pencil).toBeFocused();
});

test("a kept theme is worn as the list opens, straight from the page's blue to it", async ({ page }) => {
  await keep(page, JSON.stringify({ tasks: [], theme: "pink" }));
  // record every theme-color the page shows while it loads
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    new MutationObserver(() => {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) seen.push(meta.getAttribute("content") ?? "");
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["content"] });
  });
  await page.reload();
  await expect(bar(page)).toHaveAttribute("content", "#641534");
  const painted = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--todo"));
  expect(painted.trim()).toBe("#cc2769");
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(["#641534"]);
});

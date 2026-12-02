import { expect, test, type Page } from "@playwright/test";

const ground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe("night", () => {
  test.use({ colorScheme: "dark" });

  test("night is the ground by default", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/todolist/);
    expect(await ground(page)).toBe("rgb(7, 7, 8)");
  });
});

test("a light device gets paper, and the list keeps its waves and its white type", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  expect(await ground(page)).toBe("rgb(239, 236, 228)");
  const list = page.getByRole("region", { name: "todolist" });
  expect(await list.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("/waves/blue.svg");
  expect(await list.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
});

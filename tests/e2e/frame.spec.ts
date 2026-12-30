import { expect, test } from "@playwright/test";

const REPO = "https://github.com/vvhybe/Todolist";
const SITE = "https://todo.vvhybe.app";

test("the frame names the app and where it comes from", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("todolist");
  await expect(page.getByRole("link", { name: "source ↗" })).toHaveAttribute("href", REPO);
  await expect(page.getByRole("link", { name: "a vvhybe app" })).toHaveAttribute("href", "https://vvhybe.com");
  await expect(page.getByRole("contentinfo")).toContainText("first built oct 2022");
  await expect(page.getByRole("link", { name: "the original" })).toHaveAttribute("href", `${REPO}/tree/original`);
});

test("the header offers to sponsor, in one line, on a small phone too", async ({ page }) => {
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "sponsor" })).toHaveAttribute("href", "https://vvhybe.com/sponsor");
  const { height } = (await header.boundingBox())!;
  await page.setViewportSize({ width: 320, height: 800 });
  expect((await header.boundingBox())!.height, "nothing wraps").toBe(height);
  const parts = await header.locator("img, h1, a").all();
  const boxes = (await Promise.all(parts.map((el) => el.boundingBox()))).map((b) => b!);
  const middle = boxes[0].y + boxes[0].height / 2;
  for (const [i, b] of boxes.entries()) {
    expect(b.x + b.width).toBeLessThanOrEqual(320);
    expect(Math.abs(b.y + b.height / 2 - middle)).toBeLessThanOrEqual(1);
    if (i) expect(b.x, "nothing touches what is before it").toBeGreaterThan(boxes[i - 1].x + boxes[i - 1].width);
  }
});

test("the page introduces itself to search and to share", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("todolist · a vvhybe app");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "A todo list that wears your colour: eleven themes over their own waves, the newest task on top, moved by dragging or by keyboard, and kept in your browser.",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${SITE}/og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `${SITE}/`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}/`);
});

test("its icons, card, manifest and waves are served", async ({ request }) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.status()).toBe(200);
  expect((await manifest.json()).name).toBe("todolist");
  for (const path of ["/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/og.png", "/favicon.png"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toContain("image/png");
  }
  const waves = await request.get("/waves/purple.svg");
  expect(waves.status()).toBe(200);
  expect(waves.headers()["content-type"]).toContain("image/svg+xml");
});

test("the page tells nothing it shouldn't", async ({ page }) => {
  await page.goto("/");
  const html = await page.content();
  expect(html).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  expect(html).not.toContain("mailto:");
  expect(html).not.toContain("tel:");
});

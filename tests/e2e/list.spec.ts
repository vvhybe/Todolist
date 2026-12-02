import { expect, test, type Page } from "@playwright/test";
import { keep, settled } from "./keep";

const rows = (page: Page) => page.getByRole("list", { name: "tasks" }).getByRole("listitem");
const titles = (page: Page) => rows(page).locator("label");
const field = (page: Page) => page.getByLabel("new task");
const row = (page: Page, title: string) => rows(page).filter({ has: page.getByText(title, { exact: true }) });

/** Opens the app on a list of these tasks, newest first; the ones named in `done` are ticked off. */
async function openWith(page: Page, list: string[], { theme = "blue", done = [] as string[] } = {}) {
  const tasks = list.map((title, i) => ({ id: Date.UTC(2026, 0, 10 - i), title, done: done.includes(title) }));
  await keep(page, JSON.stringify({ tasks, theme }));
  await page.goto("/");
  await expect(titles(page)).toHaveText(list);
  await settled(page);
}

test("a first visit finds a few tasks that show the way", async ({ page }) => {
  await page.goto("/");
  await expect(titles(page)).toHaveText([
    "pick a colour, top right",
    "drag a task by its bar to move it",
    "open the todolist",
  ]);
  await expect(page.getByText("2 left")).toBeVisible();
});

test("a new task goes on top, by Enter or by the button; a blank one doesn't", async ({ page }) => {
  await openWith(page, ["water the plants"]);
  const add = page.getByRole("button", { name: "add task" });
  await expect(add).toBeDisabled();

  await field(page).fill("   ");
  await expect(add).toBeDisabled();
  await field(page).press("Enter");
  await expect(rows(page)).toHaveCount(1);

  await field(page).fill("  buy bread ");
  await field(page).press("Enter");
  await field(page).fill("call the bank");
  await add.click();
  await expect(titles(page)).toHaveText(["call the bank", "buy bread", "water the plants"]);
  await expect(field(page)).toHaveValue("");
  await expect(page.getByText("3 left")).toBeVisible();
});

test("a task is ticked off by its circle or its title, and counted", async ({ page }) => {
  await openWith(page, ["a", "b"]);
  await row(page, "a").getByRole("checkbox").check();
  await expect(page.getByText("1 left")).toBeVisible();
  await row(page, "b").locator("label").click();
  await expect(page.getByText("all done")).toBeVisible();
  await row(page, "a").getByRole("checkbox").uncheck();
  await expect(page.getByText("1 left")).toBeVisible();
});

test("the pencil renames a task: Enter keeps the new title, Esc puts the old one back", async ({ page }) => {
  await openWith(page, ["by thursday", "something else"]);
  await row(page, "by thursday").hover();
  await page.getByRole("button", { name: "rename by thursday" }).click();
  const box = page.getByRole("textbox", { name: "rename by thursday" });
  await expect(box).toBeFocused();
  await box.fill("by friday");
  await box.press("Enter");
  await expect(titles(page)).toHaveText(["by friday", "something else"]);
  await expect(page.getByRole("button", { name: "rename by friday" })).toBeFocused();

  await page.getByRole("button", { name: "rename by friday" }).press("Enter");
  await page.getByRole("textbox", { name: "rename by friday" }).fill("never mind");
  await page.keyboard.press("Escape");
  await expect(titles(page)).toHaveText(["by friday", "something else"]);
});

test("a task is deleted by its cross; the done ones go together; all can be done, and opened again", async ({
  page,
}) => {
  await openWith(page, ["a", "b", "c", "d"]);
  const clear = page.getByRole("button", { name: "clear done" });
  await expect(clear).toBeDisabled();

  await row(page, "b").hover();
  await page.getByRole("button", { name: "delete b" }).click();
  await expect(titles(page)).toHaveText(["a", "c", "d"]);

  await row(page, "a").getByRole("checkbox").check();
  await row(page, "d").getByRole("checkbox").check();
  await clear.click();
  await expect(titles(page)).toHaveText(["c"]);

  await page.getByRole("button", { name: "mark all done" }).click();
  await expect(page.getByText("all done")).toBeVisible();
  await page.getByRole("button", { name: "reopen all" }).click();
  await expect(page.getByText("1 left")).toBeVisible();

  await page.getByRole("button", { name: "mark all done" }).click();
  await clear.click();
  await expect(page.getByText("nothing to do. enjoy it.")).toBeVisible();
  await expect(page.getByRole("button", { name: "mark all done" })).toBeDisabled();
});

test("a deleted task hands the focus on: to the next task's cross, the one before it at the end, then the field", async ({
  page,
}) => {
  await openWith(page, ["a", "b", "c"]);
  await page.getByRole("button", { name: "delete b" }).focus();
  await page.keyboard.press("Enter");
  await expect(titles(page)).toHaveText(["a", "c"]);
  await expect(page.getByRole("button", { name: "delete c" })).toBeFocused();
  await expect(page.getByText("deleted b", { exact: true })).toBeAttached();

  await page.keyboard.press("Enter");
  await expect(titles(page)).toHaveText(["a"]);
  await expect(page.getByRole("button", { name: "delete a" })).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByText("nothing to do. enjoy it.")).toBeVisible();
  await expect(field(page)).toBeFocused();
  await expect(page.getByText("deleted a", { exact: true })).toBeAttached();
});

test("clearing the done tasks, or adding one by the button, leaves the focus in the field", async ({ page }) => {
  await openWith(page, ["a", "b", "c"], { done: ["a", "c"] });
  await page.getByRole("button", { name: "clear done" }).focus();
  await page.keyboard.press("Enter");
  await expect(titles(page)).toHaveText(["b"]);
  await expect(field(page)).toBeFocused();
  await expect(page.getByText("cleared 2 done", { exact: true })).toBeAttached();

  await field(page).fill("by the button");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "add task" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(titles(page)).toHaveText(["by the button", "b"]);
  await expect(field(page)).toBeFocused();
});

test("the tasks, their order and the theme survive a reload; an emptied list stays empty", async ({ page }) => {
  await openWith(page, ["a", "b", "c"]);
  await row(page, "b").getByRole("checkbox").check();
  await page.getByRole("button", { name: "move c" }).focus();
  await page.keyboard.press("Home");
  await page.getByRole("button", { name: "themes" }).click();
  await page.getByRole("radio", { name: "moss" }).check();

  await page.reload();
  await expect(titles(page)).toHaveText(["c", "a", "b"]);
  await expect(row(page, "b").getByRole("checkbox")).toBeChecked();
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#424328");

  await page.getByRole("button", { name: "mark all done" }).click();
  await page.getByRole("button", { name: "clear done" }).click();
  await page.reload();
  await expect(page.getByText("nothing to do. enjoy it.")).toBeVisible();
});

test("storage it can't read starts fresh", async ({ page }) => {
  await keep(page, "{not json");
  // what the app reads, so the test can't pass on a fresh start it never had to make
  await page.addInitScript(() => {
    const read: (string | null)[] = [];
    (window as unknown as { read: typeof read }).read = read;
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key: string) {
      const value = get.call(this, key);
      if (key === "todolist") read.push(value);
      return value;
    };
  });
  await page.goto("/");
  await expect(rows(page)).toHaveCount(3);
  expect(await page.evaluate(() => (window as unknown as { read: string[] }).read[0])).toBe("{not json");
});

test("a task whose id no date can hold is dropped, and the list still opens", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await keep(page, JSON.stringify({ tasks: [{ id: 1e17, title: "from far in the future", done: false }] }));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("todolist");
  await expect(page.getByText("nothing to do. enjoy it.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("nothing to do. enjoy it.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("blocked storage still lets the list work", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await page.goto("/");
  await expect(rows(page)).toHaveCount(3);
  await field(page).fill("still works");
  await field(page).press("Enter");
  await expect(titles(page).first()).toHaveText("still works");
});

test("a task moves by dragging its bar, and the others make way", async ({ page }) => {
  await openWith(page, ["a", "b", "c", "d"]);
  const grip = await page.getByRole("button", { name: "move a" }).boundingBox();
  const target = await row(page, "c").boundingBox();
  await page.mouse.move(grip!.x + grip!.width / 2, grip!.y + grip!.height / 2);
  await page.mouse.down();
  // past the middle of c, not of d
  await page.mouse.move(grip!.x + grip!.width / 2, target!.y + target!.height * 0.75, { steps: 12 });
  await expect(row(page, "a")).toHaveClass(/scale-\[1\.03\]/);
  await page.mouse.up();
  await expect(titles(page)).toHaveText(["b", "c", "a", "d"]);
  await expect(row(page, "a")).not.toHaveClass(/scale-\[1\.03\]/);
  await expect(page.getByText("a, moved to 3 of 4")).toBeAttached();

  // and back up to the top
  await settled(page);
  const from = await page.getByRole("button", { name: "move a" }).boundingBox();
  const top = await row(page, "b").boundingBox();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await page.mouse.down();
  await page.mouse.move(from!.x + from!.width / 2, top!.y + 4, { steps: 12 });
  await page.mouse.up();
  await expect(titles(page)).toHaveText(["a", "b", "c", "d"]);
});

test("a drag whose release never comes puts the task down: the window lost, or the button found up", async ({
  page,
}) => {
  await openWith(page, ["a", "b", "c"]);
  // the pointer the page sees pressing, to send a move of its own
  await page.evaluate(() =>
    addEventListener("pointerdown", (e) => ((window as unknown as { pointer: number }).pointer = e.pointerId)),
  );
  const lift = async () => {
    const grip = (await page.getByRole("button", { name: "move a" }).boundingBox())!;
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 + 8, { steps: 3 });
    await expect(row(page, "a")).toHaveClass(/scale-\[1\.03\]/);
  };

  await lift();
  await page.evaluate(() => dispatchEvent(new Event("blur")));
  await expect(row(page, "a")).not.toHaveClass(/scale-\[1\.03\]/);
  await page.mouse.up();

  await lift();
  // let go somewhere the page never heard of: the next move comes with no button down
  await page.evaluate(() => {
    const pointerId = (window as unknown as { pointer: number }).pointer;
    dispatchEvent(new PointerEvent("pointermove", { pointerId, buttons: 0, clientY: 400 }));
  });
  await expect(row(page, "a")).not.toHaveClass(/scale-\[1\.03\]/);
  await page.mouse.up();
  await expect(titles(page)).toHaveText(["a", "b", "c"]);
});

test("a task moves by keyboard: the arrows a place at a time, Home and End to either end", async ({ page }) => {
  await openWith(page, ["a", "b", "c", "d"]);
  const grip = page.getByRole("button", { name: "move b" });
  await grip.focus();

  await page.keyboard.press("ArrowDown");
  await expect(titles(page)).toHaveText(["a", "c", "b", "d"]);
  await expect(grip).toBeFocused();
  await expect(page.getByText("b, moved to 3 of 4")).toBeAttached();

  await page.keyboard.press("End");
  await expect(titles(page)).toHaveText(["a", "c", "d", "b"]);
  // it stops at the bottom
  await page.keyboard.press("ArrowDown");
  await expect(titles(page)).toHaveText(["a", "c", "d", "b"]);

  await page.keyboard.press("Home");
  await expect(titles(page)).toHaveText(["b", "a", "c", "d"]);
  await page.keyboard.press("ArrowUp");
  await expect(titles(page)).toHaveText(["b", "a", "c", "d"]);
  await expect(grip).toBeFocused();
});

test.describe("on a 320px phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

  test("the list fits, with nothing wider than the screen, and the actions within reach", async ({ page }) => {
    await openWith(page, ["a task with a rather long title that has to wrap onto a second line", "short"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const list = (await page.getByRole("region", { name: "todolist" }).boundingBox())!;
    expect(list.x).toBeGreaterThanOrEqual(0);
    expect(list.x + list.width).toBeLessThanOrEqual(320);
    // nothing to hover with: the pencil and the cross are always there; the bar is wide enough for a finger
    await expect(page.getByRole("button", { name: "delete short" })).toBeVisible();
    expect((await page.getByRole("button", { name: "move short" }).boundingBox())!.width).toBeGreaterThanOrEqual(24);
    await page.getByRole("button", { name: "themes" }).click();
    const swatches = (await page.getByRole("radiogroup", { name: "theme" }).boundingBox())!;
    expect(swatches.x).toBeGreaterThanOrEqual(0);
  });

  test("a finger drags a task by its bar, and the page stays put", async ({ page }) => {
    await openWith(page, ["a", "b", "c"]);
    const grip = (await page.getByRole("button", { name: "move a" }).boundingBox())!;
    const target = (await row(page, "c").boundingBox())!;
    const [x, y] = [grip.x + grip.width / 2, grip.y + grip.height / 2];
    const to = target.y + target.height * 0.75;
    // Playwright's touchscreen only taps: the finger is Chrome's own touch input
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 12; i++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y + ((to - y) * i) / 12 }],
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(titles(page)).toHaveText(["b", "c", "a"]);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

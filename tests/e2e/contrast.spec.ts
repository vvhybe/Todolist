import { expect, test, type Page } from "@playwright/test";
import themes from "../../src/themes.json" with { type: "json" };
import { keep, settled } from "./keep";

/*
 * "Type that reads in every theme", held: in each of the eleven colours, light or dark, every line of text on
 * the list is measured against the lightest pixel behind it (the waves show through the glass) and has to
 * reach 4.5:1, WCAG's AA for text of its size.
 */

const AA = 4.5;

/** the texts measured, by what they are */
type Target = { what: string; rects: { x: number; y: number; width: number; height: number }[]; color: string };

/** Marks what's to be measured, notes where it is and its colour, then hides it, so the ground can be read. */
async function hideText(page: Page): Promise<Target[]> {
  return page.evaluate(() => {
    const list = document.querySelector<HTMLElement>('[aria-label="tasks"]');
    // the list fades its top and bottom 10px out: only rows clear of that are read
    const box = list?.getBoundingClientRect();
    const clear = (r: DOMRect) => !box || (r.top >= box.top + 10 && r.bottom <= box.bottom - 10);
    const lines = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
    };
    const targets: Target[] = [];
    const add = (what: string, el: Element | null, rects = el ? lines(el) : [], color = "") => {
      if (!el || !rects.length || (el.closest("li") && !rects.every(clear))) return;
      targets.push({ what, rects: rects.map(({ x, y, width, height }) => ({ x, y, width, height })), color });
    };

    for (const li of Array.from(document.querySelectorAll('[aria-label="tasks"] > li'))) {
      const kind = li.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked ? "done" : "open";
      const label = li.querySelector("label");
      const time = li.querySelector("time");
      add(`${kind} title`, label, undefined, label ? getComputedStyle(label).color : "");
      add(`${kind} date`, time, undefined, time ? getComputedStyle(time).color : "");
    }
    const count = document.querySelector('[aria-label="todolist"] p[aria-live]');
    if (count?.textContent) add("count", count, undefined, getComputedStyle(count).color);
    const empty = Array.from(document.querySelectorAll("p")).find((p) => p.textContent === "nothing to do. enjoy it.");
    add("empty", empty ?? null, undefined, empty ? getComputedStyle(empty).color : "");

    // the placeholder: its line inside the field, where the type would be
    const field = document.querySelector<HTMLInputElement>('input[placeholder="add a task"]');
    if (field && !field.value) {
      const r = field.getBoundingClientRect();
      const css = getComputedStyle(field);
      const left = parseFloat(css.paddingLeft);
      const size = parseFloat(css.fontSize);
      const probe = document.createElement("canvas").getContext("2d")!;
      probe.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const width = probe.measureText(field.placeholder).width;
      const rect = { x: r.x + left, y: r.y + (r.height - size) / 2, width, height: size } as DOMRect;
      add("placeholder", field, [rect], getComputedStyle(field, "::placeholder").color);
    }

    const style = document.createElement("style");
    style.textContent = `label, time, p, input { color: transparent !important; text-decoration-color: transparent !important; }
      input::placeholder { color: transparent !important; }`;
    document.head.append(style);
    return targets;
  });
}

/** The lowest contrast of each text against the lightest pixel of the ground behind it. */
async function contrasts(page: Page) {
  const targets = await hideText(page);
  const shot = (await page.screenshot()).toString("base64");
  return page.evaluate(
    async ({ shot, targets }) => {
      const bytes = Uint8Array.from(atob(shot), (c) => c.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const canvas = new OffscreenCanvas(image.width, image.height);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      // any CSS colour (Tailwind's are oklab mixes), as sRGB and an alpha
      const swatch = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
      const rgba = (color: string) => {
        swatch.clearRect(0, 0, 1, 1);
        swatch.fillStyle = color;
        swatch.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = swatch.getImageData(0, 0, 1, 1).data;
        return [r, g, b, a / 255];
      };
      const channel = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      const luminance = ([r, g, b]: number[]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

      return targets.map(({ what, rects, color }) => {
        const [r, g, b, a] = rgba(color);
        let lightest = [0, 0, 0];
        for (const rect of rects) {
          const [x, y] = [Math.floor(rect.x), Math.floor(rect.y)];
          const [w, h] = [Math.ceil(rect.x + rect.width) - x, Math.ceil(rect.y + rect.height) - y];
          const { data } = ctx.getImageData(x, y, w, h);
          for (let i = 0; i < data.length; i += 4) {
            const px = [data[i], data[i + 1], data[i + 2]];
            if (luminance(px) > luminance(lightest)) lightest = px;
          }
        }
        // the type, blended over that ground as the page draws it
        const ink = [r, g, b].map((c, i) => a * c + (1 - a) * lightest[i]);
        const [hi, lo] = [luminance(ink), luminance(lightest)].sort((p, q) => q - p);
        return { what, ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100 };
      });
    },
    { shot, targets },
  );
}

/** the worst ratio for each kind of text */
const worst = (measured: { what: string; ratio: number }[]) =>
  measured.reduce<Record<string, number>>(
    (low, { what, ratio }) => ({ ...low, [what]: Math.min(low[what] ?? Infinity, ratio) }),
    {},
  );

// done and open tasks in turn, enough to reach the waves at the bottom
const TASKS = Array.from({ length: 10 }, (_, i) => ({
  id: Date.UTC(2026, 0, 20 - i, 9, 30),
  title: `task number ${i + 1}`,
  done: i % 2 === 1,
}));

for (const scheme of ["dark", "light"] as const) {
  test.describe(`in a ${scheme} page`, () => {
    test.use({ colorScheme: scheme });

    for (const { name } of themes) {
      test(`${name}: every text reads at ${AA}:1 or more`, async ({ page }) => {
        await keep(page, JSON.stringify({ tasks: TASKS, theme: name }));
        await page.goto("/");
        await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
          "content",
          themes.find((t) => t.name === name)!["--todo-dark"],
        );
        expect(await page.evaluate(() => matchMedia("(prefers-color-scheme: light)").matches)).toBe(scheme === "light");
        await settled(page);

        const list = page.getByRole("list", { name: "tasks" });
        const top = await contrasts(page);
        // and with the list scrolled to its end, the last task down on the waves
        await page.reload();
        await settled(page);
        await list.evaluate((ul) => (ul.scrollTop = ul.scrollHeight));
        const bottom = await contrasts(page);
        // and the empty list's line
        await page.getByRole("button", { name: "mark all done" }).click();
        await page.getByRole("button", { name: "clear done" }).click();
        await page.reload();
        await expect(page.getByText("nothing to do. enjoy it.")).toBeVisible();
        const empty = await contrasts(page);

        const all = worst([...top, ...bottom, ...empty]);
        test.info().annotations.push({ type: "contrast", description: JSON.stringify(all) });
        expect(Object.keys(all).sort()).toEqual(
          ["count", "done date", "done title", "empty", "open date", "open title", "placeholder"].sort(),
        );
        for (const [what, ratio] of Object.entries(all)) expect(ratio, `${name}, ${what}`).toBeGreaterThanOrEqual(AA);
      });
    }
  });
}

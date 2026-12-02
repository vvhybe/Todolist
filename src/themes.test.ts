import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, THEMES, applyTheme, isTheme, themeVars } from "./themes";

describe("the themes", () => {
  it("are the eleven of 2022, purple spelt right this time", () => {
    expect(THEMES.map((t) => t.name)).toEqual([
      "gray",
      "black",
      "purple",
      "pink",
      "blue",
      "keppel",
      "coral",
      "brown",
      "moss",
      "aqua",
      "peru",
    ]);
    expect(isTheme(DEFAULT_THEME)).toBe(true);
    expect(isTheme("purpel")).toBe(false);
  });

  it("are each a set of custom properties, three colours", () => {
    for (const t of THEMES)
      for (const key of ["--todo", "--todo-deep", "--todo-dark"] as const)
        expect(t[key], t.name).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("carry their waves", () => {
    expect(themeVars("coral")["--todo-art"]).toBe('url("/waves/coral.svg")');
  });
});

describe("wearing a theme", () => {
  it("writes its properties to the root, and paints the browser's bar its dark colour", () => {
    const written: Record<string, string> = {};
    const root = { style: { setProperty: (k: string, v: string) => void (written[k] = v) } };
    let bar = "";
    const meta = { setAttribute: (_: string, v: string) => void (bar = v) };

    applyTheme("keppel", root, meta);

    expect(written).toEqual({
      "--todo": "#38a3a5",
      "--todo-deep": "#2b9092",
      "--todo-dark": "#135152",
      "--todo-art": 'url("/waves/keppel.svg")',
    });
    expect(bar).toBe("#135152");
  });

  it("gets by without a theme-color tag", () => {
    const root = { style: { setProperty: () => {} } };
    expect(() => applyTheme("gray", root, null)).not.toThrow();
  });
});

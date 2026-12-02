import list from "./themes.json";

/*
 * The colours the list can wear: the eleven of 2022, from one JSON file. Each is a set of CSS custom
 * properties, its colour, a deeper one and a dark one, and it brings its own waves (public/waves/). Wearing
 * one writes them all to the page's root and paints the browser's bar its dark colour, so a phone's bar
 * matches the list.
 */

export type Theme = { name: string; "--todo": string; "--todo-deep": string; "--todo-dark": string };

export const THEMES: Theme[] = list;

/** the colour of the app's icon */
export const DEFAULT_THEME = "blue";

export const isTheme = (name: unknown): name is string => THEMES.some((t) => t.name === name);

const themeOf = (name: string) => THEMES.find((t) => t.name === name) ?? THEMES.find((t) => t.name === DEFAULT_THEME)!;

/** What a theme writes: its custom properties, and its waves. */
export function themeVars(name: string): Record<string, string> {
  const { name: art, ...colours } = themeOf(name);
  return { ...colours, "--todo-art": `url("/waves/${art}.svg")` };
}

type Root = { style: { setProperty(property: string, value: string): void } };
type Meta = { setAttribute(name: string, value: string): void };

/** Wears a theme: its properties on the root, its dark colour on the browser's bar (`<meta name="theme-color">`). */
export function applyTheme(name: string, root: Root, meta: Meta | null) {
  for (const [property, value] of Object.entries(themeVars(name))) root.style.setProperty(property, value);
  meta?.setAttribute("content", themeOf(name)["--todo-dark"]);
}

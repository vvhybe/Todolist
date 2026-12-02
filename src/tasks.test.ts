import { describe, expect, it } from "vitest";
import { DEFAULT_THEME } from "./themes";
import { MAX_TITLE, left, load, nextId, reducer, save, seed, type State, type Task } from "./tasks";

const NOW = Date.UTC(2026, 11, 2, 10, 0);
const task = (id: number, title = `task ${id}`, done = false): Task => ({ id, title, done });
const state = (tasks: Task[], theme = DEFAULT_THEME): State => ({ tasks, theme });
const titles = (s: State) => s.tasks.map((t) => t.title);

describe("adding", () => {
  it("puts the new task on top, trimmed, not done", () => {
    const s = reducer(state([task(1)]), { type: "add", title: "  buy bread ", now: NOW });
    expect(s.tasks[0]).toEqual({ id: NOW, title: "buy bread", done: false });
    expect(s.tasks).toHaveLength(2);
  });

  it("ignores a title of nothing but spaces", () => {
    const before = state([task(1)]);
    expect(reducer(before, { type: "add", title: "   ", now: NOW })).toBe(before);
  });

  it("cuts a title that runs on too long", () => {
    const s = reducer(state([]), { type: "add", title: "x".repeat(MAX_TITLE + 50), now: NOW });
    expect(s.tasks[0].title).toHaveLength(MAX_TITLE);
  });

  it("never gives two tasks the same id, even when added in the same millisecond", () => {
    const tasks = [task(NOW), task(NOW + 1)];
    expect(nextId(tasks, NOW)).toBe(NOW + 2);
    expect(nextId([], NOW)).toBe(NOW);
  });
});

describe("changing a task", () => {
  const s = state([task(1), task(2), task(3)]);

  it("ticks one off, and back", () => {
    const done = reducer(s, { type: "toggle", id: 2, done: true });
    expect(done.tasks.map((t) => t.done)).toEqual([false, true, false]);
    expect(reducer(done, { type: "toggle", id: 2, done: false }).tasks[1].done).toBe(false);
  });

  it("renames one, trimmed; a blank name changes nothing", () => {
    expect(titles(reducer(s, { type: "rename", id: 3, title: " call mum " }))).toEqual([
      "task 1",
      "task 2",
      "call mum",
    ]);
    expect(reducer(s, { type: "rename", id: 3, title: "  " })).toBe(s);
  });

  it("deletes one", () => {
    expect(titles(reducer(s, { type: "remove", id: 2 }))).toEqual(["task 1", "task 3"]);
  });

  it("marks them all done, or opens them all again", () => {
    const all = reducer(s, { type: "all", done: true });
    expect(all.tasks.every((t) => t.done)).toBe(true);
    expect(reducer(all, { type: "all", done: false }).tasks.some((t) => t.done)).toBe(false);
  });

  it("clears the done ones and keeps the rest in their order", () => {
    const some = state([task(1, "a", true), task(2, "b"), task(3, "c", true), task(4, "d")]);
    expect(titles(reducer(some, { type: "clear" }))).toEqual(["b", "d"]);
  });

  it("counts what's left", () => {
    expect(left([task(1, "a", true), task(2), task(3)])).toBe(2);
  });
});

describe("moving a task", () => {
  const s = state([task(1, "a"), task(2, "b"), task(3, "c"), task(4, "d")]);

  it("moves one down and up the list", () => {
    expect(titles(reducer(s, { type: "move", id: 1, to: 2 }))).toEqual(["b", "c", "a", "d"]);
    expect(titles(reducer(s, { type: "move", id: 4, to: 0 }))).toEqual(["d", "a", "b", "c"]);
  });

  it("stops at either end", () => {
    expect(titles(reducer(s, { type: "move", id: 2, to: -3 }))).toEqual(["b", "a", "c", "d"]);
    expect(titles(reducer(s, { type: "move", id: 2, to: 99 }))).toEqual(["a", "c", "d", "b"]);
  });

  it("changes nothing when it lands where it was, or the task isn't there", () => {
    expect(reducer(s, { type: "move", id: 3, to: 2 })).toBe(s);
    expect(reducer(s, { type: "move", id: 42, to: 0 })).toBe(s);
  });
});

describe("the theme", () => {
  it("takes one of the eleven", () => {
    expect(reducer(state([]), { type: "theme", theme: "coral" }).theme).toBe("coral");
  });

  it("ignores a name it doesn't know", () => {
    const s = state([]);
    expect(reducer(s, { type: "theme", theme: "chartreuse" })).toBe(s);
  });
});

describe("keeping it in the browser", () => {
  it("round-trips the tasks, in their order, and the theme", () => {
    const s = state([task(3, "c", true), task(1, "a"), task(2, "b")], "moss");
    expect(load(save(s), NOW)).toEqual(s);
  });

  it("greets a first visit with a few tasks to show the way, in the default theme", () => {
    const s = load(null, NOW);
    expect(s.theme).toBe(DEFAULT_THEME);
    expect(s.tasks).toEqual(seed(NOW));
    expect(s.tasks.length).toBeGreaterThan(0);
  });

  it("keeps an emptied list empty", () => {
    expect(load(save(state([], "pink")), NOW)).toEqual(state([], "pink"));
  });

  it("starts fresh from storage it can't read", () => {
    for (const raw of ["not json", "null", "42", '"tasks"', "[]", "{}", '{"tasks":"many"}'])
      expect(load(raw, NOW), raw).toEqual(load(null, NOW));
  });

  it("keeps the tasks it can read and drops the rest", () => {
    const raw = JSON.stringify({
      tasks: [
        task(1, "kept"),
        { id: "2", title: "id as text", done: false },
        { id: 3, title: "no done" },
        { id: 4, title: "   ", done: false },
        null,
        task(1, "same id again"),
        { id: Number.NaN, title: "not a number", done: false },
        { ...task(5, "  trimmed  ", true), extra: "dropped" },
      ],
      theme: "aqua",
    });
    expect(load(raw, NOW)).toEqual(state([task(1, "kept"), task(5, "trimmed", true)], "aqua"));
  });

  it("drops a task whose id isn't a whole number a date can hold", () => {
    const raw = JSON.stringify({
      tasks: [
        task(8.64e15, "the last moment a date can hold"),
        task(-8.64e15, "the first"),
        task(1e17, "past the last"),
        task(-1e17, "before the first"),
        task(2 ** 53, "too big to count on"),
        task(1.5, "a fraction"),
      ],
    });
    expect(titles(load(raw, NOW))).toEqual(["the last moment a date can hold", "the first"]);
  });

  it("falls back to the default theme when the kept one is unknown", () => {
    expect(load(JSON.stringify({ tasks: [], theme: "purpel" }), NOW).theme).toBe(DEFAULT_THEME);
  });
});

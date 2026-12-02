import { DEFAULT_THEME, isTheme } from "./themes";

/*
 * The list and what can happen to it, kept apart from how it looks. The newest task sits on top, and a task
 * can be moved anywhere. The list and the theme are kept in this browser, and nowhere else.
 */

/** A task. Its id is the moment it was added, nudged to stay unique. */
export type Task = { id: number; title: string; done: boolean };

export type State = { tasks: Task[]; theme: string };

export type Action =
  | { type: "add"; title: string; now: number }
  | { type: "toggle"; id: number; done: boolean }
  | { type: "rename"; id: number; title: string }
  | { type: "remove"; id: number }
  | { type: "all"; done: boolean }
  | { type: "clear" }
  | { type: "move"; id: number; to: number }
  | { type: "theme"; theme: string };

export const STORAGE_KEY = "todolist";
export const MAX_TITLE = 200;

/** An id for a task added now: the time, nudged past any task already holding it. */
export const nextId = (tasks: Task[], now: number) => tasks.reduce((id, t) => Math.max(id, t.id + 1), now);

export const left = (tasks: Task[]) => tasks.filter((t) => !t.done).length;

const tidy = (title: string) => title.trim().slice(0, MAX_TITLE);

/** What a first visit finds on the list, so it isn't empty, and shows the way. */
export function seed(now: number): Task[] {
  return [
    { id: now, title: "pick a colour, top right", done: false },
    { id: now - 60_000, title: "drag a task by its bar to move it", done: false },
    { id: now - 120_000, title: "open the todolist", done: true },
  ];
}

export function reducer(state: State, action: Action): State {
  const { tasks } = state;
  const patch = (id: number, change: Partial<Task>) => ({
    ...state,
    tasks: tasks.map((t) => (t.id === id ? { ...t, ...change } : t)),
  });

  switch (action.type) {
    case "add": {
      const title = tidy(action.title);
      if (!title) return state;
      return { ...state, tasks: [{ id: nextId(tasks, action.now), title, done: false }, ...tasks] };
    }
    case "toggle":
      return patch(action.id, { done: action.done });
    case "rename": {
      const title = tidy(action.title);
      return title ? patch(action.id, { title }) : state;
    }
    case "remove":
      return { ...state, tasks: tasks.filter((t) => t.id !== action.id) };
    case "all":
      return { ...state, tasks: tasks.map((t) => ({ ...t, done: action.done })) };
    case "clear":
      return { ...state, tasks: tasks.filter((t) => !t.done) };
    case "move": {
      const from = tasks.findIndex((t) => t.id === action.id);
      const to = Math.max(0, Math.min(tasks.length - 1, action.to));
      if (from < 0 || from === to) return state;
      const moved = tasks.filter((t) => t.id !== action.id);
      moved.splice(to, 0, tasks[from]);
      return { ...state, tasks: moved };
    }
    case "theme":
      return isTheme(action.theme) ? { ...state, theme: action.theme } : state;
  }
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The furthest a date reaches either side of 1970, in milliseconds: an id past it has no date to show. */
const LAST_MOMENT = 8.64e15;

/** A task as kept, if it can be read as one: an id that's a moment a date can hold, a title, done or not. */
function readTask(value: unknown): Task | null {
  if (!record(value)) return null;
  const { id, title, done } = value;
  const moment = Number.isSafeInteger(id) && Math.abs(id as number) <= LAST_MOMENT;
  if (!moment || typeof title !== "string" || typeof done !== "boolean") return null;
  const tidied = tidy(title);
  return tidied ? { id: id as number, title: tidied, done } : null;
}

/**
 * The list as this browser left it. Storage it can't read starts fresh; a task it can't read is dropped, and
 * so is a second task with the same id. Only a list never kept gets the first visit's tasks: an emptied
 * one stays empty.
 */
export function load(raw: string | null, now = Date.now()): State {
  const fresh = { tasks: seed(now), theme: DEFAULT_THEME };
  let kept: unknown;
  try {
    kept = raw === null ? null : JSON.parse(raw);
  } catch {
    return fresh;
  }
  if (!record(kept) || !Array.isArray(kept.tasks)) return fresh;

  const seen = new Set<number>();
  const tasks: Task[] = [];
  for (const value of kept.tasks) {
    const t = readTask(value);
    if (!t || seen.has(t.id)) continue;
    seen.add(t.id);
    tasks.push(t);
  }
  return { tasks, theme: isTheme(kept.theme) ? kept.theme : DEFAULT_THEME };
}

/** What's kept between visits: the tasks, in their order, and the theme. */
export const save = (state: State) => JSON.stringify({ tasks: state.tasks, theme: state.theme });

import { ListChecks, ListRestart, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useReducer, useRef, useState } from "react";
import { Palette } from "./Palette";
import { MAX_TITLE, STORAGE_KEY, left, load, reducer, save } from "./tasks";
import { TaskList } from "./TaskList";
import { applyTheme } from "./themes";

/*
 * todolist, as first built in 2022: a glass list over waves of its colour, the colour yours to pick from
 * eleven, the newest task on top. Since then: tasks move by dragging or by keyboard, and it all reads well
 * to a screen reader.
 */

/** The list as this browser left it; private windows and blocked storage start fresh. */
function recall() {
  try {
    return load(localStorage.getItem(STORAGE_KEY));
  } catch {
    return load(null);
  }
}

const SQUARE =
  "grid size-10 flex-none place-items-center rounded-lg bg-(--todo)/20 shadow-[0_0_2px_1px_rgb(29_29_29/0.2)] transition-[scale,background-color,opacity] duration-200 ease-[cubic-bezier(0.19,1,0.22,1)] enabled:bg-(--todo-deep) enabled:active:scale-90 disabled:cursor-not-allowed disabled:opacity-60";

export function Todo() {
  const [state, dispatch] = useReducer(reducer, null, recall);
  const { tasks, theme } = state;
  const [title, setTitle] = useState("");
  const field = useId();
  const input = useRef<HTMLInputElement>(null);
  // what a screen reader is told: a task deleted, the done ones cleared, a task moved
  const [news, say] = useState("");
  const kept = save(state);
  const open = left(tasks);
  const allDone = tasks.length > 0 && open === 0;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, kept);
    } catch {
      // blocked storage: the list works on, it just won't be remembered
    }
  }, [kept]);

  // before the first paint, so a kept theme never flashes the default one
  useLayoutEffect(() => {
    applyTheme(theme, document.documentElement, document.querySelector('meta[name="theme-color"]'));
  }, [theme]);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    dispatch({ type: "add", title, now: Date.now() });
    setTitle("");
    // added by the button, which goes away with the title: the focus stays where the next task is typed
    input.current?.focus();
  };

  const clear = () => {
    const done = tasks.length - open;
    dispatch({ type: "clear" });
    say(`cleared ${done} done`);
    // the button can't be pressed again, and would lose the focus
    input.current?.focus();
  };

  return (
    // the waves of its colour, and over them the glass list, as in 2022
    <section
      aria-label="todolist"
      className="flex h-[min(680px,calc(100dvh-10rem))] min-h-[440px] w-full max-w-[460px] flex-col overflow-hidden rounded-[28px] bg-(--todo-dark) bg-(image:--todo-art) bg-cover bg-bottom p-2.5 font-ui text-white shadow-[0_24px_60px_-16px_rgb(0_0_0/0.6)] sm:p-4"
    >
      <div className="@container flex min-h-0 flex-1 flex-col rounded-[20px] bg-(--todo-dark)/40 p-3.5 shadow-[0_0_6px_3px_rgb(29_29_29/0.2)] backdrop-blur-[5px] sm:p-5">
        {/* the count makes way while the palette is out */}
        <div className="group/head flex h-10 items-center gap-2">
          <p
            aria-live="polite"
            className="mr-auto pl-1 text-sm text-white/85 tabular-nums transition-opacity group-has-[[role=radiogroup]]/head:opacity-0"
          >
            {tasks.length === 0 ? "" : allDone ? "all done" : `${open} left`}
          </p>
          <Palette theme={theme} onPick={(name) => dispatch({ type: "theme", theme: name })} />
        </div>

        <form onSubmit={add} className="mt-2.5 flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <label htmlFor={field} className="sr-only">
              new task
            </label>
            <input
              ref={input}
              id={field}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="add a task"
              maxLength={MAX_TITLE}
              autoComplete="off"
              enterKeyHint="done"
              className="h-10 w-full rounded-[10px] bg-(--todo)/25 pr-11 pl-4 text-[15px] shadow-[0_0_2px_1px_rgb(29_29_29/0.2)] backdrop-blur-[2px] outline-none placeholder:text-white/75 focus-visible:shadow-[0_0_0_1.5px_rgb(255_255_255/0.7)]"
            />
            {/* it comes out once there's something to add, as in 2022 */}
            <button
              type="submit"
              aria-label="add task"
              disabled={!title.trim()}
              className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-(--todo-dark) transition-[scale,rotate,opacity] duration-200 ease-[cubic-bezier(0.19,1,0.22,1)] active:scale-90 disabled:scale-0 disabled:-rotate-90 disabled:opacity-0"
            >
              <Plus aria-hidden className="size-4.5" />
            </button>
          </div>
          <button
            type="button"
            aria-label={allDone ? "reopen all" : "mark all done"}
            title={allDone ? "reopen all" : "mark all done"}
            disabled={tasks.length === 0}
            onClick={() => dispatch({ type: "all", done: !allDone })}
            className={SQUARE}
          >
            {allDone ? <ListRestart aria-hidden className="size-5" /> : <ListChecks aria-hidden className="size-5" />}
          </button>
          <button
            type="button"
            aria-label="clear done"
            title="clear done"
            disabled={open === tasks.length}
            onClick={clear}
            className={SQUARE}
          >
            <Trash2 aria-hidden className="size-5" />
          </button>
        </form>

        {tasks.length > 0 ? (
          <TaskList tasks={tasks} dispatch={dispatch} say={say} onEmptied={() => input.current?.focus()} />
        ) : (
          <p className="m-auto pb-8 text-center text-sm text-white/85">nothing to do. enjoy it.</p>
        )}
        <p aria-live="polite" className="sr-only">
          {news}
        </p>
      </div>
    </section>
  );
}

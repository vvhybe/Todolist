import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { Action, Task } from "./tasks";
import { TaskRow } from "./TaskRow";

/** a task being dragged: its place when it was taken, where on it the pointer took hold, where the pointer is */
type Drag = { id: number; from: number; grab: number; y: number };

/** a button of a task's that takes the focus once the list has laid out again */
type Refocus = { id: number; part: "grip" | "cross" };

type Props = {
  tasks: Task[];
  dispatch: Dispatch<Action>;
  /** tells a screen reader what just happened */
  say: (news: string) => void;
  /** the last task has gone, with the focus on its cross: the list hands the focus back */
  onEmptied: () => void;
};

const EASE = "cubic-bezier(0.19, 1, 0.22, 1)";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The tasks, newest on top unless moved. A task moves by its bar: dragged, it follows the pointer and the
 * others make way as it passes their middle; focused, the arrow keys move it a place at a time, and Home
 * and End to either end. Rows glide to their new places. A deleted task hands the focus to the next one's
 * cross, or the one before it at the end of the list.
 */
export function TaskList({ tasks, dispatch, say, onEmptied }: Props) {
  const list = useRef<HTMLUListElement>(null);
  const rows = useRef(new Map<number, HTMLLIElement>());
  const grips = useRef(new Map<number, HTMLButtonElement>());
  const crosses = useRef(new Map<number, HTMLButtonElement>());
  // each row's place at the last layout, so a row that moved can glide from there
  const places = useRef(new Map<number, number>());
  const drag = useRef<Drag | null>(null);
  // where the focus goes once the list is laid out: the bar the keyboard was moving, or the cross of the task
  // after a deleted one
  const refocus = useRef<Refocus | null>(null);
  const [lifted, setLifted] = useState<number | null>(null);

  // the tasks as last laid out, for the drag's window listeners, which outlive the render that started them
  const latest = useRef(tasks);
  // stops listening to a drag, if one is on
  const release = useRef<(() => void) | null>(null);

  /** Draws the dragged row under the pointer, wherever its place in the list now is. */
  const follow = () => {
    const d = drag.current;
    const ul = list.current;
    const li = d && rows.current.get(d.id);
    if (!d || !ul || !li) return;
    const top = d.y - ul.getBoundingClientRect().top + ul.scrollTop - d.grab;
    li.style.translate = `0 ${top - li.offsetTop}px`;
  };

  useLayoutEffect(() => {
    latest.current = tasks;
    const glide = !still();
    const next = new Map<number, number>();
    for (const [id, li] of rows.current) {
      const top = li.offsetTop;
      next.set(id, top);
      const was = places.current.get(id);
      if (glide && was !== undefined && was !== top && id !== drag.current?.id)
        li.animate([{ transform: `translateY(${was - top}px)` }, { transform: "none" }], {
          duration: 220,
          easing: EASE,
        });
    }
    places.current = next;
    follow();
    if (refocus.current) {
      const { id, part } = refocus.current;
      (part === "grip" ? grips : crosses).current.get(id)?.focus();
      refocus.current = null;
    }
  }, [tasks]);

  // a list that goes away mid-drag stops listening
  useEffect(() => () => release.current?.(), []);

  const placeOf = (id: number) => latest.current.findIndex((t) => t.id === id);
  const announce = (id: number, to: number) => {
    const all = latest.current;
    say(`${all.find((t) => t.id === id)?.title}, moved to ${to + 1} of ${all.length}`);
  };

  const move = (y: number) => {
    const d = drag.current;
    const ul = list.current;
    const li = d && rows.current.get(d.id);
    if (!d || !ul || !li) return;
    d.y = y;
    // held near the list's top or bottom edge, the list scrolls
    const box = ul.getBoundingClientRect();
    if (y < box.top + 28) ul.scrollTop -= 10;
    else if (y > box.bottom - 28) ul.scrollTop += 10;
    // its new place: after every other row whose middle it has passed
    const middle = y - box.top + ul.scrollTop - d.grab + li.offsetHeight / 2;
    const to = latest.current.filter((t) => {
      const row = t.id !== d.id && rows.current.get(t.id);
      return row && row.offsetTop + row.offsetHeight / 2 < middle;
    }).length;
    if (to !== placeOf(d.id)) dispatch({ type: "move", id: d.id, to });
    else follow();
  };

  const drop = () => {
    release.current?.();
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setLifted(null);
    const li = rows.current.get(d.id);
    if (!li) return;
    // it settles into its place
    const from = li.style.translate;
    li.style.translate = "";
    if (from && !still()) li.animate([{ translate: from }, { translate: "0 0" }], { duration: 200, easing: EASE });
    const to = placeOf(d.id);
    if (to !== d.from) announce(d.id, to);
  };

  const grab = (id: number) => (e: PointerEvent<HTMLButtonElement>) => {
    const li = rows.current.get(id);
    if (e.button !== 0 || drag.current || !li) return;
    // no text selection, no focus ring from a press, and (with touch-action: none) no page scroll on a phone
    e.preventDefault();
    getSelection()?.removeAllRanges();
    drag.current = { id, from: placeOf(id), grab: e.clientY - li.getBoundingClientRect().top, y: e.clientY };
    setLifted(id);
    // the window follows the pointer, not the bar: the bar's row is moved about the list as it goes, and a
    // moved element loses the pointer
    const onMove = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      // let go where the page never heard of it, over another window or the browser's own bar
      if (ev.buttons === 0) drop();
      else move(ev.clientY);
    };
    const onUp = (ev: globalThis.PointerEvent) => ev.pointerId === e.pointerId && drop();
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    // the window lost mid-drag: its release may never come
    addEventListener("blur", drop);
    release.current = () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      removeEventListener("blur", drop);
      release.current = null;
    };
  };

  const remove = (task: Task) => {
    const all = latest.current;
    const at = all.findIndex((t) => t.id === task.id);
    const heir = all[at + 1] ?? all[at - 1];
    if (heir) refocus.current = { id: heir.id, part: "cross" };
    else onEmptied();
    dispatch({ type: "remove", id: task.id });
    say(`deleted ${task.title}`);
  };

  const nudge = (id: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const from = placeOf(id);
    const to = { ArrowUp: from - 1, ArrowDown: from + 1, Home: 0, End: tasks.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (to < 0 || to >= tasks.length || to === from) return;
    refocus.current = { id, part: "grip" };
    dispatch({ type: "move", id, to });
    announce(id, to);
  };

  return (
    <ul
      ref={list}
      aria-label="tasks"
      // nothing gets selected while a task is carried
      data-carrying={lifted !== null || undefined}
      className="relative -mx-1.5 mt-3 flex min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.35)_transparent] flex-col gap-2.5 overflow-y-auto overscroll-contain [mask-image:linear-gradient(transparent,black_10px,black_calc(100%-10px),transparent)] px-1.5 py-1.5 data-carrying:select-none"
    >
      {tasks.map((t) => (
        <TaskRow
          key={t.id}
          task={t}
          lifted={lifted === t.id}
          row={(li) => {
            if (!li) return;
            rows.current.set(t.id, li);
            return () => {
              rows.current.delete(t.id);
            };
          }}
          grip={{
            ref: (b: HTMLButtonElement | null) => {
              if (!b) return;
              grips.current.set(t.id, b);
              return () => {
                grips.current.delete(t.id);
              };
            },
            onPointerDown: grab(t.id),
            onKeyDown: nudge(t.id),
          }}
          onChange={(change) =>
            dispatch(
              "done" in change ? { type: "toggle", id: t.id, ...change } : { type: "rename", id: t.id, ...change },
            )
          }
          cross={(b) => {
            if (!b) return;
            crosses.current.set(t.id, b);
            return () => {
              crosses.current.delete(t.id);
            };
          }}
          onDelete={() => remove(t)}
        />
      ))}
    </ul>
  );
}

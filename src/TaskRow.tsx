import { Check, Pencil, X } from "lucide-react";
import { useId, useRef, useState, type ComponentProps, type Ref } from "react";
import { flushSync } from "react-dom";
import { cx } from "./lib/cx";
import { MAX_TITLE, type Task } from "./tasks";

/** When a task was added, in the visitor's own time: "2 Dec, 14:02". */
const addedLabel = (added: Date) =>
  added.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** the round buttons that pop out of a task on the desktop; a phone has nothing to point with, so they stay */
const ACTION =
  "grid size-7 place-items-center rounded-full bg-(--todo-dark) transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.19,1,0.22,1)] pointer-fine:scale-0 pointer-fine:opacity-0 pointer-fine:group-focus-within:scale-100 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:scale-100 pointer-fine:group-hover:opacity-100";

type Props = {
  task: Task;
  /** being dragged */
  lifted: boolean;
  row: Ref<HTMLLIElement>;
  /** the bar a task is moved by: its pointer and key handlers, from the list */
  grip: ComponentProps<"button">;
  /** the cross that deletes it */
  cross: Ref<HTMLButtonElement>;
  onChange: (change: { done: boolean } | { title: string }) => void;
  onDelete: () => void;
};

/**
 * One task, as in 2022: a bar of its colour down its left side, its title and when it was added, and a pencil
 * and a cross. The bar is what moves it now. The pencil turns the title into a field: Enter or the tick keeps
 * the new title, leaving the field keeps it too, and Esc puts it back as it was.
 */
export function TaskRow({ task, lifted, row, grip, cross, onChange, onDelete }: Props) {
  const id = useId();
  // the title being typed while renaming; null when not renaming
  const [draft, setDraft] = useState<string | null>(null);
  // set while the field is open, so its blur on the way out doesn't close it a second time
  const open = useRef(false);
  const pencil = useRef<HTMLButtonElement>(null);
  const added = new Date(task.id);

  const rename = () => {
    open.current = true;
    setDraft(task.title);
  };

  const close = (keep: boolean, refocus: boolean) => {
    if (!open.current) return;
    open.current = false;
    if (keep && draft !== null && draft.trim() !== task.title) onChange({ title: draft });
    // the pencil comes back with this render, and focus returns to it when the keyboard closed the field
    flushSync(() => setDraft(null));
    if (refocus) pencil.current?.focus();
  };

  return (
    <li
      ref={row}
      data-task={task.id}
      className={cx(
        "group relative flex min-h-[52px] flex-none items-center gap-2.5 rounded-[10px] py-1.5 pr-2 shadow-[0_0_4px_2px_rgb(29_29_29/0.2)]",
        "transition-[background-color,scale,box-shadow,opacity] duration-200 ease-[cubic-bezier(0.19,1,0.22,1)] motion-safe:starting:scale-50 motion-safe:starting:opacity-0",
        task.done ? "bg-(--todo-dark)/65" : "bg-(--todo-row)",
        lifted ? "z-10 scale-[1.03] shadow-[0_12px_28px_rgb(0_0_0/0.35)]" : "pointer-fine:hover:scale-[1.02]",
      )}
    >
      <button
        {...grip}
        aria-label={`move ${task.title}`}
        title="drag to move, or use the arrow keys"
        className="grid w-6 flex-none cursor-grab touch-none place-items-center self-stretch rounded-l-[10px] pl-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white active:cursor-grabbing"
      >
        <span
          aria-hidden
          className={cx(
            "h-[70%] min-h-7 w-1 rounded-full transition-[width] group-hover:w-1.5",
            lifted && "w-1.5",
            task.done ? "bg-(--todo)" : "bg-(--todo-dark)",
          )}
        />
      </button>

      <span className="relative grid flex-none place-items-center">
        <input
          id={id}
          type="checkbox"
          checked={task.done}
          disabled={draft !== null}
          onChange={(e) => onChange({ done: e.target.checked })}
          className="peer size-5 cursor-pointer appearance-none rounded-full border-[1.5px] border-white/90 transition-colors checked:border-white checked:bg-white disabled:opacity-40"
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none absolute size-3 text-(--todo-dark) opacity-0 peer-checked:opacity-100"
        />
      </span>

      {draft === null ? (
        <div className="min-w-0 flex-1 py-0.5">
          <label
            htmlFor={id}
            className={cx(
              "block cursor-pointer text-[15px] leading-snug font-medium wrap-anywhere",
              task.done && "text-white/90 line-through decoration-(--todo) decoration-2",
            )}
          >
            {task.title}
          </label>
          {/* an id nudged past the last moment a date can hold has no date to show */}
          {!Number.isNaN(added.getTime()) && (
            <time dateTime={added.toISOString()} className="block text-[11px]">
              {addedLabel(added)}
            </time>
          )}
        </div>
      ) : (
        <form
          className="flex min-w-0 flex-1 items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            close(true, true);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) close(true, false);
          }}
        >
          <input
            autoFocus
            aria-label={`rename ${task.title}`}
            value={draft}
            maxLength={MAX_TITLE}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.preventDefault();
              close(false, true);
            }}
            enterKeyHint="done"
            className="h-8 min-w-0 flex-1 rounded-md border-[1.4px] border-dashed border-white/60 bg-(--todo-dark)/25 px-2 text-[15px] font-medium outline-none focus-visible:border-solid focus-visible:border-white"
          />
          <button
            type="submit"
            aria-label={`save ${task.title}`}
            className="grid size-7 place-items-center rounded-full bg-(--todo-dark)"
          >
            <Check aria-hidden className="size-4" />
          </button>
        </form>
      )}

      {draft === null && (
        <span className="flex flex-none gap-1.5">
          <button ref={pencil} aria-label={`rename ${task.title}`} title="rename" className={ACTION} onClick={rename}>
            <Pencil aria-hidden className="size-3.5" />
          </button>
          <button ref={cross} aria-label={`delete ${task.title}`} title="delete" className={ACTION} onClick={onDelete}>
            <X aria-hidden className="size-4" />
          </button>
        </span>
      )}
    </li>
  );
}

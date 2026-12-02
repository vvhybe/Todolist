import { Palette as PaletteIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { THEMES } from "./themes";

/**
 * The palette button, top right as in 2022: it slides the eleven colours out beside it. Picking one wears it
 * at once; a click elsewhere, the focus leaving, or Esc puts them away.
 */
export function Palette({ theme, onPick }: { theme: string; onPick: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const swatches = useId();

  useEffect(() => {
    if (!open) return;
    // every theme's waves, fetched while choosing, so the one picked shows them at once
    for (const t of THEMES) new Image().src = `/waves/${t.name}.svg`;
    // the colour being worn takes the focus, so the arrow keys can try the others
    box.current?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  return (
    <div
      ref={box}
      className="relative flex-none"
      // the focus gone elsewhere on the page puts the colours away; a window left behind doesn't
      onBlur={(e) => {
        if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      // Esc is the palette's only while the focus is in it
      onKeyDown={(e) => {
        if (!open || e.key !== "Escape") return;
        e.preventDefault();
        setOpen(false);
        button.current?.focus();
      }}
    >
      {open && (
        <div
          id={swatches}
          role="radiogroup"
          aria-label="theme"
          className="absolute top-1/2 right-12 z-20 flex w-max max-w-[min(19rem,calc(100cqw-3.5rem))] -translate-y-1/2 flex-wrap justify-end gap-1.5 rounded-[18px] bg-(--todo-deep)/90 px-2.5 py-1.5 shadow-[0_4px_16px_rgb(0_0_0/0.25)] backdrop-blur-[6px] transition-[translate,opacity] duration-200 ease-[cubic-bezier(0.19,1,0.22,1)] motion-safe:starting:translate-x-6 motion-safe:starting:opacity-0"
        >
          {THEMES.map((t) => (
            <input
              key={t.name}
              type="radio"
              name={swatches}
              value={t.name}
              aria-label={t.name}
              title={t.name}
              checked={theme === t.name}
              onChange={() => onPick(t.name)}
              style={{ background: t["--todo"] }}
              className="size-[18px] cursor-pointer appearance-none rounded-full shadow-[0_0_0_1px_rgb(255_255_255/0.25)] transition-transform duration-200 ease-[cubic-bezier(0.19,1,0.22,1)] checked:shadow-[0_0_0_1.5px_white] hover:scale-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            />
          ))}
        </div>
      )}
      <button
        ref={button}
        aria-label="themes"
        title="themes"
        aria-expanded={open}
        aria-controls={open ? swatches : undefined}
        onClick={() => setOpen(!open)}
        className="grid size-10 place-items-center rounded-full bg-(--todo-deep) shadow-[0_0_2px_1px_rgb(29_29_29/0.2)] transition-transform duration-200 ease-[cubic-bezier(0.19,1,0.22,1)] active:scale-90"
      >
        <PaletteIcon aria-hidden className="size-5" />
      </button>
    </div>
  );
}

"use client";

import { useLayoutEffect, useRef } from "react";

const STEP = 88; // px, the width of one number; matches w-[88px] below

/** One row of numbers to swipe through: whichever sits in the middle is chosen. Radios underneath, so keys and screen readers work. */
export function NumberSlider({ name, legend, options, value, onChange }: {
  name: string;
  legend: string;
  options: { value: number; text: string; spoken: string }[];
  value: number;
  onChange: (value: number) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const heading = useRef<number | null>(null); // where a tap is scrolling to, so numbers passed on the way are not picked
  const index = options.findIndex((o) => o.value === value);

  useLayoutEffect(() => {
    row.current!.scrollTo({ left: index * STEP, behavior: "instant" });
    // Only on mount: afterwards the scroll position leads, and a tap moves it itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(i: number) {
    onChange(options[i].value);
    if (Math.round(row.current!.scrollLeft / STEP) === i) return;
    heading.current = i;
    row.current!.scrollTo({ left: i * STEP });
  }

  const release = () => { heading.current = null; };

  return (
    <fieldset className="min-w-0">
      <legend className="w-full text-center text-[15px]">{legend}</legend>
      <div
        ref={row}
        onScroll={(e) => {
          const i = Math.min(options.length - 1, Math.max(0, Math.round(e.currentTarget.scrollLeft / STEP)));
          if (heading.current !== null && heading.current !== i) return;
          release();
          if (options[i].value !== value) onChange(options[i].value);
        }}
        onPointerDown={release}
        onWheel={release}
        className="mt-1 flex snap-x snap-mandatory overflow-x-auto scroll-smooth px-[calc(50%-44px)] py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,#000_16%,#000_84%,transparent)] motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden"
      >
        {options.map((o, i) => (
          <label key={o.value} className="relative grid h-20 w-[88px] shrink-0 cursor-pointer snap-center place-content-center rounded-card text-paper/60 has-checked:bg-paper has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:-outline-offset-4">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => pick(i)} onClick={() => pick(i)} className="absolute inset-0 cursor-pointer opacity-0" />
            <span className="display text-[34px] leading-none lining-nums" aria-hidden>{o.text}</span>
            <span className="sr-only">{o.spoken}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

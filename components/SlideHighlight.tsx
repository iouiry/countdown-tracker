"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * A segmented control whose active highlight slides between options.
 *
 * `render(highlighted)` draws the options twice: once as the real, clickable
 * row (highlighted = false: every option in its resting style) and once as a
 * copy with every option in its active style. The copy sits on top, inert and
 * hidden from screen readers, clipped to the active option; moving the clip
 * slides the background and the text colour together, in sync.
 *
 * Before it has measured (server render, first paint), the real row shows the
 * active option itself (`render(false, activeIndex)` styles it as active), so
 * nothing is ever missing.
 */
export function SlideHighlight({
  activeIndex,
  className,
  render,
  ...rest
}: {
  activeIndex: number;
  className: string;
  /** `highlighted`: draw every option active. `active`: the option to style as active in the real row, or -1. */
  render: (highlighted: boolean, active: number) => ReactNode;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "className">) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [clip, setClip] = useState<string | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      // Offsets are relative to the box (the nearest positioned ancestor), like the overlay.
      const el = box.firstElementChild?.children[activeIndex] as HTMLElement | undefined;
      if (!el) return setClip(null);
      const top = el.offsetTop;
      const left = el.offsetLeft;
      const right = box.offsetWidth - left - el.offsetWidth;
      const bottom = box.offsetHeight - top - el.offsetHeight;
      setClip(`inset(${top}px ${right}px ${bottom}px ${left}px)`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [activeIndex]);

  const ready = clip !== null;
  return (
    <div ref={boxRef} className={`relative ${className}`} {...rest}>
      <div className="flex w-full" style={{ gap: "inherit" }}>
        {render(false, ready ? -1 : activeIndex)}
      </div>
      {ready && (
        <div
          aria-hidden
          inert
          data-ready=""
          className="slide-highlight absolute inset-0 pointer-events-none"
          style={{ clipPath: clip, padding: "inherit", gap: "inherit" }}
        >
          <div className="flex w-full h-full" style={{ gap: "inherit" }}>{render(true, -1)}</div>
        </div>
      )}
    </div>
  );
}

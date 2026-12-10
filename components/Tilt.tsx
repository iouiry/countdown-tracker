"use client";

import { useEffect, useRef, type ReactNode } from "react";

const MAX_DEG = 7;

/**
 * Wraps a poster so it leans toward the pointer, with a soft glare where the
 * light would catch it. Only for a fine pointer that can hover (no false
 * hovers on touch) and never under reduced motion. The transform is set on
 * this element directly; the glare position goes through --gx / --gy, which
 * only repaint the glare layer.
 */
export function Tilt({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const move = (e: PointerEvent) => {
      if (!canHover.matches || reduced.matches || e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width; // 0..1
      const y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.transform = `perspective(800px) rotateX(${(0.5 - y) * MAX_DEG}deg) rotateY(${(x - 0.5) * MAX_DEG}deg) translateY(-4px)`;
        el.style.setProperty("--gx", `${x * 100}%`);
        el.style.setProperty("--gy", `${y * 100}%`);
      });
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      el.style.transform = "";
    };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div ref={ref} className={`tilt relative ${className}`}>
      {children}
      <span aria-hidden className="tilt-glare rounded-sm" />
    </div>
  );
}

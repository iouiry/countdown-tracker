"use client";

import { useEffect, useRef, useState } from "react";
import type { Mood } from "@/lib/mood";

/**
 * The moving half of the Next Up block: the title's own wide artwork, slowly
 * panning, with a particle effect picked from its genres (lib/mood.ts) drawn
 * on a canvas over it. Reads as a looping video without loading one.
 *
 * The canvas pauses while the tab is hidden or the block is off screen, and
 * draws a single still frame under prefers-reduced-motion.
 */
export function HeroScene({ backdropUrl, mood }: { backdropUrl: string | null | undefined; mood: Mood }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imageFailed, setImageFailed] = useState<string | null>(null);
  const showImage = backdropUrl && imageFailed !== backdropUrl;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return runParticles(canvas, mood);
  }, [mood]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0f1432]" data-mood={mood}>
      {showImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={backdropUrl}
          alt=""
          onError={() => setImageFailed(backdropUrl)}
          className="scene-pan absolute inset-0 size-full object-cover"
        />
      )}
      {/* Mood light: a fire glow from below for embers, a cold wash for snow and rain. */}
      <div aria-hidden className={`absolute inset-0 ${MOOD_LIGHT[mood]}`} />
      {/* Navy at the left edge, where the artwork starts behind the red and the buttons can reach. */}
      <div aria-hidden className="absolute inset-0 bg-linear-to-r from-[#0f1432]/50 lg:from-[#0f1432] via-[#0f1432]/15 via-30% to-transparent" />
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
    </div>
  );
}

const MOOD_LIGHT: Record<Mood, string> = {
  embers: "bg-[radial-gradient(120%_70%_at_60%_115%,rgb(255_90_0/0.55),transparent_70%)] mix-blend-screen",
  snow: "bg-linear-to-b from-[rgb(170_200_255/0.25)] to-transparent mix-blend-screen",
  rain: "bg-linear-to-b from-[rgb(90_120_170/0.35)] to-[rgb(15_20_50/0.3)]",
  stars: "bg-[radial-gradient(60%_80%_at_65%_50%,rgb(120_140_255/0.25),transparent_70%)] mix-blend-screen",
  magic: "bg-[radial-gradient(80%_80%_at_70%_60%,rgb(255_170_0/0.25),transparent_70%)] mix-blend-screen",
  dust: "bg-[linear-gradient(115deg,transparent_30%,rgb(255_230_180/0.18)_55%,transparent_75%)] mix-blend-screen",
};

// ---------------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------------

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number; // base alpha
  t: number; // phase, for flicker / sway
  z: number; // depth, for stars
}

interface Engine {
  /** Particles per 10,000 px² of canvas. */
  density: number;
  spawn(w: number, h: number, anywhere: boolean): P;
  step(p: P, dt: number, w: number, h: number): boolean; // false = respawn
  draw(ctx: CanvasRenderingContext2D, p: P, w: number, h: number): void;
  blend?: GlobalCompositeOperation;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** A soft round glow, pre-rendered once per colour so drawing stays cheap. */
function glowSprite(rgb: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgb(${rgb} / 1)`);
  grad.addColorStop(0.25, `rgb(${rgb} / 0.6)`);
  grad.addColorStop(1, `rgb(${rgb} / 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function engineFor(mood: Mood): Engine {
  switch (mood) {
    case "embers": {
      const hot = glowSprite("255 170 0");
      const red = glowSprite("255 60 20");
      return {
        density: 1.5,
        blend: "lighter",
        spawn: (w, h, anywhere) => ({
          x: rand(0, w),
          y: anywhere ? rand(0, h) : h + 10,
          vx: rand(-12, 12),
          vy: rand(-70, -25),
          r: rand(1.2, 4),
          a: rand(0.7, 1),
          t: rand(0, 100),
          z: Math.random(),
        }),
        step(p, dt) {
          p.t += dt;
          p.vx += Math.sin(p.t * 2.3) * 18 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.a -= dt * 0.05;
          return p.y > -20 && p.a > 0;
        },
        draw(ctx, p) {
          const flicker = 0.65 + 0.35 * Math.sin(p.t * 11 + p.z * 6);
          const s = p.r * 11;
          ctx.globalAlpha = Math.max(0, p.a * flicker);
          ctx.drawImage(p.z > 0.35 ? hot : red, p.x - s / 2, p.y - s / 2, s, s);
        },
      };
    }
    case "snow":
      return {
        density: 2.4,
        spawn: (w, h, anywhere) => {
          const z = Math.random();
          return { x: rand(0, w), y: anywhere ? rand(0, h) : -10, vx: rand(-8, 8), vy: 18 + z * 45, r: 0.8 + z * 2.6, a: 0.45 + z * 0.5, t: rand(0, 100), z };
        },
        step(p, dt, w, h) {
          p.t += dt;
          p.x += (p.vx + Math.sin(p.t * 0.9 + p.z * 5) * 14) * dt;
          p.y += p.vy * dt;
          if (p.x < -10) p.x = w + 10;
          if (p.x > w + 10) p.x = -10;
          return p.y < h + 10;
        },
        draw(ctx, p) {
          ctx.globalAlpha = p.a;
          ctx.fillStyle = "#f4f5fa";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        },
      };
    case "rain":
      return {
        density: 3.5,
        spawn: (w, h, anywhere) => {
          const z = Math.random();
          return { x: rand(-0.2 * w, w), y: anywhere ? rand(0, h) : rand(-60, -10), vx: 120 + z * 80, vy: 600 + z * 500, r: 8 + z * 16, a: 0.15 + z * 0.35, t: 0, z };
        },
        step(p, dt, _w, h) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          return p.y < h + 30;
        },
        draw(ctx, p) {
          const k = p.r / Math.hypot(p.vx, p.vy);
          ctx.globalAlpha = p.a;
          ctx.strokeStyle = "#c8d4f0";
          ctx.lineWidth = 0.6 + p.z;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k);
          ctx.stroke();
        },
      };
    case "stars":
      // A slow warp: stars stream out from a vanishing point on the right.
      return {
        density: 3,
        blend: "lighter",
        spawn: (_w, _h, anywhere) => {
          const z = anywhere ? rand(0.05, 1) : 1;
          return { x: rand(-4, 4), y: rand(-2.5, 2.5), vx: 0, vy: 0, r: 0, a: rand(0.5, 1), t: z, z };
        },
        step(p, dt) {
          p.t = p.z;
          p.z -= dt * 0.16;
          return p.z > 0.02;
        },
        draw(ctx, p, w, h) {
          const cx = w * 0.68;
          const cy = h * 0.55;
          const scale = Math.max(w, h) * 0.06;
          const sx = cx + (p.x / p.z) * scale;
          const sy = cy + (p.y / p.z) * scale;
          const px = cx + (p.x / p.t) * scale;
          const py = cy + (p.y / p.t) * scale;
          const near = 1 - p.z;
          ctx.globalAlpha = p.a * Math.min(1, near * 3);
          ctx.strokeStyle = "#f4f5fa";
          ctx.lineWidth = 0.4 + near * 1.8;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx + (sx - px) * 6, sy + (sy - py) * 6);
          ctx.stroke();
        },
      };
    case "magic": {
      const gold = glowSprite("255 200 90");
      const white = glowSprite("235 240 255");
      return {
        density: 1.3,
        blend: "lighter",
        spawn: (w, h, anywhere) => ({ x: rand(0, w), y: anywhere ? rand(0, h) : h + 10, vx: rand(-6, 6), vy: rand(-28, -10), r: rand(1.5, 4), a: rand(0.4, 0.9), t: rand(0, 100), z: Math.random() }),
        step(p, dt) {
          p.t += dt;
          p.x += (p.vx + Math.sin(p.t * 1.3) * 10) * dt;
          p.y += p.vy * dt;
          return p.y > -20;
        },
        draw(ctx, p) {
          const twinkle = 0.5 + 0.5 * Math.sin(p.t * 3 + p.z * 9);
          const s = p.r * 6;
          ctx.globalAlpha = p.a * twinkle;
          ctx.drawImage(p.z > 0.5 ? gold : white, p.x - s / 2, p.y - s / 2, s, s);
        },
      };
    }
    case "dust": {
      const mote = glowSprite("255 235 200");
      return {
        density: 1.4,
        blend: "lighter",
        spawn: (w, h) => ({ x: rand(0, w), y: rand(0, h), vx: rand(-6, 10), vy: rand(-5, 5), r: rand(0.8, 2.4), a: rand(0.2, 0.6), t: rand(0, 100), z: Math.random() }),
        step(p, dt, w, h) {
          p.t += dt;
          p.x += (p.vx + Math.sin(p.t * 0.7) * 4) * dt;
          p.y += (p.vy + Math.cos(p.t * 0.5) * 4) * dt;
          return p.x > -10 && p.x < w + 10 && p.y > -10 && p.y < h + 10;
        },
        draw(ctx, p) {
          const s = p.r * 6;
          ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(p.t * 1.7 + p.z * 7));
          ctx.drawImage(mote, p.x - s / 2, p.y - s / 2, s, s);
        },
      };
    }
  }
}

/** Starts the animation loop; returns a cleanup function. */
function runParticles(canvas: HTMLCanvasElement, mood: Mood): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const engine = engineFor(mood);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let w = 0;
  let h = 0;
  let particles: P[] = [];
  let frame = 0;
  let last = 0;
  let onScreen = true;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(260, Math.round(((w * h) / 10_000) * engine.density));
    particles = Array.from({ length: count }, () => engine.spawn(w, h, true));
    if (reduced) draw();
  }

  function draw() {
    ctx!.clearRect(0, 0, w, h);
    ctx!.globalCompositeOperation = engine.blend ?? "source-over";
    for (const p of particles) engine.draw(ctx!, p, w, h);
    ctx!.globalAlpha = 1;
  }

  function tick(time: number) {
    const dt = Math.min(0.05, (time - (last || time)) / 1000);
    last = time;
    for (let i = 0; i < particles.length; i++) {
      if (!engine.step(particles[i], dt, w, h)) particles[i] = engine.spawn(w, h, false);
    }
    draw();
    frame = requestAnimationFrame(tick);
  }

  function start() {
    if (reduced || frame || !onScreen || document.hidden) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) start();
    else stop();
  });
  visibility.observe(canvas);
  const onVisibility = () => (document.hidden ? stop() : start());
  document.addEventListener("visibilitychange", onVisibility);

  resize();
  start();

  return () => {
    stop();
    sizeObserver.disconnect();
    visibility.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

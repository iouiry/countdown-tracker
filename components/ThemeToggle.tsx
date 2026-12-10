"use client";

import { useState, useSyncExternalStore } from "react";
import { THEME_KEY, type Theme } from "@/lib/theme";

const LIGHT_QUERY = "(prefers-color-scheme: light)";

/** Watches <html data-theme>, and follows the system setting until the user picks one. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const mq = matchMedia(LIGHT_QUERY);
  const onSystem = () => {
    if (!localStorage.getItem(THEME_KEY)) setTheme(mq.matches ? "light" : "dark");
  };
  mq.addEventListener("change", onSystem);
  return () => {
    observer.disconnect();
    mq.removeEventListener("change", onSystem);
  };
}

const getTheme = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

function setTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
}

/**
 * Light/dark switch in the bar style of the nav. The theme lives on
 * <html data-theme> (set before paint by THEME_SCRIPT); on the server it is
 * unknown, so the button renders empty until hydrated.
 */
export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, getTheme, () => null);
  // Only a switch the user made turns the icon in; not the first paint.
  const [switched, setSwitched] = useState(false);

  function toggle() {
    const next = theme === "light" ? "dark" : "light";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    setTheme(next);
    setSwitched(true);
  }

  const label = theme === "light" ? "Switch to dark mode" : "Switch to light mode";
  return (
    <div className="bg-ink p-1">
      <button
        type="button"
        onClick={toggle}
        disabled={theme === null}
        aria-label={theme ? label : "Theme"}
        title={theme ? label : undefined}
        className="grid place-items-center size-[1.875rem] sm:size-8 text-paper-muted hover:text-paper hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {theme && (
          <span key={theme} className={`grid place-items-center ${switched ? "icon-in" : ""}`}>
            {theme === "light" ? <MoonIcon /> : <SunIcon />}
          </span>
        )}
      </button>
    </div>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
      <circle cx="10" cy="10" r="3.6" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="square">
        <path d="M10 1.5v2.2M10 16.3v2.2M1.5 10h2.2M16.3 10h2.2M4 4l1.5 1.5M14.5 14.5L16 16M4 16l1.5-1.5M14.5 5.5L16 4" />
      </g>
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
      <path d="M16.5 12.6A7 7 0 0 1 7.4 3.5a7 7 0 1 0 9.1 9.1z" fill="currentColor" />
    </svg>
  );
}

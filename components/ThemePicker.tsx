"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY, type Theme } from "@/lib/theme";
import { ChoiceRow } from "./ChoiceRow";

const LIGHT_QUERY = "(prefers-color-scheme: light)";
const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Watches <html data-theme>, and follows the system setting until the user picks one. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const mq = matchMedia(LIGHT_QUERY);
  const onSystem = () => {
    if (!localStorage.getItem(THEME_KEY)) document.documentElement.dataset.theme = mq.matches ? "light" : "dark";
  };
  mq.addEventListener("change", onSystem);
  return () => {
    observer.disconnect();
    mq.removeEventListener("change", onSystem);
  };
}

const current = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

/** The theme lives on <html data-theme>, set before paint by THEME_SCRIPT; on the server it is unknown. */
export function ThemePicker() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, current, () => null);
  function choose(next: Theme) {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    document.documentElement.dataset.theme = next;
  }
  return <ChoiceRow label="Background" options={OPTIONS} value={theme} onChange={choose} />;
}

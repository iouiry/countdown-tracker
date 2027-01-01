"use client";

import { useSyncExternalStore } from "react";
import { TEXT_KEY, type TextSize } from "@/lib/theme";
import { ChoiceRow } from "./ChoiceRow";

const OPTIONS: { value: TextSize; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
  { value: "largest", label: "Largest" },
];

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-text"] });
  return () => observer.disconnect();
}
const current = () => (document.documentElement.dataset.text as TextSize | undefined) ?? "normal";

/** Everything is sized in rem, so the root font size makes the whole app bigger. */
export function TextSizePicker() {
  const size = useSyncExternalStore<TextSize | null>(subscribe, current, () => null);
  function choose(next: TextSize) {
    try {
      localStorage.setItem(TEXT_KEY, next);
    } catch {}
    document.documentElement.dataset.text = next;
  }
  return <ChoiceRow label="Size of the words" options={OPTIONS} value={size} onChange={choose} />;
}

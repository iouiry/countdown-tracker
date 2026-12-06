"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import type { ReleaseItem, SearchResult } from "@/lib/types";

export function AddButton({
  result,
  onList,
  onAdded,
  className = "",
}: {
  result: SearchResult;
  onList: boolean;
  onAdded: (item: ReleaseItem) => void;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "adding" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  if (onList) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-sm font-semibold text-accent whitespace-nowrap ${className}`}>
        <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
          <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        On your list
      </span>
    );
  }

  async function add() {
    setState("adding");
    setError(null);
    try {
      onAdded(await api.add(result.type, result.sourceId));
      setState("idle");
    } catch (e) {
      setError(errorMessage(e));
      setState("error");
    }
  }

  return (
    <span className={`inline-flex flex-col items-start gap-1 ${className}`}>
      <button
        type="button"
        onClick={add}
        disabled={state === "adding"}
        className="px-4 py-1.5 bg-ink text-paper text-sm font-extrabold uppercase tracking-wider whitespace-nowrap transition-colors hover:bg-accent disabled:opacity-60"
      >
        {state === "adding" ? "Adding…" : state === "error" ? "Try again" : "Add"}
      </button>
      {error && <span className="text-xs font-bold text-accent max-w-56">{error}</span>}
    </span>
  );
}

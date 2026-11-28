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
      <span className={`inline-flex items-center gap-1.5 text-sm text-pulse whitespace-nowrap ${className}`}>
        <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
          <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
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
        className="px-4 py-1.5 rounded-full bg-pulse text-midnight text-sm font-semibold whitespace-nowrap transition-shadow hover:shadow-[0_0_20px_rgb(0_209_178/0.55)] disabled:opacity-60"
      >
        {state === "adding" ? "Adding…" : state === "error" ? "Try again" : "Add"}
      </button>
      {error && <span className="text-xs text-danger max-w-56">{error}</span>}
    </span>
  );
}

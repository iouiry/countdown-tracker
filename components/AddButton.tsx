"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/api-client";
import type { MediaType } from "@/lib/types";
import { addTitle } from "./list-events";

export function AddButton({
  result,
  onList,
  short = false,
  className = "",
}: {
  result: { type: MediaType; sourceId: string; title: string };
  onList: boolean;
  /** Just "Add", where a row has no space for more. */
  short?: boolean;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "adding" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  if (onList) {
    return (
      <span className={`inline-flex items-center gap-1.5 min-h-11 font-bold whitespace-nowrap ${className}`}>
        <svg viewBox="0 0 16 16" className="size-4 text-accent" aria-hidden>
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
      await addTitle(result);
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
        className="btn btn-solid"
        aria-label={state === "idle" ? `Add ${result.title} to my list` : undefined}
      >
        {state === "adding" ? "Adding…" : state === "error" ? "Try again" : short ? "Add" : "Add to my list"}
      </button>
      {error && <span className="text-sm font-bold text-accent max-w-56">{error}</span>}
    </span>
  );
}

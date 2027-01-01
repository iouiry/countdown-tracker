"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { REGIONS, regionName } from "@/lib/regions";
import type { ReleaseItem } from "@/lib/types";

/** Fired on window after the region changes; detail = the re-picked watchlist. */
export const REGION_EVENT = "region-change";
export type RegionChange = { region: string; items: ReleaseItem[] };

/**
 * "Your country: Morocco", in Settings. Picks the country movie release dates
 * are shown for. A native select, so it is keyboard-
 * and screen-reader-friendly and type-to-jump works ("M" for Morocco).
 */
export function RegionPicker() {
  const [region, setRegion] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.status().then((s) => setRegion(s.region), () => setRegion(null));
  }, []);

  async function choose(next: string) {
    const prev = region;
    setRegion(next);
    setSaving(true);
    setError(null);
    try {
      const r = await api.setRegion(next);
      window.dispatchEvent(new CustomEvent<RegionChange>(REGION_EVENT, { detail: { region: r.region, items: r.items } }));
    } catch (e) {
      setRegion(prev);
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (region === null) return null;
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-2">
        <span>
          <span className="block font-bold">Your country</span>
          <span className="block text-muted">Movies open on different days around the world.</span>
        </span>
        <span className="relative">
          <select
            value={region}
            onChange={(e) => choose(e.target.value)}
            disabled={saving}
            aria-busy={saving}
            className="min-h-12 w-full appearance-none rounded-md bg-raise pl-4 pr-10 text-lg font-bold cursor-pointer transition-colors hover:bg-raise focus-visible:outline-offset-0 disabled:cursor-wait disabled:opacity-70 [&>option]:bg-paper [&>option]:text-ink"
          >
            {/* Keep a code from .env.local selectable even if it's not in the list. */}
            {!REGIONS.some(([code]) => code === region) && <option value={region}>{regionName(region)}</option>}
            {REGIONS.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <svg viewBox="0 0 10 6" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-3 text-ink" aria-hidden>
            <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="square" />
          </svg>
        </span>
      </label>
      <p role="status" className="text-muted empty:hidden">{saving ? "Changing the dates…" : ""}</p>
      {error && (
        <p role="alert" className="font-bold text-accent">
          Couldn&apos;t switch: {error}
        </p>
      )}
    </div>
  );
}

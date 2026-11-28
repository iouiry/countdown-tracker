"use client";

import { useState } from "react";
import type { MediaType } from "@/lib/types";

export const TYPE_NAMES: Record<MediaType, string> = { movie: "Movie", tv: "TV", game: "Game" };

/**
 * The palette has a single accent, so media types are told apart by glyph,
 * not by color.
 */
export function TypeIcon({ type, className = "size-4" }: { type: MediaType; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };
  switch (type) {
    case "movie":
      return (
        <svg {...common}>
          <rect x="3" y="9" width="18" height="11" rx="1.5" />
          <path d="M3 9l1.2-4.2 16.4 0L21 9M7.5 4.8 9 9M12.5 4.8 14 9M17.5 4.8 19 9" />
        </svg>
      );
    case "tv":
      return (
        <svg {...common}>
          <rect x="3" y="7" width="18" height="12" rx="2" />
          <path d="M8 3l4 4 4-4M9 21h6" />
        </svg>
      );
    case "game":
      return (
        <svg {...common}>
          <path d="M7 8h10a4.5 4.5 0 014.4 5.4l-.6 2.9a2.5 2.5 0 01-4.3 1.2L14.8 16H9.2l-1.7 1.5a2.5 2.5 0 01-4.3-1.2l-.6-2.9A4.5 4.5 0 017 8z" />
          <path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01" />
        </svg>
      );
  }
}

/** Glyph + type name. */
export function TypeMark({ type }: { type: MediaType }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      <TypeIcon type={type} className="size-4 text-pulse" />
      {TYPE_NAMES[type]}
    </span>
  );
}

export function Poster({
  src,
  title,
  className = "",
}: {
  src: string | null;
  title: string;
  className?: string;
}) {
  // Images to try in order. RAWG crop URLs are an undocumented CDN feature,
  // so if one fails we retry with the original, then show a placeholder.
  const candidates = src ? [...new Set([src, src.replace("/media/crop/600/400/", "/media/")])] : [];
  const [failures, setFailures] = useState<{ src: string | null; count: number }>({ src: null, count: 0 });
  const attempt = failures.src === src ? failures.count : 0;
  const shown = candidates[attempt];
  if (!shown) {
    return (
      <div
        aria-hidden
        className={`bg-midnight border border-line text-pulse grid place-items-center font-display font-bold text-xl ${className}`}
      >
        {title.slice(0, 1)}
      </div>
    );
  }
  return (
    // Plain <img>: posters come from TMDB/RAWG CDNs that already serve sized images.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={shown}
      alt=""
      loading="lazy"
      onError={() => setFailures({ src, count: attempt + 1 })}
      className={`object-cover bg-midnight ${className}`}
    />
  );
}

/** Section heading: mono label, count, and a hairline running to the edge. */
export function GroupHeading({ id, title, count }: { id: string; title: string; count: number }) {
  return (
    <h2 id={id} className="flex items-center gap-3 mb-3">
      <span className="font-display font-semibold text-sm sm:text-base tracking-tight">{title}</span>
      <span className="font-display text-xs text-pulse">{String(count).padStart(2, "0")}</span>
      <span aria-hidden className="h-px flex-1 bg-linear-to-r from-line to-transparent" />
    </h2>
  );
}

"use client";

import { useCallback, useEffect, useRef } from "react";

/** Closing a dialog goes back one entry, which arrives a moment later: that one isn't the user's Back. */
let ownBack = false;

/**
 * A native modal dialog that the browser's (or phone's) Back button closes.
 * Without this, Back would leave the page, which is not what people expect
 * from something that opened on top of it.
 */
export function useDialog(onClosed?: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  /** We added a history entry that hasn't been used up yet. */
  const entry = useRef(false);

  useEffect(() => {
    const onPop = () => {
      if (ownBack) {
        // Every dialog hears this event; the flag goes down after the last of them.
        setTimeout(() => (ownBack = false));
        // Opened again in between: that entry was the one used up, so put it back.
        if (entry.current) window.history.pushState(window.history.state, "");
        return;
      }
      if (!entry.current) return;
      entry.current = false;
      ref.current?.close();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const open = useCallback(() => {
    if (!ref.current || ref.current.open) return;
    ref.current.showModal();
    document.documentElement.style.overflow = "hidden"; // no page scrolling behind it
    window.history.pushState(window.history.state, "");
    entry.current = true;
  }, []);

  const close = useCallback(() => ref.current?.close(), []);

  return {
    open,
    close,
    props: {
      ref,
      onClose: () => {
        document.documentElement.style.overflow = "";
        if (entry.current) {
          entry.current = false;
          ownBack = true;
          window.history.back();
        }
        onClosed?.();
      },
      // A click on the dimmed page around it.
      onClick: (e: React.MouseEvent) => {
        if (e.target === ref.current) ref.current?.close();
      },
    },
  };
}

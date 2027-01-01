"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { NOTICE_EVENT, SHOW_TITLE_EVENT, titleId, type Notice } from "./list-events";

const SHOWN_FOR_MS = 20_000;

/**
 * Says what just happened, at the bottom of the screen, with a way back.
 * Stays long enough to read slowly, and for as long as you're on it.
 */
export function NoticeBar() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [held, setHeld] = useState(false);
  /** The dialog that is open, if any: a message outside it would be covered by it. */
  const [dialog, setDialog] = useState<Element | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const onNotice = (e: Event) => {
      setDialog(document.querySelector("dialog[open]"));
      setNotice((e as CustomEvent<Notice>).detail);
    };
    const onDialogClose = () => setDialog(null);
    window.addEventListener(NOTICE_EVENT, onNotice);
    window.addEventListener("close", onDialogClose, true); // "close" doesn't bubble
    return () => {
      window.removeEventListener(NOTICE_EVENT, onNotice);
      window.removeEventListener("close", onDialogClose, true);
    };
  }, []);

  useEffect(() => {
    if (!notice || held) return;
    const timer = setTimeout(() => setNotice(null), SHOWN_FOR_MS);
    return () => clearTimeout(timer);
  }, [notice, held]);

  function close() {
    setNotice(null);
    setHeld(false);
  }

  function show(key: string) {
    close();
    if (pathname === "/") window.dispatchEvent(new CustomEvent<string>(SHOW_TITLE_EVENT, { detail: key }));
    else router.push(`/#${titleId(key)}`);
  }

  const bar = (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-3 sm:p-6">
      {notice && (
        <div
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className="rise pointer-events-auto flex w-full max-w-2xl flex-wrap items-center gap-x-2 gap-y-2 rounded-md bg-ink py-3 pr-3 pl-5 text-paper shadow-[0_10px_40px_rgb(15_20_50/0.45)]"
        >
          <p className={`min-w-40 flex-1 font-bold ${notice.error ? "underline decoration-accent decoration-2 underline-offset-4" : ""}`}>{notice.text}</p>
          {notice.undo && (
            <button
              type="button"
              onClick={() => {
                const undo = notice.undo!;
                close();
                undo();
              }}
              className="btn bg-gold text-[#0f1432]"
            >
              Undo
            </button>
          )}
          {notice.showKey && !dialog && (
            <button type="button" onClick={() => show(notice.showKey!)} className="btn bg-gold text-[#0f1432]">
              Show me
            </button>
          )}
          <button type="button" onClick={close} className="btn px-3">
            Close
          </button>
        </div>
      )}
    </div>
  );
  return dialog ? createPortal(bar, dialog) : bar;
}

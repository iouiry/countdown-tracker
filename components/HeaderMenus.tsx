"use client";

import { useId, type ReactNode } from "react";
import { HowItWorks } from "./HowItWorks";
import { RegionPicker } from "./RegionPicker";
import { TextSizePicker } from "./TextSizePicker";
import { ThemePicker } from "./ThemePicker";
import { useDialog } from "./useDialog";

/** Help and Settings: a word in the header that opens a simple page on top. */
export function HeaderMenus() {
  return (
    <div className="-mr-3 max-[22rem]:-mr-2 flex items-center">
      <Sheet label="Help" title="How this works">
        <HowItWorks />
        <p className="text-muted">
          Dates can differ from country to country. If yours look wrong, open Settings and choose your country.
        </p>
      </Sheet>
      <Sheet label="Settings" title="Settings">
        <RegionPicker />
        <TextSizePicker />
        <ThemePicker />
      </Sheet>
    </div>
  );
}

function Sheet({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  const dialog = useDialog();
  const id = useId();
  return (
    <>
      <button type="button" onClick={dialog.open} aria-haspopup="dialog" className="btn px-3 max-[22rem]:px-2 hover:bg-raise">
        {label}
      </button>
      <dialog
        {...dialog.props}
        aria-labelledby={id}
        className="details-panel m-auto w-[min(34rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-md bg-paper p-0 text-ink"
      >
        <div className="flex flex-col gap-7 p-5 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <h2 id={id} className="headline text-3xl sm:text-4xl">
              {title}
            </h2>
            <button type="button" onClick={dialog.close} className="btn btn-line">
              Close
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}

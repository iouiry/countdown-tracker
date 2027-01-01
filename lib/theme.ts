export type Theme = "light" | "dark";

export type TextSize = "normal" | "large" | "largest";

/** localStorage key for the size of the words (sets <html data-text>). */
export const TEXT_KEY = "text-size";

/** localStorage key for an explicit choice. No key = follow the system setting. */
export const THEME_KEY = "theme";

/**
 * Runs inline in <head> before first paint: puts the saved theme (or the
 * system's) on <html data-theme>. Without JS the page stays dark.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t;var s=localStorage.getItem("${TEXT_KEY}");if(s==="large"||s==="largest")document.documentElement.dataset.text=s}catch(e){}`;

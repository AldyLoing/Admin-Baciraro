export type Theme = "light" | "dark";
export const DEFAULT_THEME: Theme = "light";
export const THEME_STORAGE_KEY = "baciraro-theme";
export const THEME_EVENT = "baciraro-theme-change";

/** Dijalankan di <head> sebelum React; jangan memakai impor apa pun di dalam string ini. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t="${DEFAULT_THEME}"}if(t==="dark"){document.documentElement.dataset.theme="dark"}}catch(e){}`;

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* mode privat: abaikan */ }
  window.dispatchEvent(new Event(THEME_EVENT));
}

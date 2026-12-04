"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, THEME_EVENT, getTheme, type Theme } from "@/lib/theme";

function subscribe(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
}

/** Tema aktif di klien; "light" saat render server. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, () => DEFAULT_THEME);
}

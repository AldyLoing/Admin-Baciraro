"use client";

import { useSyncExternalStore } from "react";
import { isoLocal } from "@/lib/admin/due";

const noop = () => () => {};
/** "YYYY-MM-DD" hari ini di klien; null saat render server (hindari hydration mismatch). */
export function useTodayIso(): string | null {
  return useSyncExternalStore(noop, () => isoLocal(new Date()), () => null);
}

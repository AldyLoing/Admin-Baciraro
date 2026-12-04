"use client";

import Icon from "@/components/ui/Icon";
import { setTheme } from "@/lib/theme";
import { useTheme } from "@/lib/use-theme";
import { cn } from "@/lib/utils";

export default function ThemeToggle() {
  const theme = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] text-ink hover:bg-surface-2"
    >
      <Icon name="moon" className="h-[18px] w-[18px]" />
      <span className="flex-1 text-left">Tema gelap</span>
      <span aria-hidden className={cn("relative h-5 w-9 rounded-full transition", dark ? "bg-brand" : "bg-line-2")}>
        <span className={cn("absolute top-0 h-5 w-5 rounded-full bg-surface transition-all", dark ? "left-4" : "left-0")} />
      </span>
    </button>
  );
}

"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Tooltip({
  label,
  enabled = true,
  side = "right",
  children,
}: {
  readonly label: string;
  readonly enabled?: boolean;
  readonly side?: "right" | "top" | "bottom";
  readonly children: ReactNode;
}) {
  if (!enabled) return <>{children}</>;

  const posClass =
    side === "right"
      ? "left-full top-1/2 ml-2.5 -translate-y-1/2"
      : side === "top"
        ? "bottom-full left-1/2 mb-2 -translate-x-1/2"
        : "top-full left-1/2 mt-2 -translate-x-1/2";

  return (
    <span className="group/tip relative inline-flex w-full">
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 whitespace-nowrap rounded-md bg-[#172033] px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100",
          posClass,
        )}
      >
        {label}
      </span>
    </span>
  );
}

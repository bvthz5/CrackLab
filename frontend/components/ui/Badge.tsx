import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "error";

const TONE_MAP: Record<BadgeTone, string> = {
  neutral: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
  accent: "bg-[#EDF2FF] text-[#2746A6] border-[#C7D6FE]",
  success: "bg-[#ECFDF5] text-[#15803D] border-[#BBF7D0]",
  warning: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  error: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
};

export function Badge({
  tone = "neutral",
  mono = false,
  className,
  children,
}: {
  readonly tone?: BadgeTone;
  readonly mono?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4",
        mono && "font-mono",
        TONE_MAP[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

import { cn } from "@/lib/cn";

export type ProgressTone = "accent" | "success" | "warning" | "error";

const FILL_MAP: Record<ProgressTone, string> = {
  accent: "bg-[#3157C8]",
  success: "bg-[#15803D]",
  warning: "bg-[#D97706]",
  error: "bg-[#DC2626]",
};

export function ProgressBar({
  value,
  max = 100,
  tone = "accent",
  size = "sm",
  label,
  className,
}: {
  readonly value: number;
  readonly max?: number;
  readonly tone?: ProgressTone;
  readonly size?: "xs" | "sm" | "md";
  readonly label?: string;
  readonly className?: string;
}) {
  const safePct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  const hClass = size === "xs" ? "h-1.5" : size === "md" ? "h-2.5" : "h-2";

  return (
    <div
      role="progressbar"
      aria-valuenow={safePct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Progress"}
      className={cn("w-full overflow-hidden rounded-full bg-[#E8EEF6]", hClass, className)}
    >
      <div
        className={cn("h-full rounded-full transition-all duration-300", FILL_MAP[tone])}
        style={{ width: `${safePct}%` }}
      />
    </div>
  );
}

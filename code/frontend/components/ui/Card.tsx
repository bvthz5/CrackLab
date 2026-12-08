import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  readonly padding?: "none" | "sm" | "md" | "lg";
  readonly interactive?: boolean;
}

const PADDING_MAP = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
} as const;

export function Card({
  padding = "md",
  interactive = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[#E5EAF1] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
        interactive &&
          "transition-all duration-150 hover:border-[#C7D6FE] hover:shadow-[0_4px_14px_rgba(49,87,200,0.07)]",
        PADDING_MAP[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
  readonly className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="space-y-0.5">
        <h2 className="text-base font-semibold tracking-tight text-[#172033]">{title}</h2>
        {description && <p className="text-xs text-[#64748B]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

"use client";

import { AlertCircle, CheckCircle2, Info, RefreshCw, AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  readonly icon?: ReactNode;
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
  readonly className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D5DDE8] bg-white px-6 py-10 text-center",
        className,
      )}
    >
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3F6FA] text-[#64748B]">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#172033]">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#64748B]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({
  rows = 3,
  className,
}: {
  readonly rows?: number;
  readonly className?: string;
}) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 animate-pulse rounded-xl border border-[#E5EAF1] bg-white p-4"
        >
          <div className="h-3.5 w-1/3 rounded bg-[#E8EEF6]" />
          <div className="mt-3 h-3 w-2/3 rounded bg-[#F1F5F9]" />
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({
  title = "Unable to load data",
  message,
  onRetry,
  className,
}: {
  readonly title?: string;
  readonly message: string;
  readonly onRetry?: () => void;
  readonly className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 text-sm text-[#991B1B]",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
        <div>
          <p className="text-xs font-semibold text-[#991B1B]">{title}</p>
          <p className="mt-0.5 text-xs text-[#B91C1C]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          size="xs"
          variant="outline"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3 w-3" />}
        >
          Retry
        </Button>
      )}
    </div>
  );
}

export function StatusAlert({
  tone = "info",
  title,
  children,
  className,
}: {
  readonly tone?: "info" | "success" | "warning" | "error";
  readonly title?: string;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  const styles = {
    info: {
      wrap: "border-[#C7D6FE] bg-[#EDF2FF] text-[#1E3A8A]",
      icon: <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#3157C8]" />,
    },
    success: {
      wrap: "border-[#BBF7D0] bg-[#ECFDF5] text-[#166534]",
      icon: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />,
    },
    warning: {
      wrap: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
      icon: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />,
    },
    error: {
      wrap: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
      icon: <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />,
    },
  }[tone];

  return (
    <div
      role={tone === "error" || tone === "warning" ? "alert" : "status"}
      className={cn("flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs", styles.wrap, className)}
    >
      {styles.icon}
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

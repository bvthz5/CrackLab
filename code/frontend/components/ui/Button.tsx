"use client";

import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly loading?: boolean;
  readonly leftIcon?: ReactNode;
  readonly rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#3157C8] text-white border border-transparent shadow-xs hover:bg-[#2647AD] active:bg-[#1E3A8A]",
  secondary:
    "bg-[#EDF2FF] text-[#24429E] border border-[#C7D6FE] hover:bg-[#E0E9FF] active:bg-[#D4E1FF]",
  outline:
    "bg-white text-[#172033] border border-[#D8E0EB] shadow-2xs hover:bg-[#F8FAFC] hover:border-[#C2CEDE]",
  ghost: "bg-transparent text-[#475569] border border-transparent hover:bg-[#F1F5F9] hover:text-[#172033]",
  danger:
    "bg-[#DC2626] text-white border border-transparent shadow-xs hover:bg-[#B91C1C] active:bg-[#991B1B]",
  success:
    "bg-[#15803D] text-white border border-transparent shadow-xs hover:bg-[#166534] active:bg-[#14532D]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "h-7 px-2.5 text-xs gap-1.5 rounded-md",
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-9.5 px-4 text-sm gap-2 rounded-lg",
  lg: "h-11 px-5 text-sm gap-2 rounded-lg",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center font-medium transition-colors duration-150",
        "disabled:cursor-not-allowed disabled:opacity-50",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" /> : leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
}

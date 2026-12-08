"use client";

import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

const BASE_CONTROL =
  "w-full rounded-lg border border-[#D8E0EB] bg-white px-3 py-2 text-sm text-[#172033] placeholder:text-[#94A3B8] transition-colors duration-150 hover:border-[#B6C2D3] focus:border-[#3157C8] focus:outline-none focus:ring-2 focus:ring-[#3157C8]/15 disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]";

export function Field({
  label,
  htmlFor,
  required,
  helper,
  error,
  children,
  className,
}: {
  readonly label: string;
  readonly htmlFor?: string;
  readonly required?: boolean;
  readonly helper?: string;
  readonly error?: string | null;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-medium text-[#334155]"
      >
        {label}
        {required && <span className="ml-0.5 text-[#B91C1C]">*</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-[#B91C1C]">
          {error}
        </p>
      ) : helper ? (
        <p className="text-[11px] text-[#64748B]">{helper}</p>
      ) : null}
    </div>
  );
}

export function Input({
  className,
  hasError,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { readonly hasError?: boolean }) {
  return (
    <input
      aria-invalid={hasError || undefined}
      className={cn(
        BASE_CONTROL,
        hasError && "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15",
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  hasError,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { readonly hasError?: boolean }) {
  return (
    <select
      aria-invalid={hasError || undefined}
      className={cn(
        BASE_CONTROL,
        "cursor-pointer pr-8",
        hasError && "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className,
  hasError,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { readonly hasError?: boolean }) {
  return (
    <textarea
      aria-invalid={hasError || undefined}
      className={cn(
        BASE_CONTROL,
        "leading-relaxed",
        hasError && "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15",
        className,
      )}
      {...props}
    />
  );
}

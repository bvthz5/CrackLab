"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CheckSquare,
  Cpu,
  FilePenLine,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/services/api";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/notes", label: "Notes", icon: BookOpen },
  { href: "/mcq-lab", label: "MCQ Lab", icon: CheckSquare },
  { href: "/written-exam", label: "Written Exam Lab", icon: FilePenLine },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  const aiStatus = useQuery({
    queryKey: ["ai", "status"],
    queryFn: api.getAIStatus,
    refetchInterval: 30_000,
    retry: 0,
  });

  const aiReady = Boolean(aiStatus.data?.reachable && aiStatus.data?.model_available);
  const aiConnected = Boolean(aiStatus.data?.reachable);
  const aiTestActive = pathname.startsWith("/ai-test");

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3">
        <Link
          href="/"
          className="flex items-center gap-2 text-base font-bold tracking-tight text-slate-900 dark:text-slate-100"
        >
          <ShieldCheck className="h-5 w-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <span>CrackLab</span>
        </Link>

        <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-sky-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <Link
          href="/ai-test"
          title="Inspect local Ollama status and run prompt tests"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            aiTestActive
              ? "border-sky-600 bg-sky-600 text-white"
              : aiReady
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                : aiConnected
                  ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              aiReady ? "bg-emerald-500" : aiConnected ? "bg-amber-500" : "bg-rose-500"
            }`}
          />
          <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{aiStatus.data?.configured_model ?? "AI Test"}</span>
        </Link>
      </div>
    </header>
  );
}

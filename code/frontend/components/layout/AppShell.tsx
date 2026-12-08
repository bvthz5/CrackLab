"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Menu,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { GlobalSearchBar } from "@/components/layout/GlobalSearchBar";
import { getRouteMeta, NAV_SECTIONS } from "@/components/layout/navigation";
import { Tooltip } from "@/components/ui/Tooltip";
import { cn } from "@/lib/cn";
import { api } from "@/services/api";

const SIDEBAR_STORAGE_KEY = "cracklab.sidebar.collapsed";

export function AppShell({ children }: { readonly children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Restore saved sidebar preference after hydration
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const aiStatus = useQuery({
    queryKey: ["ai", "status"],
    queryFn: api.getAIStatus,
    refetchInterval: 45_000,
    retry: 0,
  });

  const readiness = useQuery({
    queryKey: ["health", "ready"],
    queryFn: api.getReadiness,
    refetchInterval: 45_000,
    retry: 0,
  });

  const aiConnected = Boolean(aiStatus.data?.reachable);
  const aiReady = Boolean(aiStatus.data?.reachable && aiStatus.data?.model_available);
  const dbDegraded =
    readiness.isError || (readiness.data !== undefined && readiness.data.database.status !== "ok");

  const { title, breadcrumbs } = getRouteMeta(pathname);

  const renderNavList = (isCollapsedDesktop: boolean) => (
    <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_SECTIONS.map((section) => (
        <div key={section.title} className="space-y-1">
          {!isCollapsedDesktop ? (
            <p className="px-2.5 pb-1 text-[10.5px] font-semibold tracking-wider text-[#94A3B8]">
              {section.title}
            </p>
          ) : (
            <div className="mx-auto my-2 h-px w-6 bg-[#E5EAF1]" />
          )}
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`) ||
                    (item.href === "/ai-status" && pathname === "/ai-test");

              const linkEl = (
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors duration-150",
                    isCollapsedDesktop && "justify-center px-0",
                    isActive
                      ? "bg-[#EDF2FF] text-[#3157C8]"
                      : "text-[#475569] hover:bg-[#F3F6FA] hover:text-[#172033]",
                  )}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-[#3157C8]"
                    />
                  )}
                  <Icon
                    className={cn(
                      "h-[18px] w-[18px] shrink-0",
                      isActive ? "text-[#3157C8]" : "text-[#64748B] group-hover:text-[#172033]",
                    )}
                    aria-hidden="true"
                  />
                  {!isCollapsedDesktop && <span className="truncate">{item.label}</span>}
                </Link>
              );

              return (
                <li key={item.href}>
                  <Tooltip label={item.label} enabled={isCollapsedDesktop}>
                    {linkEl}
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-[#F8FAFC] text-[#172033]">
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#3157C8] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-[#E5EAF1] bg-white transition-[width] duration-200 lg:flex",
          collapsed ? "w-[72px]" : "w-[248px]",
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            "flex h-16 items-center border-b border-[#E5EAF1] px-4",
            collapsed ? "justify-center px-2" : "justify-between",
          )}
        >
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3157C8] text-white shadow-xs">
              <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
            </div>
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <p className="font-display text-[15px] font-bold tracking-tight text-[#172033]">
                  CrackLab
                </p>
                <p className="truncate text-[10.5px] font-medium text-[#64748B]">
                  Azure Exam Studio
                </p>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="cursor-pointer rounded-md p-1 text-[#64748B] transition-colors hover:bg-[#F3F6FA] hover:text-[#172033]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {renderNavList(collapsed)}

        {/* Sidebar Footer */}
        <div className="border-t border-[#E5EAF1] p-3">
          {collapsed ? (
            <Tooltip label="Expand sidebar">
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Expand sidebar"
                className="flex h-9 w-full cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F3F6FA] hover:text-[#172033]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </Tooltip>
          ) : (
            <div className="rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] px-3 py-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#475569]">Local Engine</span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-semibold",
                    aiReady
                      ? "text-[#15803D]"
                      : aiConnected
                        ? "text-[#B45309]"
                        : "text-[#B91C1C]",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      aiReady ? "bg-[#16A34A]" : aiConnected ? "bg-[#D97706]" : "bg-[#DC2626]",
                    )}
                  />
                  {aiReady ? "Ready" : aiConnected ? "Model Missing" : "Offline"}
                </span>
              </div>
              <p className="mt-1 truncate font-mono text-[11px] text-[#64748B]">
                {aiStatus.data?.configured_model ?? "Ollama"} · PG Local
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-[#E5EAF1] px-4">
              <Link href="/" className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3157C8] text-white">
                  <ShieldCheck className="h-[18px] w-[18px]" />
                </div>
                <span className="font-display text-[15px] font-bold text-[#172033]">CrackLab</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavList(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E5EAF1] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="cursor-pointer rounded-lg p-2 text-[#475569] hover:bg-[#F3F6FA] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-[11px] text-[#64748B] sm:flex">
                {breadcrumbs.map((crumb, idx) => (
                  <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                    {idx > 0 && <span className="text-[#CBD5E1]">/</span>}
                    {crumb.href ? (
                      <Link href={crumb.href} className="hover:text-[#3157C8]">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className={idx === breadcrumbs.length - 1 ? "text-[#475569]" : ""}>
                        {crumb.label}
                      </span>
                    )}
                  </span>
                ))}
              </nav>
              <h1 className="truncate font-display text-base font-semibold tracking-tight text-[#172033] sm:text-[17px]">
                {title}
              </h1>
            </div>
          </div>

          <div className="hidden flex-1 justify-center px-4 md:flex">
            <GlobalSearchBar />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {dbDegraded && (
              <Link
                href="/settings"
                title="Database or backend service needs attention"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">System Issue</span>
              </Link>
            )}

            <Link
              href="/ai-status"
              title="View Local AI Status and Ollama diagnostics"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                aiReady
                  ? "border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D] hover:bg-[#DCFCE7]"
                  : aiConnected
                    ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]"
                    : "border-[#E5EAF1] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]",
              )}
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  aiReady ? "bg-[#16A34A]" : aiConnected ? "bg-[#D97706]" : "bg-[#DC2626]",
                )}
              />
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden font-mono sm:inline">
                {aiStatus.data?.configured_model ?? "Local AI"}
              </span>
            </Link>

            <Link
              href="/settings"
              aria-label="Settings"
              title="Settings"
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5EAF1] text-[#475569] transition-colors hover:bg-[#F3F6FA] hover:text-[#172033]",
                pathname === "/settings" && "border-[#C7D6FE] bg-[#EDF2FF] text-[#3157C8]",
              )}
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Mobile Global Search Bar */}
        <div className="border-b border-[#E5EAF1] bg-white px-4 py-2.5 md:hidden">
          <GlobalSearchBar />
        </div>

        {/* Main Content */}
        <main id="main-content" className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

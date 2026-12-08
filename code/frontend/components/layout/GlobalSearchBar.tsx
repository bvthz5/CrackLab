"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  FileCode2,
  FolderOpen,
  Hash,
  Loader2,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { api } from "@/services/api";
import type { GlobalSearchHit } from "@/types/api";

const HIT_ICONS: Record<GlobalSearchHit["type"], typeof BookOpen> = {
  note: BookOpen,
  topic: Hash,
  resource: FolderOpen,
  template: FileCode2,
  question: CheckSquare,
};

export function GlobalSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 220);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  const searchQuery = useQuery({
    queryKey: ["global-search", "preview", debounced],
    queryFn: () => api.globalSearch({ q: debounced, limit: 4 }),
    enabled: debounced.length >= 2,
    staleTime: 10_000,
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <form onSubmit={handleSubmit} role="search" aria-label="Global search">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-[#94A3B8]"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search notes, topics, resources, MCQs..."
            aria-label="Search across CrackLab"
            className="h-9 w-full rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] pl-9 pr-14 text-xs text-[#172033] placeholder:text-[#94A3B8] transition-all focus:border-[#3157C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3157C8]/15"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setDebounced("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2.5 cursor-pointer rounded p-0.5 text-[#94A3B8] hover:text-[#475569]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-[#DCE3EE] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#64748B] sm:inline-block">
              Ctrl K
            </kbd>
          )}
        </div>
      </form>

      {open && debounced.length >= 2 && (
        <div className="absolute right-0 left-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-[#E5EAF1] bg-white shadow-xl">
          {searchQuery.isLoading ? (
            <div className="flex items-center gap-2 px-4 py-4 text-xs text-[#64748B]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3157C8]" />
              Searching CrackLab database...
            </div>
          ) : searchQuery.isError ? (
            <div className="px-4 py-3 text-xs text-[#B91C1C]">
              Search unavailable. Check backend connection.
            </div>
          ) : searchQuery.data && searchQuery.data.results.length === 0 ? (
            <div className="px-4 py-4 text-xs text-[#64748B]">
              No matches found for &ldquo;{debounced}&rdquo;.
            </div>
          ) : (
            <>
              <ul className="max-h-80 divide-y divide-[#F1F5F9] overflow-y-auto">
                {(searchQuery.data?.results ?? []).slice(0, 8).map((hit) => {
                  const Icon = HIT_ICONS[hit.type];
                  return (
                    <li key={`${hit.type}-${hit.id}`}>
                      <Link
                        href={hit.href}
                        onClick={() => setOpen(false)}
                        className="flex items-start gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-[#F8FAFC]"
                      >
                        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EDF2FF] text-[#3157C8]">
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-medium text-[#172033]">
                              {hit.title}
                            </span>
                            {hit.certification_code && (
                              <Badge tone="accent" mono>
                                {hit.certification_code}
                              </Badge>
                            )}
                          </div>
                          {hit.snippet && (
                            <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                              {hit.snippet}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-[10px] capitalize text-[#94A3B8]">
                          {hit.type}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <Link
                href={`/search?q=${encodeURIComponent(debounced)}`}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-t border-[#E5EAF1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#3157C8] hover:bg-[#EDF2FF]"
              >
                <span>
                  View all {searchQuery.data?.total ?? 0} result
                  {(searchQuery.data?.total ?? 0) === 1 ? "" : "s"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

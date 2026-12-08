"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  FileCode2,
  FolderOpen,
  Hash,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  Select,
  Tabs,
} from "@/components/ui";
import { api } from "@/services/api";
import type { GlobalSearchHit, GlobalSearchScope } from "@/types/api";

const HIT_META: Record<
  GlobalSearchHit["type"],
  { readonly label: string; readonly icon: typeof BookOpen }
> = {
  note: { label: "Note", icon: BookOpen },
  topic: { label: "Topic", icon: Hash },
  resource: { label: "Resource", icon: FolderOpen },
  template: { label: "Template", icon: FileCode2 },
  question: { label: "Question", icon: CheckSquare },
};

function SearchPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialQ = searchParams.get("q") ?? "";
  const [inputValue, setInputValue] = useState(initialQ);
  const [activeQuery, setActiveQuery] = useState(initialQ);
  const [scope, setScope] = useState<GlobalSearchScope>("all");
  const [certId, setCertId] = useState("");

  useEffect(() => {
    const q = searchParams.get("q") ?? "";
    setInputValue(q);
    setActiveQuery(q);
  }, [searchParams]);

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const searchQuery = useQuery({
    queryKey: ["global-search", "page", activeQuery, scope, certId],
    queryFn: () =>
      api.globalSearch({
        q: activeQuery,
        scope,
        certificationId: certId || undefined,
        limit: 30,
      }),
    enabled: activeQuery.trim().length > 0,
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    setActiveQuery(cleaned);
    router.replace(cleaned ? `/search?q=${encodeURIComponent(cleaned)}` : "/search");
  };

  const data = searchQuery.data;

  return (
    <div className="space-y-6">
      <Card padding="lg" className="space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <Input
              type="search"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search notes, exam topics, learning resources, templates, or approved MCQs..."
              className="pl-10"
            />
          </div>

          <Select
            aria-label="Filter by certification"
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
            className="sm:w-48"
          >
            <option value="">All Certifications</option>
            {(certsQuery.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </Select>

          <Button type="submit" leftIcon={<Search className="h-4 w-4" />}>
            Search
          </Button>
        </form>

        <Tabs
          value={scope}
          onChange={setScope}
          items={[
            { id: "all", label: "All Results", count: data?.total },
            { id: "notes", label: "Notes", count: data?.counts.notes },
            { id: "topics", label: "Topics", count: data?.counts.topics },
            { id: "resources", label: "Resources", count: data?.counts.resources },
            { id: "templates", label: "Templates", count: data?.counts.templates },
            { id: "questions", label: "Question Bank", count: data?.counts.questions },
          ]}
        />
      </Card>

      {!activeQuery.trim() ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="Search your entire CrackLab knowledge base"
          description="Type a keyword like RBAC, VNet, Storage, Key Vault, or Pipelines to query live PostgreSQL records across notes, syllabus topics, resources, templates, and approved MCQs."
        />
      ) : searchQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : searchQuery.isError ? (
        <ErrorBanner
          title="Search failed"
          message={
            searchQuery.error instanceof Error
              ? searchQuery.error.message
              : "Could not reach /api/search."
          }
          onRetry={() => void searchQuery.refetch()}
        />
      ) : data && data.results.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title={`No results for "${activeQuery}"`}
          description="Try a broader Azure service term, switch the scope filter to All Results, or clear the certification filter."
        />
      ) : (
        <div className="space-y-2.5">
          {(data?.results ?? []).map((hit) => {
            const meta = HIT_META[hit.type];
            const Icon = meta.icon;
            return (
              <Link key={`${hit.type}-${hit.id}`} href={hit.href} className="block">
                <Card padding="md" interactive>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EDF2FF] text-[#3157C8]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[#172033]">{hit.title}</h3>
                          <Badge tone="neutral">{meta.label}</Badge>
                          {hit.certification_code && (
                            <Badge tone="accent" mono>
                              {hit.certification_code}
                            </Badge>
                          )}
                          {hit.badge && <Badge tone="neutral">{hit.badge}</Badge>}
                        </div>
                        {hit.snippet && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-[#64748B]">
                            {hit.snippet}
                          </p>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-[#94A3B8]" />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <SearchPageInner />
    </Suspense>
  );
}

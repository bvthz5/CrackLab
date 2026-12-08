"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Suspense, useState } from "react";
import { ResourceUploader } from "@/components/notes/ResourceUploader";
import { Card, ErrorBanner, LoadingSkeleton, Select } from "@/components/ui";
import { api } from "@/services/api";

function ResourcesLibraryInner() {
  const [certId, setCertId] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const resourcesQuery = useQuery({
    queryKey: ["resources", certId, resourceType, statusFilter, search],
    queryFn: () =>
      api.getResources({
        certificationId: certId || undefined,
        resourceType: resourceType || undefined,
        processingStatus: statusFilter || undefined,
        q: search.trim() || undefined,
      }),
  });

  const resources = resourcesQuery.data ?? [];
  const completedCount = resources.filter((r) => r.processing_status === "completed").length;
  const failedCount = resources.filter((r) => r.processing_status === "failed").length;
  const totalChunks = resources.reduce((sum, r) => sum + r.chunk_count, 0);

  return (
    <div className="space-y-6">
      {/* Library Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">Indexed Resources</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#172033]">
            {resources.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {completedCount} completed · {failedCount} failed
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">Searchable Knowledge Chunks</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#3157C8]">
            {totalChunks}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Heading-aware &amp; SHA-256 verified</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">Supported Ingestion Formats</p>
          <p className="mt-1.5 font-mono text-sm font-semibold text-[#172033]">
            PDF · DOCX · MD · TXT · URL
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">SSRF-hardened Microsoft Learn support</p>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter resources by title, description, or topic..."
              aria-label="Filter resources"
              className="h-9 w-full rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#172033] placeholder:text-[#94A3B8] focus:border-[#3157C8] focus:bg-white focus:outline-none"
            />
          </div>

          <Select
            aria-label="Filter by certification"
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
            className="w-44 py-1.5 text-xs"
          >
            <option value="">All Certifications</option>
            {(certsQuery.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by type"
            value={resourceType}
            onChange={(e) => setResourceType(e.target.value)}
            className="w-40 py-1.5 text-xs"
          >
            <option value="">All Formats</option>
            <option value="pdf">PDF</option>
            <option value="docx">DOCX</option>
            <option value="markdown">Markdown</option>
            <option value="text">Text</option>
            <option value="microsoft_learn">Microsoft Learn</option>
            <option value="url">Web URL</option>
            <option value="exam_template">Exam Template</option>
          </Select>

          <Select
            aria-label="Filter by processing status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-36 py-1.5 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
          </Select>
        </div>
      </Card>

      {resourcesQuery.isError ? (
        <ErrorBanner
          title="Could not load learning resources"
          message={
            resourcesQuery.error instanceof Error
              ? resourcesQuery.error.message
              : "Backend request failed."
          }
          onRetry={() => void resourcesQuery.refetch()}
        />
      ) : resourcesQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <ResourceUploader
          certifications={certsQuery.data ?? []}
          selectedCertId={certId}
          resources={resources}
        />
      )}
    </div>
  );
}

export default function ResourcesPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <ResourcesLibraryInner />
    </Suspense>
  );
}

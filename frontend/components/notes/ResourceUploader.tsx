"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  FileUp,
  Globe,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "@/services/api";
import type { CertificationRead, ResourceRead } from "@/types/api";

interface Props {
  readonly certifications: readonly CertificationRead[];
  readonly selectedCertId: string;
  readonly selectedDomainId?: string;
  readonly resources: readonly ResourceRead[];
}

function ResourceChunkPreview({ resourceId }: { readonly resourceId: string }) {
  const chunksQuery = useQuery({
    queryKey: ["resource-chunks", resourceId],
    queryFn: () => api.getResourceChunks(resourceId),
  });

  if (chunksQuery.isLoading) {
    return <p className="p-3 text-xs text-slate-500">Loading extracted chunks...</p>;
  }
  const chunks = chunksQuery.data ?? [];
  if (chunks.length === 0) {
    return <p className="p-3 text-xs text-slate-500">No chunks extracted yet.</p>;
  }

  return (
    <div className="max-h-64 space-y-2 overflow-y-auto border-t border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
      {chunks.map((c) => (
        <div
          key={c.id}
          className="rounded-md border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Chunk #{c.chunk_index + 1} · {c.section_heading || c.heading_path}
            </span>
            <span className="font-mono">
              {c.page_number ? `Page ${c.page_number} · ` : ""}~{c.token_estimate} tok
              {c.has_code_or_table ? " · code/table" : ""}
            </span>
          </div>
          <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[11px] text-slate-600 dark:text-slate-400">
            {c.content_text}
          </p>
        </div>
      ))}
    </div>
  );
}

export function ResourceUploader({
  certifications,
  selectedCertId,
  selectedDomainId = "",
  resources,
}: Props) {
  const queryClient = useQueryClient();
  const [uploadDomainId, setUploadDomainId] = useState(selectedDomainId);
  const [fileTitle, setFileTitle] = useState("");
  const [fileDescription, setFileDescription] = useState("");
  const [resourceType, setResourceType] = useState<"pdf" | "docx" | "markdown" | "text" | "exam_template">("pdf");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  const [url, setUrl] = useState("");
  const [urlTitle, setUrlTitle] = useState("");
  const [urlDescription, setUrlDescription] = useState("");

  const [expandedResourceId, setExpandedResourceId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ readonly kind: "ok" | "error"; readonly text: string } | null>(null);

  const activeCert = certifications.find((c) => c.id === selectedCertId);
  const effectiveDomainId = uploadDomainId || selectedDomainId;

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["resources"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (selectedFiles.length === 0) {
        throw new Error("Select one or more PDF, DOCX, TXT, or Markdown files first.");
      }
      if (selectedFiles.length === 1) {
        const single = selectedFiles[0];
        if (!single) throw new Error("No file selected.");
        const formData = new FormData();
        formData.append("file", single);
        formData.append("resource_type", resourceType);
        if (fileTitle.trim()) formData.append("title", fileTitle.trim());
        if (fileDescription.trim()) formData.append("description", fileDescription.trim());
        if (selectedCertId) formData.append("certification_id", selectedCertId);
        if (effectiveDomainId) formData.append("domain_id", effectiveDomainId);
        const res = await api.uploadResourceFile(formData);
        return `Ingested "${res.title}" (${res.resource_type.toUpperCase()}, ${res.chunk_count} chunks, v${res.source_version}).`;
      }

      const batchForm = new FormData();
      for (const f of selectedFiles) {
        batchForm.append("files", f);
      }
      batchForm.append("resource_type", resourceType);
      if (fileDescription.trim()) batchForm.append("description", fileDescription.trim());
      if (selectedCertId) batchForm.append("certification_id", selectedCertId);
      if (effectiveDomainId) batchForm.append("domain_id", effectiveDomainId);
      const batch = await api.uploadMultipleResources(batchForm);
      const parts = [`Uploaded ${batch.uploaded.length} file(s)`];
      if (batch.duplicates.length > 0) parts.push(`${batch.duplicates.length} duplicate(s) skipped`);
      if (batch.failed.length > 0) {
        parts.push(
          `${batch.failed.length} failed (${batch.failed.map((x) => `${x.filename}: ${x.reason}`).join("; ")})`,
        );
      }
      return parts.join(" · ");
    },
    onSuccess: (summary) => {
      setFeedback({ kind: "ok", text: summary });
      setSelectedFiles([]);
      setFileTitle("");
      setFileDescription("");
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ kind: "error", text: err.message }),
  });

  const urlMutation = useMutation({
    mutationFn: () =>
      api.ingestResourceUrl({
        url: url.trim(),
        title: urlTitle.trim() || undefined,
        description: urlDescription.trim() || undefined,
        certification_id: selectedCertId || undefined,
        domain_id: effectiveDomainId || undefined,
      }),
    onSuccess: (res) => {
      setFeedback({
        kind: "ok",
        text: `Retrieved "${res.title}" (${res.chunk_count} chunks) from ${res.source_url ?? url}.`,
      });
      setUrl("");
      setUrlTitle("");
      setUrlDescription("");
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ kind: "error", text: err.message }),
  });

  const reprocessMutation = useMutation({
    mutationFn: ({ id, refresh }: { id: string; refresh: boolean }) =>
      api.reprocessResource(id, refresh),
    onSuccess: (res) => {
      setFeedback({
        kind: "ok",
        text: `Processed "${res.title}" (v${res.source_version}, ${res.chunk_count} chunks).`,
      });
      invalidateAll();
      void queryClient.invalidateQueries({ queryKey: ["resource-chunks", res.id] });
    },
    onError: (err: Error) => setFeedback({ kind: "error", text: err.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteResource(id),
    onSuccess: (res) => {
      setFeedback({ kind: "ok", text: `Deleted resource "${res.title}".` });
      setConfirmDeleteId(null);
      if (expandedResourceId === res.resource_id) setExpandedResourceId(null);
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ kind: "error", text: err.message }),
  });

  const handleFileSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    uploadMutation.mutate();
  };

  const handleUrlSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!url.trim()) return;
    urlMutation.mutate();
  };

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Learning Resources &amp; Document Library</h2>
          <p className="text-xs text-slate-500">
            Supported formats: <strong>PDF (.pdf)</strong>, <strong>Word (.docx)</strong>,{" "}
            <strong>Text (.txt)</strong>, <strong>Markdown (.md)</strong>, and explicit{" "}
            <strong>Microsoft Learn / Azure documentation URLs</strong> for{" "}
            {activeCert ? activeCert.code : "all certifications"}.
          </p>
        </div>

        <select
          aria-label="Target exam domain for new uploads"
          value={effectiveDomainId}
          onChange={(e) => setUploadDomainId(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">Assign Domain: Auto / General</option>
          {activeCert?.domains.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} — {d.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Single or Multi-File Upload */}
        <form
          onSubmit={handleFileSubmit}
          className="space-y-2.5 rounded-lg border border-slate-200 p-4 dark:border-slate-800"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            <FileUp className="h-3.5 w-3.5 text-sky-600" />
            Upload Study Files (Single or Multiple)
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={resourceType}
              onChange={(e) =>
                setResourceType(
                  e.target.value as "pdf" | "docx" | "markdown" | "text" | "exam_template",
                )
              }
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="pdf">Study PDF (.pdf)</option>
              <option value="docx">Word Document (.docx)</option>
              <option value="markdown">Markdown Notes (.md)</option>
              <option value="text">Text Notes (.txt)</option>
              <option value="exam_template">Exam Template (PDF/DOCX/MD/TXT)</option>
            </select>

            <input
              type="text"
              value={fileTitle}
              onChange={(e) => setFileTitle(e.target.value)}
              disabled={selectedFiles.length > 1}
              placeholder={
                selectedFiles.length > 1 ? "Titles auto-derived for multi-file" : "Optional resource title"
              }
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <input
            type="text"
            value={fileDescription}
            onChange={(e) => setFileDescription(e.target.value)}
            placeholder="Optional description (e.g. Official AZ-104 networking lab notes)"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />

          <input
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md,.markdown"
            onChange={(e) => setSelectedFiles(Array.from(e.target.files ?? []))}
            className="block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-sky-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-sky-700 hover:file:bg-sky-100 dark:file:bg-sky-950 dark:file:text-sky-300"
          />

          {selectedFiles.length > 0 && (
            <p className="text-[11px] text-slate-500">
              Selected ({selectedFiles.length}): {selectedFiles.map((f) => f.name).join(", ")}
            </p>
          )}

          <button
            type="submit"
            disabled={selectedFiles.length === 0 || uploadMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Extracting &amp; Chunking...
              </>
            ) : (
              <>Upload &amp; Process {selectedFiles.length > 1 ? `(${selectedFiles.length})` : ""}</>
            )}
          </button>
        </form>

        {/* Controlled Documentation URL Ingestion */}
        <form
          onSubmit={handleUrlSubmit}
          className="space-y-2.5 rounded-lg border border-slate-200 p-4 dark:border-slate-800"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            <Globe className="h-3.5 w-3.5 text-sky-600" />
            Add Controlled Documentation URL
          </div>
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://learn.microsoft.com/en-us/azure/..."
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={urlTitle}
            onChange={(e) => setUrlTitle(e.target.value)}
            placeholder="Optional custom title (auto-extracted from page title)"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={urlDescription}
            onChange={(e) => setUrlDescription(e.target.value)}
            placeholder="Optional description"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="submit"
              disabled={urlMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {urlMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Retrieving Page...
                </>
              ) : (
                "Fetch & Index URL"
              )}
            </button>
            <span className="text-[11px] text-slate-500">Single-page fetch · private networks blocked</span>
          </div>
        </form>
      </div>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
            feedback.kind === "error"
              ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
          }`}
        >
          {feedback.kind === "error" ? (
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Upload History & Resource Library */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Upload History &amp; Indexed Sources ({resources.length})
        </h3>
        {resources.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
            No learning resources indexed for this certification yet. Upload a PDF, DOCX, Markdown, or
            Microsoft Learn URL above.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {resources.map((res) => {
              const isExpanded = expandedResourceId === res.id;
              const isConfirming = confirmDeleteId === res.id;
              const fileMeta = res.files?.[0];
              const domainName = activeCert?.domains.find((d) => d.id === res.domain_id)?.code;

              return (
                <div key={res.id}>
                  <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                        <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {res.title}
                        </p>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {res.resource_type}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          v{res.source_version}
                        </span>
                        {domainName && (
                          <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[10px] text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                            {domainName}
                          </span>
                        )}
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            res.processing_status === "completed"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : res.processing_status === "failed"
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {res.processing_status}
                        </span>
                      </div>

                      {res.description && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          {res.description}
                        </p>
                      )}

                      <p className="text-[11px] text-slate-500">
                        {res.chunk_count} chunks
                        {fileMeta?.page_count ? ` · ${fileMeta.page_count} page(s)` : ""}
                        {fileMeta ? ` · ${fileMeta.original_filename}` : ""}
                        {res.last_verified_at
                          ? ` · processed ${new Date(res.last_verified_at).toLocaleDateString()}`
                          : ""}
                        {res.source_url && (
                          <>
                            {" · "}
                            <a
                              href={res.source_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-sky-600 hover:underline dark:text-sky-400"
                            >
                              source link <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </>
                        )}
                      </p>

                      {res.error_message && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400">
                          Error: {res.error_message}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedResourceId(isExpanded ? null : res.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                        Chunks
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          reprocessMutation.mutate({ id: res.id, refresh: Boolean(res.source_url) })
                        }
                        disabled={reprocessMutation.isPending}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        <RefreshCw className="h-3 w-3" />
                        {res.source_url ? "Refresh" : "Reprocess"}
                      </button>

                      {isConfirming ? (
                        <div className="flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2 py-0.5 dark:border-rose-900 dark:bg-rose-950/60">
                          <span className="text-[11px] font-medium text-rose-800 dark:text-rose-200">
                            Delete?
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(res.id)}
                            disabled={deleteMutation.isPending}
                            className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-700"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(res.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          title="Delete resource"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  {isExpanded && <ResourceChunkPreview resourceId={res.id} />}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

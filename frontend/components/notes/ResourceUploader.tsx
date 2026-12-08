"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  FileUp,
  FolderOpen,
  Globe,
  RefreshCw,
  Trash2,
  Type,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Select,
  StatusAlert,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";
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
    return <p className="border-t border-[#EDF1F7] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">Loading extracted chunks...</p>;
  }
  const chunks = chunksQuery.data ?? [];
  if (chunks.length === 0) {
    return <p className="border-t border-[#EDF1F7] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">No chunks extracted yet.</p>;
  }

  return (
    <div className="max-h-72 space-y-2 overflow-y-auto border-t border-[#EDF1F7] bg-[#F8FAFC] p-4">
      {chunks.map((c) => (
        <div
          key={c.id}
          className="rounded-lg border border-[#E5EAF1] bg-white p-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span className="font-semibold text-[#172033]">
              Chunk #{c.chunk_index + 1} · {c.section_heading || c.heading_path}
            </span>
            <span className="font-mono">
              {c.page_number ? `Page ${c.page_number} · ` : ""}~{c.token_estimate} tok
              {c.has_code_or_table ? " · code/table" : ""}
            </span>
          </div>
          <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#475569]">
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
  const { pushToast } = useToast();

  const [ingestTab, setIngestTab] = useState<"file" | "url" | "text">("file");
  const [uploadCertId, setUploadCertId] = useState(selectedCertId);
  const [uploadDomainId, setUploadDomainId] = useState(selectedDomainId);

  // File upload state
  const [fileTitle, setFileTitle] = useState("");
  const [fileDescription, setFileDescription] = useState("");
  const [resourceType, setResourceType] = useState<
    "pdf" | "docx" | "markdown" | "text" | "exam_template"
  >("pdf");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  // URL ingest state
  const [url, setUrl] = useState("");
  const [urlTitle, setUrlTitle] = useState("");
  const [urlDescription, setUrlDescription] = useState("");

  // Raw text ingest state
  const [rawTitle, setRawTitle] = useState("");
  const [rawType, setRawType] = useState<"text" | "markdown" | "exam_template">("markdown");
  const [rawContent, setRawContent] = useState("");
  const [rawDescription, setRawDescription] = useState("");

  const [expandedResourceId, setExpandedResourceId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResourceRead | null>(null);
  const [feedback, setFeedback] = useState<{
    readonly tone: "success" | "warning" | "error";
    readonly text: string;
  } | null>(null);

  const effectiveCertId = uploadCertId || selectedCertId;
  const activeCert = certifications.find((c) => c.id === effectiveCertId);
  const effectiveDomainId = uploadDomainId || selectedDomainId;

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["resources"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (selectedFiles.length === 0) {
        throw new Error("Select at least one PDF, DOCX, TXT, or Markdown file.");
      }
      if (selectedFiles.length === 1) {
        const single = selectedFiles[0];
        if (!single) throw new Error("No file selected.");
        const formData = new FormData();
        formData.append("file", single);
        formData.append("resource_type", resourceType);
        if (fileTitle.trim()) formData.append("title", fileTitle.trim());
        if (fileDescription.trim()) formData.append("description", fileDescription.trim());
        if (effectiveCertId) formData.append("certification_id", effectiveCertId);
        if (effectiveDomainId) formData.append("domain_id", effectiveDomainId);
        const res = await api.uploadResourceFile(formData);
        if (res.processing_status !== "completed") {
          return {
            tone: "warning" as const,
            text: `Uploaded "${res.title}", but processing status is "${res.processing_status}"${res.error_message ? `: ${res.error_message}` : "."}`,
          };
        }
        return {
          tone: "success" as const,
          text: `Processed "${res.title}" (${res.resource_type.toUpperCase()}, ${res.chunk_count} chunks, v${res.source_version}).`,
        };
      }

      const batchForm = new FormData();
      for (const f of selectedFiles) batchForm.append("files", f);
      batchForm.append("resource_type", resourceType);
      if (fileDescription.trim()) batchForm.append("description", fileDescription.trim());
      if (effectiveCertId) batchForm.append("certification_id", effectiveCertId);
      if (effectiveDomainId) batchForm.append("domain_id", effectiveDomainId);
      const batch = await api.uploadMultipleResources(batchForm);
      const parts = [`Processed ${batch.uploaded.length} file(s)`];
      if (batch.duplicates.length > 0) parts.push(`${batch.duplicates.length} duplicate(s) skipped`);
      if (batch.failed.length > 0) {
        parts.push(
          `${batch.failed.length} failed (${batch.failed.map((x) => `${x.filename}: ${x.reason}`).join("; ")})`,
        );
      }
      return {
        tone: batch.failed.length > 0 ? ("warning" as const) : ("success" as const),
        text: parts.join(" · "),
      };
    },
    onSuccess: (outcome) => {
      setFeedback(outcome);
      pushToast({
        tone: outcome.tone,
        title: outcome.tone === "success" ? "Upload completed" : "Upload completed with notices",
        description: outcome.text,
      });
      setSelectedFiles([]);
      setFileTitle("");
      setFileDescription("");
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ tone: "error", text: err.message }),
  });

  const urlMutation = useMutation({
    mutationFn: () =>
      api.ingestResourceUrl({
        url: url.trim(),
        title: urlTitle.trim() || undefined,
        description: urlDescription.trim() || undefined,
        certification_id: effectiveCertId || undefined,
        domain_id: effectiveDomainId || undefined,
      }),
    onSuccess: (res) => {
      const ok = res.processing_status === "completed";
      const text = ok
        ? `Retrieved & indexed "${res.title}" (${res.chunk_count} chunks).`
        : `Saved URL "${res.title}" with status "${res.processing_status}".`;
      setFeedback({ tone: ok ? "success" : "warning", text });
      pushToast({ tone: ok ? "success" : "warning", title: "URL ingested", description: text });
      setUrl("");
      setUrlTitle("");
      setUrlDescription("");
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ tone: "error", text: err.message }),
  });

  const textMutation = useMutation({
    mutationFn: () =>
      api.ingestResourceText({
        title: rawTitle.trim(),
        raw_text: rawContent.trim(),
        description: rawDescription.trim(),
        resource_type: rawType,
        certification_id: effectiveCertId || undefined,
        domain_id: effectiveDomainId || undefined,
      }),
    onSuccess: (res) => {
      const text = `Indexed "${res.title}" (${res.chunk_count} chunks, v${res.source_version}).`;
      setFeedback({ tone: "success", text });
      pushToast({ tone: "success", title: "Text resource indexed", description: text });
      setRawTitle("");
      setRawContent("");
      setRawDescription("");
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ tone: "error", text: err.message }),
  });

  const reprocessMutation = useMutation({
    mutationFn: ({ id, refresh }: { id: string; refresh: boolean }) =>
      api.reprocessResource(id, refresh),
    onSuccess: (res) => {
      const ok = res.processing_status === "completed";
      const text = ok
        ? `Reprocessed "${res.title}" (v${res.source_version}, ${res.chunk_count} chunks).`
        : `Reprocess ended with status "${res.processing_status}".`;
      setFeedback({ tone: ok ? "success" : "warning", text });
      invalidateAll();
      void queryClient.invalidateQueries({ queryKey: ["resource-chunks", res.id] });
    },
    onError: (err: Error) => setFeedback({ tone: "error", text: err.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteResource(id),
    onSuccess: (res) => {
      pushToast({ tone: "info", title: "Resource deleted", description: res.title });
      setDeleteTarget(null);
      if (expandedResourceId === res.resource_id) setExpandedResourceId(null);
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ tone: "error", text: err.message }),
  });

  const handleFileSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    uploadMutation.mutate();
  };

  const handleUrlSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!url.trim().startsWith("http")) {
      setFeedback({ tone: "error", text: "Provide a valid https:// documentation URL." });
      return;
    }
    urlMutation.mutate();
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (rawTitle.trim().length < 2 || rawContent.trim().length < 15) {
      setFeedback({
        tone: "error",
        text: "Provide both a title and at least 15 characters of study content.",
      });
      return;
    }
    textMutation.mutate();
  };

  const certMap = new Map(certifications.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      {/* Ingestion Card */}
      <Card padding="lg" className="space-y-5">
        <CardHeader
          title="Add Study Material"
          description="Upload PDF, DOCX, TXT, or Markdown files, paste technical text, or fetch an approved Microsoft Learn / Azure documentation page."
          action={
            <Tabs
              value={ingestTab}
              onChange={setIngestTab}
              items={[
                { id: "file", label: "Upload Files", icon: <FileUp className="h-3.5 w-3.5" /> },
                { id: "url", label: "Documentation URL", icon: <Globe className="h-3.5 w-3.5" /> },
                { id: "text", label: "Paste Text / MD", icon: <Type className="h-3.5 w-3.5" /> },
              ]}
            />
          }
        />

        {/* Shared Certification & Domain Mapping */}
        <div className="grid gap-3 rounded-xl border border-[#EDF1F7] bg-[#F8FAFC] p-3.5 sm:grid-cols-2">
          <Field label="Certification Mapping">
            <Select
              value={effectiveCertId}
              onChange={(e) => {
                setUploadCertId(e.target.value);
                setUploadDomainId("");
              }}
            >
              <option value="">General / Unassigned</option>
              {certifications.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Exam Domain Mapping">
            <Select
              value={effectiveDomainId}
              onChange={(e) => setUploadDomainId(e.target.value)}
              disabled={!activeCert}
            >
              <option value="">Auto / General Domain</option>
              {activeCert?.domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {ingestTab === "file" && (
          <form onSubmit={handleFileSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Resource Category">
                <Select
                  value={resourceType}
                  onChange={(e) =>
                    setResourceType(
                      e.target.value as "pdf" | "docx" | "markdown" | "text" | "exam_template",
                    )
                  }
                >
                  <option value="pdf">Study Guide PDF (.pdf)</option>
                  <option value="docx">Word Document (.docx)</option>
                  <option value="markdown">Markdown Notes (.md)</option>
                  <option value="text">Plain Text (.txt)</option>
                  <option value="exam_template">Exam Template (PDF/DOCX/MD/TXT)</option>
                </Select>
              </Field>

              <Field
                label="Custom Title"
                helper={selectedFiles.length > 1 ? "Auto-derived from filenames for batches" : "Optional"}
              >
                <Input
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                  disabled={selectedFiles.length > 1}
                  placeholder="Optional title override"
                />
              </Field>
            </div>

            <Field label="Description">
              <Input
                value={fileDescription}
                onChange={(e) => setFileDescription(e.target.value)}
                placeholder="e.g., Official AZ-104 virtual networking architecture reference"
              />
            </Field>

            <Field
              label="Select Files (.pdf, .docx, .txt, .md)"
              required
              helper="Duplicates are detected automatically via SHA-256 content checksum."
            >
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.md,.markdown"
                onChange={(e) => setSelectedFiles(Array.from(e.target.files ?? []))}
                className="block w-full cursor-pointer rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs text-[#475569] file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[#EDF2FF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#3157C8] hover:border-[#3157C8]"
              />
            </Field>

            {selectedFiles.length > 0 && (
              <p className="text-xs text-[#475569]">
                Selected ({selectedFiles.length}):{" "}
                <span className="font-mono text-[#172033]">
                  {selectedFiles.map((f) => f.name).join(", ")}
                </span>
              </p>
            )}

            <Button
              type="submit"
              disabled={selectedFiles.length === 0}
              loading={uploadMutation.isPending}
              leftIcon={<FileUp className="h-4 w-4" />}
            >
              {uploadMutation.isPending
                ? "Extracting & Chunking..."
                : `Upload & Process${selectedFiles.length > 1 ? ` (${selectedFiles.length})` : ""}`}
            </Button>
          </form>
        )}

        {ingestTab === "url" && (
          <form onSubmit={handleUrlSubmit} className="space-y-4">
            <Field
              label="Documentation URL"
              required
              helper="Single-page SSRF-safe fetch; Microsoft Learn & Azure Docs receive highest source priority."
            >
              <Input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://learn.microsoft.com/en-us/azure/..."
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Custom Title">
                <Input
                  value={urlTitle}
                  onChange={(e) => setUrlTitle(e.target.value)}
                  placeholder="Optional (auto-extracted from page)"
                />
              </Field>
              <Field label="Description">
                <Input
                  value={urlDescription}
                  onChange={(e) => setUrlDescription(e.target.value)}
                  placeholder="Optional summary"
                />
              </Field>
            </div>
            <Button
              type="submit"
              loading={urlMutation.isPending}
              leftIcon={<Globe className="h-4 w-4" />}
            >
              {urlMutation.isPending ? "Fetching & Indexing..." : "Fetch & Index URL"}
            </Button>
          </form>
        )}

        {ingestTab === "text" && (
          <form onSubmit={handleTextSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" required>
                <Input
                  value={rawTitle}
                  onChange={(e) => setRawTitle(e.target.value)}
                  placeholder="e.g., Azure Pipelines YAML Environments Cheatsheet"
                />
              </Field>
              <Field label="Format">
                <Select
                  value={rawType}
                  onChange={(e) =>
                    setRawType(e.target.value as "text" | "markdown" | "exam_template")
                  }
                >
                  <option value="markdown">Markdown</option>
                  <option value="text">Plain Text</option>
                  <option value="exam_template">Exam Template</option>
                </Select>
              </Field>
            </div>
            <Field label="Description">
              <Input
                value={rawDescription}
                onChange={(e) => setRawDescription(e.target.value)}
                placeholder="Optional note about source origin"
              />
            </Field>
            <Field label="Source Content" required>
              <Textarea
                rows={6}
                value={rawContent}
                onChange={(e) => setRawContent(e.target.value)}
                placeholder="Paste markdown, commands, or exam specification text..."
                className="font-mono text-xs"
              />
            </Field>
            <Button type="submit" loading={textMutation.isPending}>
              Index Text Resource
            </Button>
          </form>
        )}

        {feedback && <StatusAlert tone={feedback.tone}>{feedback.text}</StatusAlert>}
      </Card>

      {/* Indexed Resources List */}
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-[#E5EAF1] px-5 py-4">
          <h3 className="text-sm font-semibold text-[#172033]">
            Indexed Sources ({resources.length})
          </h3>
          <p className="text-xs text-[#64748B]">
            Real processing status, chunk counts, checksums, and source metadata from PostgreSQL.
          </p>
        </div>

        {resources.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" />}
              title="No learning resources indexed yet"
              description="Upload PDFs, Word documents, Markdown notes, or Microsoft Learn URLs above to ground your notes and MCQ generation."
            />
          </div>
        ) : (
          <div className="divide-y divide-[#EDF1F7]">
            {resources.map((res) => {
              const isExpanded = expandedResourceId === res.id;
              const fileMeta = res.files?.[0];
              const certObj = res.certification_id ? certMap.get(res.certification_id) : undefined;
              const domainObj = certObj?.domains.find((d) => d.id === res.domain_id);

              return (
                <div key={res.id}>
                  <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-[#3157C8]" />
                        <p className="truncate text-sm font-semibold text-[#172033]">{res.title}</p>
                        <Badge tone="neutral" mono>
                          {res.resource_type}
                        </Badge>
                        {certObj && (
                          <Badge tone="accent" mono>
                            {certObj.code}
                          </Badge>
                        )}
                        {domainObj && <Badge tone="neutral">{domainObj.code}</Badge>}
                        <Badge
                          tone={
                            res.processing_status === "completed"
                              ? "success"
                              : res.processing_status === "failed"
                                ? "error"
                                : "warning"
                          }
                        >
                          {res.processing_status}
                        </Badge>
                      </div>

                      {res.description && (
                        <p className="text-xs text-[#475569]">{res.description}</p>
                      )}

                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#64748B]">
                        <span className="font-mono">v{res.source_version}</span>
                        <span>·</span>
                        <span className="font-mono">{res.chunk_count} chunks</span>
                        {fileMeta?.page_count && (
                          <>
                            <span>·</span>
                            <span>{fileMeta.page_count} page(s)</span>
                          </>
                        )}
                        {fileMeta && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{fileMeta.original_filename}</span>
                          </>
                        )}
                        {res.source_url && (
                          <>
                            <span>·</span>
                            <a
                              href={res.source_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 font-medium text-[#3157C8] hover:underline"
                            >
                              source <ExternalLink className="h-3 w-3" />
                            </a>
                          </>
                        )}
                      </p>

                      {res.error_message && (
                        <p className="text-xs font-medium text-[#B91C1C]">
                          Processing error: {res.error_message}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => setExpandedResourceId(isExpanded ? null : res.id)}
                        leftIcon={
                          isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )
                        }
                      >
                        Chunks
                      </Button>

                      <Button
                        variant={res.processing_status === "failed" ? "primary" : "outline"}
                        size="xs"
                        loading={reprocessMutation.isPending}
                        onClick={() =>
                          reprocessMutation.mutate({
                            id: res.id,
                            refresh: Boolean(res.source_url),
                          })
                        }
                        leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                      >
                        {res.processing_status === "failed"
                          ? "Retry"
                          : res.source_url
                            ? "Refresh"
                            : "Reprocess"}
                      </Button>

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setDeleteTarget(res)}
                        aria-label={`Delete ${res.title}`}
                        className="text-[#B91C1C] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {isExpanded && <ResourceChunkPreview resourceId={res.id} />}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        title="Delete Learning Resource"
        variant="danger"
        confirmLabel="Delete Resource"
        loading={deleteMutation.isPending}
        description={
          <>
            Remove <strong>{deleteTarget?.title}</strong> and its extracted chunks from the library?
            Existing study notes created from it remain preserved.
          </>
        }
      />
    </div>
  );
}

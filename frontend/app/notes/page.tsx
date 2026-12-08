"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookOpen,
  ChevronRight,
  Clock,
  FolderOpen,
  Layers,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { NoteReaderPanel } from "@/components/notes/NoteReaderPanel";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  LoadingSkeleton,
  Modal,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { api } from "@/services/api";

const RECENT_NOTES_KEY = "cracklab.notes.recent";
type NotesViewFilter = "all" | "bookmarked" | "needs_revision" | "recent";

function NotesWorkspaceInner() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [selectedCertId, setSelectedCertId] = useState(searchParams.get("certId") ?? "");
  const [selectedDomainId, setSelectedDomainId] = useState(searchParams.get("domainId") ?? "");
  const [selectedTopicId, setSelectedTopicId] = useState(searchParams.get("topicId") ?? "");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(searchParams.get("noteId"));
  const [viewFilter, setViewFilter] = useState<NotesViewFilter>("all");
  const [search, setSearch] = useState("");
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Modals
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [topicModalOpen, setTopicModalOpen] = useState(false);

  // Generate form state
  const [genTopicTitle, setGenTopicTitle] = useState("");
  const [genResourceIds, setGenResourceIds] = useState<string[]>([]);
  const [genError, setGenError] = useState<string | null>(null);

  // Manual note form state
  const [manualTitle, setManualTitle] = useState("");
  const [manualSummary, setManualSummary] = useState("");
  const [manualContent, setManualContent] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  // Add topic form state
  const [newTopicName, setNewTopicName] = useState("");
  const [newTopicError, setNewTopicError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_NOTES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setRecentIds(parsed.filter((x): x is string => typeof x === "string"));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const recordRecentVisit = (noteId: string) => {
    setRecentIds((prev) => {
      const next = [noteId, ...prev.filter((id) => id !== noteId)].slice(0, 12);
      try {
        window.localStorage.setItem(RECENT_NOTES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const sectionsCatalogQuery = useQuery({
    queryKey: ["notes", "canonical-sections"],
    queryFn: api.getCanonicalSections,
  });

  const activeCertId = selectedCertId || certsQuery.data?.[0]?.id || "";
  const activeCert = certsQuery.data?.find((c) => c.id === activeCertId);
  const activeDomain = activeCert?.domains.find((d) => d.id === selectedDomainId);

  const resourcesQuery = useQuery({
    queryKey: ["resources", activeCertId, selectedDomainId],
    queryFn: () =>
      api.getResources({
        certificationId: activeCertId || undefined,
        domainId: selectedDomainId || undefined,
      }),
    enabled: Boolean(activeCertId),
  });

  const notesQuery = useQuery({
    queryKey: [
      "notes",
      activeCertId,
      selectedDomainId,
      selectedTopicId,
      viewFilter,
      search,
    ],
    queryFn: () =>
      api.getNotes({
        certificationId: activeCertId || undefined,
        domainId: selectedDomainId || undefined,
        topicId: selectedTopicId || undefined,
        bookmarkedOnly: viewFilter === "bookmarked",
        revisionStatus: viewFilter === "needs_revision" ? "needs_revision" : undefined,
        q: search.trim() || undefined,
      }),
    enabled: Boolean(activeCertId),
  });

  const filteredNotes = useMemo(() => {
    const raw = notesQuery.data ?? [];
    if (viewFilter !== "recent") return raw;
    const rank = new Map(recentIds.map((id, idx) => [id, idx]));
    return raw
      .filter((n) => rank.has(n.id))
      .sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
  }, [notesQuery.data, viewFilter, recentIds]);

  const activeNote =
    filteredNotes.find((n) => n.id === activeNoteId) ??
    notesQuery.data?.find((n) => n.id === activeNoteId) ??
    filteredNotes[0] ??
    null;

  const handleSelectNote = (noteId: string) => {
    setActiveNoteId(noteId);
    recordRecentVisit(noteId);
    setMobileNavOpen(false);
  };

  const generateMutation = useMutation({
    mutationFn: () =>
      api.generateNote({
        certification_id: activeCertId,
        topic_title: genTopicTitle.trim(),
        domain_id: selectedDomainId || undefined,
        topic_id: selectedTopicId || undefined,
        resource_ids: genResourceIds.length > 0 ? genResourceIds : undefined,
      }),
    onSuccess: (created) => {
      setGenerateModalOpen(false);
      setGenTopicTitle("");
      setGenResourceIds([]);
      setGenError(null);
      handleSelectNote(created.id);
      pushToast({
        tone: "success",
        title: "Study note generated",
        description: `${created.title} (${created.sections.length} grounded sections)`,
      });
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => setGenError(err.message),
  });

  const manualNoteMutation = useMutation({
    mutationFn: () =>
      api.createNote({
        certification_id: activeCertId,
        domain_id: selectedDomainId || undefined,
        topic_id: selectedTopicId || undefined,
        title: manualTitle.trim(),
        summary: manualSummary.trim(),
        sections: [
          {
            section_key: "introduction",
            heading: "Overview & Key Notes",
            content_markdown: manualContent.trim(),
            is_source_supported: true,
            grounding_type: "directly_supported",
            source_notes: "Manual learner note",
            sort_order: 1,
          },
        ],
      }),
    onSuccess: (created) => {
      setManualModalOpen(false);
      setManualTitle("");
      setManualSummary("");
      setManualContent("");
      setManualError(null);
      handleSelectNote(created.id);
      pushToast({ tone: "success", title: "Note created", description: created.title });
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => setManualError(err.message),
  });

  const createTopicMutation = useMutation({
    mutationFn: () => {
      if (!selectedDomainId) throw new Error("Select a domain first.");
      const cleanName = newTopicName.trim();
      const slug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      return api.createTopic({
        domain_id: selectedDomainId,
        slug: slug || `topic-${Date.now()}`,
        name: cleanName,
        sort_order: (activeDomain?.topics.length ?? 0) + 1,
      });
    },
    onSuccess: (created) => {
      setTopicModalOpen(false);
      setNewTopicName("");
      setNewTopicError(null);
      setSelectedTopicId(created.id);
      pushToast({ tone: "success", title: "Topic added", description: created.name });
      void queryClient.invalidateQueries({ queryKey: ["certifications"] });
    },
    onError: (err: Error) => setNewTopicError(err.message),
  });

  const handleGenerateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (genTopicTitle.trim().length < 2) {
      setGenError("Enter a topic title of at least 2 characters.");
      return;
    }
    setGenError(null);
    generateMutation.mutate();
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (manualTitle.trim().length < 3) {
      setManualError("Title must be at least 3 characters.");
      return;
    }
    if (manualContent.trim().length < 15) {
      setManualError("Add at least a short paragraph of study content.");
      return;
    }
    setManualError(null);
    manualNoteMutation.mutate();
  };

  const completedResources = (resourcesQuery.data ?? []).filter(
    (r) => r.processing_status === "completed",
  );

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Certification Selector + Filters + Actions */}
      <Card padding="md">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(certsQuery.data ?? []).map((cert) => {
              const selected = cert.id === activeCertId;
              return (
                <button
                  key={cert.id}
                  type="button"
                  onClick={() => {
                    setSelectedCertId(cert.id);
                    setSelectedDomainId("");
                    setSelectedTopicId("");
                    setActiveNoteId(null);
                  }}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    selected
                      ? "border-[#3157C8] bg-[#3157C8] text-white"
                      : "border-[#E5EAF1] bg-white text-[#475569] hover:bg-[#F3F6FA] hover:text-[#172033]",
                  )}
                >
                  {cert.code}
                </button>
              );
            })}

            <div className="relative min-w-[200px] flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search study notes..."
                aria-label="Search notes"
                className="h-8.5 w-full rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#172033] placeholder:text-[#94A3B8] focus:border-[#3157C8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/resources">
              <Button variant="outline" size="sm" leftIcon={<FolderOpen className="h-3.5 w-3.5" />}>
                Resources ({completedResources.length})
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setManualModalOpen(true)}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Manual Note
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setGenerateModalOpen(true)}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Generate Note
            </Button>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1F7] pt-3.5">
          <Tabs
            value={viewFilter}
            onChange={setViewFilter}
            items={[
              { id: "all", label: "All Notes", count: notesQuery.data?.length },
              { id: "bookmarked", label: "Bookmarked", icon: <Bookmark className="h-3 w-3" /> },
              { id: "needs_revision", label: "Needs Revision" },
              { id: "recent", label: "Recently Viewed", icon: <Clock className="h-3 w-3" /> },
            ]}
          />

          <Button
            variant="outline"
            size="xs"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="lg:hidden"
            leftIcon={<Layers className="h-3.5 w-3.5" />}
          >
            {mobileNavOpen ? "Hide Topics" : "Topics & Notes"}
          </Button>
        </div>
      </Card>

      {notesQuery.isError && (
        <ErrorBanner
          title="Could not load study notes"
          message={notesQuery.error instanceof Error ? notesQuery.error.message : "Request failed."}
          onRetry={() => void notesQuery.refetch()}
        />
      )}

      {/* Main Split Workspace: Left Hierarchy + Right Long-Form Reader */}
      <div className="grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* Left Navigation Column */}
        <aside
          aria-label="Exam domains and notes"
          className={cn("space-y-4", mobileNavOpen ? "block" : "hidden lg:block")}
        >
          {/* Domain & Topic Hierarchy */}
          <Card padding="sm" className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172033]">
                <Layers className="h-3.5 w-3.5 text-[#3157C8]" />
                {activeCert?.code ?? "Azure"} Syllabus
              </span>
              {selectedDomainId && (
                <button
                  type="button"
                  onClick={() => setTopicModalOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-medium text-[#3157C8] hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  Topic
                </button>
              )}
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedDomainId("");
                  setSelectedTopicId("");
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  !selectedDomainId
                    ? "bg-[#EDF2FF] text-[#3157C8]"
                    : "text-[#475569] hover:bg-[#F3F6FA]",
                )}
              >
                <span>All Domains</span>
                <span className="font-mono text-[10px]">{activeCert?.domains.length ?? 0}</span>
              </button>

              {activeCert?.domains.map((domain) => {
                const domainSelected = selectedDomainId === domain.id;
                return (
                  <div key={domain.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDomainId(domainSelected ? "" : domain.id);
                        setSelectedTopicId("");
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
                        domainSelected
                          ? "bg-[#EDF2FF] font-semibold text-[#3157C8]"
                          : "text-[#334155] hover:bg-[#F3F6FA]",
                      )}
                    >
                      <span className="leading-snug">{domain.name}</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#64748B]">
                        {domain.weight_min_pct}–{domain.weight_max_pct}%
                      </span>
                    </button>

                    {domainSelected && domain.topics.length > 0 && (
                      <div className="ml-3 space-y-0.5 border-l border-[#DCE4F2] pl-2.5 pt-0.5">
                        {domain.topics.map((topic) => {
                          const topicSelected = selectedTopicId === topic.id;
                          return (
                            <button
                              key={topic.id}
                              type="button"
                              onClick={() =>
                                setSelectedTopicId(topicSelected ? "" : topic.id)
                              }
                              className={cn(
                                "flex w-full cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11.5px] transition-colors",
                                topicSelected
                                  ? "bg-[#3157C8] font-medium text-white"
                                  : "text-[#475569] hover:bg-[#F3F6FA] hover:text-[#172033]",
                              )}
                            >
                              <ChevronRight className="h-3 w-3 shrink-0 opacity-70" />
                              <span className="truncate">{topic.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Filtered Notes List */}
          <Card padding="sm" className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[#172033]">
                Notes ({filteredNotes.length})
              </span>
            </div>

            {notesQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : filteredNotes.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#DCE4F0] p-4 text-center text-xs text-[#64748B]">
                {viewFilter === "recent"
                  ? "Notes you open will appear here."
                  : "No study notes match this filter yet."}
              </p>
            ) : (
              <ul className="max-h-[480px] space-y-1.5 overflow-y-auto pr-0.5">
                {filteredNotes.map((n) => {
                  const selected = activeNote?.id === n.id;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectNote(n.id)}
                        className={cn(
                          "w-full cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-all",
                          selected
                            ? "border-[#3157C8] bg-[#EDF2FF]/80"
                            : "border-[#EDF1F7] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={cn(
                              "line-clamp-2 text-xs font-semibold leading-snug",
                              selected ? "text-[#24429E]" : "text-[#172033]",
                            )}
                          >
                            {n.title}
                          </p>
                          {n.is_bookmarked && (
                            <Bookmark className="h-3.5 w-3.5 shrink-0 fill-[#D97706] text-[#D97706]" />
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-[#64748B]">
                          <span>{n.sections.length} sections</span>
                          <Badge
                            tone={
                              n.revision_status === "understood"
                                ? "success"
                                : n.revision_status === "needs_revision"
                                  ? "warning"
                                  : "neutral"
                            }
                          >
                            {n.revision_status.replace("_", " ")}
                          </Badge>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </aside>

        {/* Right Long-Form Reader */}
        <section className="min-w-0">
          {notesQuery.isLoading ? (
            <LoadingSkeleton rows={4} />
          ) : activeNote ? (
            <NoteReaderPanel
              key={activeNote.id}
              note={activeNote}
              certification={activeCert}
              canonicalSections={sectionsCatalogQuery.data ?? []}
              onDeleted={() => setActiveNoteId(null)}
            />
          ) : (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="Select or create a study note"
              description="Generate a source-grounded note from your indexed Learning Resources via Ollama, or write a structured note manually to begin building your Azure handbook."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    onClick={() => setGenerateModalOpen(true)}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                  >
                    Generate Grounded Note
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setManualModalOpen(true)}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Write Manual Note
                  </Button>
                </div>
              }
            />
          )}
        </section>
      </div>

      {/* Generate Note Modal */}
      <Modal
        open={generateModalOpen}
        onClose={() => setGenerateModalOpen(false)}
        title="Generate Grounded Study Note"
        description={`Uses local Ollama to synthesize canonical sections for ${activeCert?.code ?? "Azure"}.`}
        footer={
          <>
            <Button variant="outline" onClick={() => setGenerateModalOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={generateMutation.isPending}
              onClick={() => {
                if (genTopicTitle.trim().length < 2) {
                  setGenError("Enter a topic title of at least 2 characters.");
                  return;
                }
                setGenError(null);
                generateMutation.mutate();
              }}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Generate with Ollama
            </Button>
          </>
        }
      >
        <form onSubmit={handleGenerateSubmit} className="space-y-4">
          <Field
            label="Topic Title"
            required
            error={genError}
            helper="Example: Azure Virtual Network Peering & Gateway Transit"
          >
            <Input
              value={genTopicTitle}
              onChange={(e) => setGenTopicTitle(e.target.value)}
              placeholder="Enter Azure topic to synthesize..."
              hasError={Boolean(genError)}
            />
          </Field>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#334155]">
              Ground Against Indexed Resources ({completedResources.length} available)
            </p>
            {completedResources.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#D8E0EB] p-3 text-xs text-[#64748B]">
                No processed resources for this certification yet. You can still generate a draft
                (sections will be marked Needs Verification), or{" "}
                <Link href="/resources" className="font-medium text-[#3157C8] underline">
                  upload PDFs/URLs first
                </Link>
                .
              </p>
            ) : (
              <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-[#E5EAF1] p-2.5">
                {completedResources.map((res) => {
                  const checked = genResourceIds.includes(res.id);
                  return (
                    <label
                      key={res.id}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-[#F8FAFC]"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setGenResourceIds((prev) =>
                              prev.includes(res.id)
                                ? prev.filter((id) => id !== res.id)
                                : [...prev, res.id],
                            )
                          }
                          className="h-3.5 w-3.5 rounded border-[#CBD5E1] text-[#3157C8]"
                        />
                        <span className="truncate font-medium text-[#172033]">{res.title}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#64748B]">
                        {res.chunk_count} chunks
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Create Manual Note Modal */}
      <Modal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        title="Create Manual Study Note"
        description={`Save a structured Markdown note directly to PostgreSQL under ${activeCert?.code ?? "Azure"}.`}
        footer={
          <>
            <Button variant="outline" onClick={() => setManualModalOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={manualNoteMutation.isPending}
              onClick={(e) => handleManualSubmit(e)}
            >
              Save Note
            </Button>
          </>
        }
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <Field label="Note Title" required error={manualError}>
            <Input
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="e.g., Azure Storage SAS Tokens & Stored Access Policies"
            />
          </Field>
          <Field label="Executive Summary">
            <Input
              value={manualSummary}
              onChange={(e) => setManualSummary(e.target.value)}
              placeholder="One-sentence takeaway for quick revision"
            />
          </Field>
          <Field label="Content (Markdown supported)" required>
            <Textarea
              rows={7}
              value={manualContent}
              onChange={(e) => setManualContent(e.target.value)}
              placeholder="Write key concepts, CLI commands in fenced code blocks, and exam traps..."
              className="font-mono text-xs"
            />
          </Field>
        </form>
      </Modal>

      {/* Add Topic Modal */}
      <Modal
        open={topicModalOpen}
        onClose={() => setTopicModalOpen(false)}
        title="Add Syllabus Topic"
        description={`Add a new topic under ${activeDomain?.name ?? "selected domain"}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setTopicModalOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={createTopicMutation.isPending}
              onClick={() => {
                if (newTopicName.trim().length < 2) {
                  setNewTopicError("Topic name must be at least 2 characters.");
                  return;
                }
                setNewTopicError(null);
                createTopicMutation.mutate();
              }}
            >
              Add Topic
            </Button>
          </>
        }
      >
        <Field label="Topic Name" required error={newTopicError}>
          <Input
            value={newTopicName}
            onChange={(e) => setNewTopicName(e.target.value)}
            placeholder="e.g., Private DNS Zones & Hub-Spoke Resolution"
          />
        </Field>
      </Modal>
    </div>
  );
}

export default function NotesPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <NotesWorkspaceInner />
    </Suspense>
  );
}

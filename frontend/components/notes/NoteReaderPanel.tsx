"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bookmark,
  BookMarked,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileSearch,
  ListTree,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { MarkdownContent } from "@/components/notes/MarkdownContent";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  Input,
  Select,
  StatusAlert,
  Textarea,
  useToast,
  type BadgeTone,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { api } from "@/services/api";
import type {
  CanonicalSectionItem,
  CertificationRead,
  GroundingType,
  NoteRead,
} from "@/types/api";

interface EditableSection {
  readonly section_key: string;
  readonly heading: string;
  readonly content_markdown: string;
  readonly is_source_supported: boolean;
  readonly grounding_type: GroundingType;
  readonly source_notes: string;
  readonly missing_info_notes: string;
  readonly sort_order: number;
}

interface Props {
  readonly note: NoteRead;
  readonly certification?: CertificationRead;
  readonly canonicalSections: readonly CanonicalSectionItem[];
  readonly onDeleted: () => void;
}

const GROUNDING_META: Record<GroundingType, { readonly label: string; readonly tone: BadgeTone }> = {
  directly_supported: { label: "Directly Supported", tone: "success" },
  additional_explanation: { label: "Additional Context", tone: "accent" },
  inference: { label: "Inference", tone: "warning" },
  needs_verification: { label: "Needs Verification", tone: "error" },
};

const CALLOUT_SECTIONS = new Set([
  "exam_key_points",
  "common_mistakes",
  "security_considerations",
  "quick_revision_summary",
]);

export function NoteReaderPanel({ note, certification, canonicalSections, onDeleted }: Props) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(note.title);
  const [editSummary, setEditSummary] = useState(note.summary);
  const [editSections, setEditSections] = useState<EditableSection[]>([]);
  const [selectedSectionKeys, setSelectedSectionKeys] = useState<string[]>([]);
  const [addSectionKey, setAddSectionKey] = useState("");
  const [inNoteSearch, setInNoteSearch] = useState("");
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const domain = certification?.domains.find((d) => d.id === note.domain_id);
  const topic = domain?.topics.find((t) => t.id === note.topic_id);
  const subtopic = topic?.subtopics?.find((s) => s.id === note.subtopic_id);

  const invalidateNotes = () => {
    void queryClient.invalidateQueries({ queryKey: ["notes"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const bookmarkMutation = useMutation({
    mutationFn: () => api.bookmarkNote(note.id, { is_bookmarked: !note.is_bookmarked }),
    onSuccess: (updated) => {
      pushToast({
        tone: "success",
        title: updated.is_bookmarked ? "Note bookmarked" : "Bookmark removed",
        description: updated.title,
      });
      invalidateNotes();
    },
    onError: (err: Error) => pushToast({ tone: "error", title: "Bookmark failed", description: err.message }),
  });

  const revisionMutation = useMutation({
    mutationFn: (status: "needs_revision" | "understood") =>
      api.setNoteRevisionStatus(note.id, { revision_status: status }),
    onSuccess: (updated) => {
      pushToast({
        tone: "success",
        title:
          updated.revision_status === "understood"
            ? "Marked as Understood"
            : "Marked for Revision",
        description: updated.title,
      });
      invalidateNotes();
    },
    onError: (err: Error) =>
      pushToast({ tone: "error", title: "Status update failed", description: err.message }),
  });

  const saveEditMutation = useMutation({
    mutationFn: () =>
      api.updateNote(note.id, {
        title: editTitle.trim() || note.title,
        summary: editSummary.trim(),
        sections: editSections.map((s, idx) => ({ ...s, sort_order: idx + 1 })),
      }),
    onSuccess: (updated) => {
      setIsEditing(false);
      pushToast({ tone: "success", title: "Note saved", description: updated.title });
      invalidateNotes();
    },
    onError: (err: Error) => pushToast({ tone: "error", title: "Save failed", description: err.message }),
  });

  const regenerateMutation = useMutation({
    mutationFn: (sectionKeys?: string[]) =>
      api.regenerateNote(
        note.id,
        sectionKeys && sectionKeys.length > 0 ? { section_keys: sectionKeys } : {},
      ),
    onSuccess: (updated, sectionKeys) => {
      setSelectedSectionKeys([]);
      pushToast({
        tone: "success",
        title:
          sectionKeys && sectionKeys.length > 0
            ? `Regenerated ${sectionKeys.length} section(s)`
            : "Regenerated full study note",
        description: `${updated.title} (${updated.sections.length} sections)`,
      });
      invalidateNotes();
    },
    onError: (err: Error) =>
      pushToast({ tone: "error", title: "Regeneration failed", description: err.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteNote(note.id),
    onSuccess: (res) => {
      setConfirmDeleteOpen(false);
      pushToast({ tone: "info", title: "Note deleted", description: res.title });
      invalidateNotes();
      onDeleted();
    },
    onError: (err: Error) => pushToast({ tone: "error", title: "Delete failed", description: err.message }),
  });

  const startEditing = () => {
    setEditTitle(note.title);
    setEditSummary(note.summary);
    setEditSections(
      note.sections.map((s) => ({
        section_key: s.section_key,
        heading: s.heading,
        content_markdown: s.content_markdown,
        is_source_supported: s.is_source_supported,
        grounding_type: s.grounding_type ?? "directly_supported",
        source_notes: s.source_notes,
        missing_info_notes: s.missing_info_notes ?? "",
        sort_order: s.sort_order,
      })),
    );
    setIsEditing(true);
  };

  const toggleSectionSelect = (key: string) => {
    setSelectedSectionKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const normalizedFilter = inNoteSearch.trim().toLowerCase();
  const visibleSections = normalizedFilter
    ? note.sections.filter(
        (s) =>
          s.heading.toLowerCase().includes(normalizedFilter) ||
          s.content_markdown.toLowerCase().includes(normalizedFilter),
      )
    : note.sections;

  const existingKeys = new Set(note.sections.map((s) => s.section_key));
  const addableSections = canonicalSections.filter((s) => !existingKeys.has(s.section_key));
  const totalSources = note.note_sources.length || note.source_references.length;

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_224px]">
        {/* Main Long-Form Editorial Article */}
        <Card padding="lg" className="min-w-0">
          <article className="mx-auto max-w-[76ch] space-y-6">
            {/* Taxonomy Breadcrumb & Meta */}
            <header className="space-y-4 border-b border-[#EDF1F7] pb-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {certification && (
                    <Badge tone="accent" mono>
                      {certification.code}
                    </Badge>
                  )}
                  {domain && <span>/ {domain.name}</span>}
                  {topic && <span className="font-medium text-[#334155]">/ {topic.name}</span>}
                  {subtopic && <span>/ {subtopic.name}</span>}
                </div>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  {note.generated_by_model ? `${note.generated_by_model} · ` : ""}
                  Reviewed {note.revision_count}x
                </span>
              </div>

              {isEditing ? (
                <div className="space-y-3">
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    aria-label="Note title"
                    className="text-lg font-semibold"
                  />
                  <Textarea
                    rows={3}
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                    placeholder="Concise study summary..."
                    aria-label="Note summary"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#172033]">
                    {note.title}
                  </h2>
                  {note.summary && (
                    <p className="text-[15px] leading-relaxed text-[#475569]">{note.summary}</p>
                  )}
                </div>
              )}

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {isEditing ? (
                  <>
                    <Button
                      variant="success"
                      size="sm"
                      loading={saveEditMutation.isPending}
                      onClick={() => saveEditMutation.mutate()}
                      leftIcon={<Save className="h-3.5 w-3.5" />}
                    >
                      Save Changes
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditing(false)}
                      leftIcon={<X className="h-3.5 w-3.5" />}
                    >
                      Cancel
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant={note.is_bookmarked ? "secondary" : "outline"}
                      size="sm"
                      loading={bookmarkMutation.isPending}
                      onClick={() => bookmarkMutation.mutate()}
                      leftIcon={<Bookmark className="h-3.5 w-3.5" />}
                    >
                      {note.is_bookmarked ? "Bookmarked" : "Bookmark"}
                    </Button>

                    <Button
                      variant={note.revision_status === "understood" ? "success" : "outline"}
                      size="sm"
                      loading={revisionMutation.isPending}
                      onClick={() => revisionMutation.mutate("understood")}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    >
                      Understood
                    </Button>

                    <Button
                      variant={note.revision_status === "needs_revision" ? "secondary" : "outline"}
                      size="sm"
                      loading={revisionMutation.isPending}
                      onClick={() => revisionMutation.mutate("needs_revision")}
                      leftIcon={<BookMarked className="h-3.5 w-3.5" />}
                    >
                      Needs Revision
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={startEditing}
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    >
                      Edit
                    </Button>

                    {selectedSectionKeys.length > 0 && (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={regenerateMutation.isPending}
                        onClick={() => regenerateMutation.mutate(selectedSectionKeys)}
                        leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                      >
                        Regenerate ({selectedSectionKeys.length})
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      loading={regenerateMutation.isPending}
                      onClick={() => regenerateMutation.mutate(undefined)}
                      leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    >
                      Regenerate All
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSourcesOpen(true)}
                      leftIcon={<FileSearch className="h-3.5 w-3.5" />}
                    >
                      Sources ({totalSources})
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="ml-auto text-[#B91C1C] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    >
                      Delete
                    </Button>
                  </>
                )}
              </div>

              {/* Search within current note */}
              {!isEditing && note.sections.length > 1 && (
                <div className="relative max-w-sm pt-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="search"
                    value={inNoteSearch}
                    onChange={(e) => setInNoteSearch(e.target.value)}
                    placeholder="Filter sections in this note..."
                    aria-label="Search within this note"
                    className="h-8 w-full rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#172033] placeholder:text-[#94A3B8] focus:border-[#3157C8] focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </header>

            {/* Body: Editor OR Reader */}
            {isEditing ? (
              <div className="space-y-4">
                {editSections.map((sec, idx) => (
                  <div
                    key={`${sec.section_key}-${idx}`}
                    className="space-y-2.5 rounded-xl border border-[#E5EAF1] bg-[#F8FAFC] p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        value={sec.heading}
                        onChange={(e) =>
                          setEditSections((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, heading: e.target.value } : item,
                            ),
                          )
                        }
                        className="flex-1 font-semibold"
                      />
                      <Select
                        value={sec.grounding_type}
                        onChange={(e) => {
                          const g = e.target.value as GroundingType;
                          setEditSections((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    grounding_type: g,
                                    is_source_supported: g === "directly_supported",
                                  }
                                : item,
                            ),
                          );
                        }}
                        className="w-48 text-xs"
                      >
                        <option value="directly_supported">Directly Supported</option>
                        <option value="additional_explanation">Additional Context</option>
                        <option value="inference">Inference</option>
                        <option value="needs_verification">Needs Verification</option>
                      </Select>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          setEditSections((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#B91C1C]"
                      >
                        Remove
                      </Button>
                    </div>
                    <Textarea
                      rows={6}
                      value={sec.content_markdown}
                      onChange={(e) =>
                        setEditSections((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, content_markdown: e.target.value } : item,
                          ),
                        )
                      }
                      className="font-mono text-xs"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-7">
                {visibleSections.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D8E0EB] p-6 text-center text-sm text-[#64748B]">
                    No sections in this note match &ldquo;{inNoteSearch}&rdquo;.
                  </p>
                ) : (
                  visibleSections.map((sec) => {
                    const gType: GroundingType =
                      sec.grounding_type in GROUNDING_META
                        ? sec.grounding_type
                        : sec.is_source_supported
                          ? "directly_supported"
                          : "needs_verification";
                    const gMeta = GROUNDING_META[gType];
                    const isChecked = selectedSectionKeys.includes(sec.section_key);
                    const isCalloutStyle = CALLOUT_SECTIONS.has(sec.section_key);

                    return (
                      <section
                        key={sec.id}
                        id={`sec-${sec.section_key}`}
                        className={cn(
                          "scroll-mt-24 space-y-3",
                          isCalloutStyle
                            ? "rounded-xl border border-[#DCE4F2] bg-[#F8FAFF] p-5"
                            : "border-b border-[#F1F5F9] pb-6 last:border-b-0",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSectionSelect(sec.section_key)}
                              aria-label={`Select ${sec.heading} for regeneration`}
                              className="h-4 w-4 rounded border-[#CBD5E1] text-[#3157C8] focus:ring-[#3157C8]"
                            />
                            <h3 className="flex items-center gap-2 font-display text-[17px] font-semibold tracking-tight text-[#172033]">
                              {sec.section_key === "security_considerations" && (
                                <ShieldAlert className="h-4 w-4 text-[#3157C8]" />
                              )}
                              {sec.heading}
                            </h3>
                          </label>

                          <div className="flex items-center gap-2">
                            <Badge tone={gMeta.tone}>{gMeta.label}</Badge>
                            <Button
                              variant="ghost"
                              size="xs"
                              loading={regenerateMutation.isPending}
                              onClick={() => regenerateMutation.mutate([sec.section_key])}
                              leftIcon={<RefreshCw className="h-3 w-3" />}
                              title={`Regenerate "${sec.heading}" via Ollama`}
                            >
                              Regen
                            </Button>
                          </div>
                        </div>

                        <MarkdownContent content={sec.content_markdown} />

                        {sec.source_notes && (
                          <p className="text-xs text-[#64748B]">
                            <span className="font-medium text-[#475569]">Source note:</span>{" "}
                            {sec.source_notes}
                          </p>
                        )}

                        {sec.missing_info_notes && (
                          <StatusAlert tone="warning" title="Source coverage gap">
                            {sec.missing_info_notes}
                          </StatusAlert>
                        )}
                      </section>
                    );
                  })
                )}

                {/* Add canonical section via Ollama */}
                {addableSections.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-dashed border-[#D5DDE8] bg-[#F8FAFC] p-4">
                    <Plus className="h-4 w-4 text-[#3157C8]" />
                    <span className="text-xs font-medium text-[#475569]">
                      Generate another canonical section:
                    </span>
                    <Select
                      value={addSectionKey}
                      onChange={(e) => setAddSectionKey(e.target.value)}
                      className="max-w-xs py-1.5 text-xs"
                      aria-label="Choose canonical section to generate"
                    >
                      <option value="">Select section...</option>
                      {addableSections.map((s) => (
                        <option key={s.section_key} value={s.section_key}>
                          {s.heading}
                        </option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      disabled={!addSectionKey}
                      loading={regenerateMutation.isPending}
                      onClick={() => {
                        if (!addSectionKey) return;
                        regenerateMutation.mutate([addSectionKey]);
                        setAddSectionKey("");
                      }}
                    >
                      Add Section
                    </Button>
                  </div>
                )}
              </div>
            )}
          </article>
        </Card>

        {/* Right Sticky Table of Contents (Desktop XL+) */}
        {!isEditing && note.sections.length > 0 && (
          <aside className="hidden xl:block" aria-label="On this page">
            <div className="sticky top-22 space-y-3 rounded-xl border border-[#E5EAF1] bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#172033]">
                <ListTree className="h-3.5 w-3.5 text-[#3157C8]" />
                <span>On This Page</span>
              </div>
              <nav className="max-h-[65vh] space-y-1 overflow-y-auto pr-1">
                {note.sections.map((sec) => (
                  <a
                    key={sec.id}
                    href={`#sec-${sec.section_key}`}
                    className="block rounded-md px-2 py-1 text-xs text-[#64748B] transition-colors hover:bg-[#F3F6FA] hover:text-[#3157C8]"
                  >
                    {sec.heading}
                  </a>
                ))}
              </nav>
              <div className="border-t border-[#EDF1F7] pt-3 text-[11px] text-[#64748B]">
                <p>Check sections inside the article to regenerate specific parts via Ollama.</p>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Source References Drawer */}
      <Drawer
        open={sourcesOpen}
        onClose={() => setSourcesOpen(false)}
        title="Source References & Provenance"
        description={`Grounded evidence linked to "${note.title}"`}
      >
        {note.note_sources.length === 0 && note.source_references.length === 0 ? (
          <StatusAlert tone="info" title="No linked source files">
            <p>
              No uploaded documents were attached when this note was authored. Cross-check key
              specifications with official Microsoft Learn study guides.
            </p>
          </StatusAlert>
        ) : note.note_sources.length > 0 ? (
          <ul className="space-y-3">
            {note.note_sources.map((src) => (
              <li
                key={src.id}
                className="space-y-1.5 rounded-xl border border-[#E5EAF1] bg-[#F8FAFC] p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[#172033]">{src.source_title}</p>
                  <Badge tone="neutral">{src.support_type.replaceAll("_", " ")}</Badge>
                </div>
                <p className="text-[11px] text-[#64748B]">
                  Locator: <span className="font-mono">{src.source_locator}</span>
                  {src.page_number ? ` · Page ${src.page_number}` : ""}
                  {src.section_heading ? ` · ${src.section_heading}` : ""}
                </p>
                {src.external_url && (
                  <a
                    href={src.external_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#3157C8] hover:underline"
                  >
                    Open official source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {src.excerpt && (
                  <blockquote className="mt-1.5 border-l-2 border-[#3157C8] pl-3 text-[11.5px] italic text-[#475569]">
                    &ldquo;{src.excerpt}&rdquo;
                  </blockquote>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <ul className="space-y-2">
            {note.source_references.map((ref, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] p-3 font-mono text-xs text-[#334155]"
              >
                {String(ref.source_title ?? ref.title ?? "Source")} —{" "}
                {String(ref.source_locator ?? ref.locator ?? "")}
              </li>
            ))}
          </ul>
        )}
      </Drawer>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete Study Note"
        variant="danger"
        confirmLabel="Delete Permanently"
        loading={deleteMutation.isPending}
        description={
          <span className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>
              Delete <strong>{note.title}</strong> and all of its sections, bookmarks, and revision
              history? This action cannot be undone.
            </span>
          </span>
        }
      />
    </>
  );
}

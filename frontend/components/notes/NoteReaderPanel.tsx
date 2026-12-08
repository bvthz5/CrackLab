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
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { MarkdownContent } from "@/components/notes/MarkdownContent";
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
  readonly onFeedback: (msg: string) => void;
}

const GROUNDING_STYLES: Record<GroundingType, { readonly label: string; readonly cls: string }> = {
  directly_supported: {
    label: "Directly Supported",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
  },
  additional_explanation: {
    label: "Additional Explanation",
    cls: "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300",
  },
  inference: {
    label: "Inference",
    cls: "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300",
  },
  needs_verification: {
    label: "Needs Verification",
    cls: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300",
  },
};

export function NoteReaderPanel({
  note,
  certification,
  canonicalSections,
  onDeleted,
  onFeedback,
}: Props) {
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(note.title);
  const [editSummary, setEditSummary] = useState(note.summary);
  const [editSections, setEditSections] = useState<EditableSection[]>([]);
  const [selectedSectionKeys, setSelectedSectionKeys] = useState<string[]>([]);
  const [addSectionKey, setAddSectionKey] = useState("");
  const [showSources, setShowSources] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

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
      onFeedback(updated.is_bookmarked ? `Bookmarked "${updated.title}".` : `Removed bookmark.`);
      invalidateNotes();
    },
    onError: (err: Error) => onFeedback(err.message),
  });

  const revisionMutation = useMutation({
    mutationFn: (status: "needs_revision" | "understood") =>
      api.setNoteRevisionStatus(note.id, { revision_status: status }),
    onSuccess: (updated) => {
      onFeedback(`Marked "${updated.title}" as ${updated.revision_status.replace("_", " ")}.`);
      invalidateNotes();
    },
    onError: (err: Error) => onFeedback(err.message),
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
      onFeedback(`Saved edits to "${updated.title}".`);
      invalidateNotes();
    },
    onError: (err: Error) => onFeedback(err.message),
  });

  const regenerateMutation = useMutation({
    mutationFn: (sectionKeys?: string[]) =>
      api.regenerateNote(note.id, sectionKeys && sectionKeys.length > 0 ? { section_keys: sectionKeys } : {}),
    onSuccess: (updated, sectionKeys) => {
      setSelectedSectionKeys([]);
      onFeedback(
        sectionKeys && sectionKeys.length > 0
          ? `Regenerated ${sectionKeys.length} section(s) in "${updated.title}".`
          : `Regenerated entire note "${updated.title}" (${updated.sections.length} sections).`,
      );
      invalidateNotes();
    },
    onError: (err: Error) => onFeedback(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteNote(note.id),
    onSuccess: (res) => {
      setConfirmDelete(false);
      onFeedback(`Deleted note "${res.title}".`);
      invalidateNotes();
      onDeleted();
    },
    onError: (err: Error) => onFeedback(err.message),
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

  const existingKeys = new Set(note.sections.map((s) => s.section_key));
  const addableSections = canonicalSections.filter((s) => !existingKeys.has(s.section_key));

  return (
    <article className="space-y-6">
      {/* Header + Breadcrumb + Controls */}
      <div className="space-y-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          {certification && (
            <span className="rounded bg-sky-100 px-2 py-0.5 font-mono font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
              {certification.code}
            </span>
          )}
          {domain && <span>→ {domain.name}</span>}
          {topic && <span>→ {topic.name}</span>}
          {subtopic && <span>→ {subtopic.name}</span>}
          {note.generated_by_model && (
            <span className="ml-auto font-mono text-[10px] text-slate-400">
              Model: {note.generated_by_model} · Reviewed {note.revision_count}x
            </span>
          )}
        </div>

        {isEditing ? (
          <div className="space-y-3">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-lg font-bold dark:border-slate-700 dark:bg-slate-900"
            />
            <textarea
              rows={2}
              value={editSummary}
              onChange={(e) => setEditSummary(e.target.value)}
              placeholder="Executive summary..."
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {note.title}
            </h2>
            {note.summary && (
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {note.summary}
              </p>
            )}
          </div>
        )}

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {isEditing ? (
            <>
              <button
                type="button"
                disabled={saveEditMutation.isPending}
                onClick={() => saveEditMutation.mutate()}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saveEditMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => bookmarkMutation.mutate()}
                disabled={bookmarkMutation.isPending}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-medium ${
                  note.is_bookmarked
                    ? "border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
                    : "border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {note.is_bookmarked ? "Bookmarked" : "Bookmark"}
              </button>

              <button
                type="button"
                onClick={() => revisionMutation.mutate("understood")}
                disabled={revisionMutation.isPending}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-medium ${
                  note.revision_status === "understood"
                    ? "border-emerald-500 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200"
                    : "border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Understood
              </button>

              <button
                type="button"
                onClick={() => revisionMutation.mutate("needs_revision")}
                disabled={revisionMutation.isPending}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-medium ${
                  note.revision_status === "needs_revision"
                    ? "border-sky-500 bg-sky-100 text-sky-900 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
                    : "border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                <BookMarked className="h-3.5 w-3.5" />
                Needs Revision
              </button>

              <button
                type="button"
                onClick={startEditing}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Note
              </button>

              {selectedSectionKeys.length > 0 && (
                <button
                  type="button"
                  disabled={regenerateMutation.isPending}
                  onClick={() => regenerateMutation.mutate(selectedSectionKeys)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-2.5 py-1.5 font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {regenerateMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Regenerate Selected ({selectedSectionKeys.length})
                </button>
              )}

              <button
                type="button"
                disabled={regenerateMutation.isPending}
                onClick={() => regenerateMutation.mutate(undefined)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                {regenerateMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Regenerate Topic
              </button>

              <button
                type="button"
                onClick={() => setShowSources((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <FileSearch className="h-3.5 w-3.5" />
                Sources ({note.note_sources.length || note.source_references.length})
              </button>

              {confirmDelete ? (
                <div className="ml-auto flex items-center gap-1.5 rounded border border-rose-300 bg-rose-50 px-2 py-1 dark:border-rose-900 dark:bg-rose-950/50">
                  <span className="font-medium text-rose-800 dark:text-rose-200">Delete note?</span>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate()}
                    disabled={deleteMutation.isPending}
                    className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-700"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded px-1.5 py-0.5 hover:bg-slate-200 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Expandable Source References & Grounding Evidence */}
      {showSources && (
        <section className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/60">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">
            Source References &amp; Grounding Provenance
          </h3>
          {note.note_sources.length === 0 && note.source_references.length === 0 ? (
            <p className="text-slate-500">
              No uploaded documents were linked when this note was created. Verify details against
              official Microsoft Learn documentation.
            </p>
          ) : note.note_sources.length > 0 ? (
            <ul className="space-y-2">
              {note.note_sources.map((src) => (
                <li
                  key={src.id}
                  className="rounded-md border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {src.source_title}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] dark:bg-slate-800">
                      {src.support_type.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Locator: <span className="font-mono">{src.source_locator}</span>
                    {src.page_number ? ` · Page ${src.page_number}` : ""}
                    {src.section_heading ? ` · Section: ${src.section_heading}` : ""}
                    {src.external_url && (
                      <>
                        {" · "}
                        <a
                          href={src.external_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-sky-600 hover:underline"
                        >
                          Open <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </>
                    )}
                  </p>
                  {src.excerpt && (
                    <blockquote className="mt-1.5 border-l-2 border-sky-400 pl-2.5 text-[11px] italic text-slate-600 dark:text-slate-400">
                      “{src.excerpt}”
                    </blockquote>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <ul className="space-y-1.5">
              {note.source_references.map((ref, idx) => (
                <li key={idx} className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  {String(ref.source_title ?? ref.title ?? "Source")} —{" "}
                  {String(ref.source_locator ?? ref.locator ?? "")}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Table of Contents (Reading mode) */}
      {!isEditing && note.sections.length > 0 && (
        <nav
          aria-label="Table of Contents"
          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/40"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <ListTree className="h-3.5 w-3.5 text-sky-600" />
              Table of Contents ({note.sections.length} sections)
            </span>
            <span className="text-[11px] text-slate-500">
              Check sections below to regenerate specific sections
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {note.sections.map((sec) => (
              <a
                key={sec.id}
                href={`#sec-${sec.section_key}`}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:text-sky-300"
              >
                {sec.heading}
              </a>
            ))}
          </div>
        </nav>
      )}

      {/* Sections: Editor OR Reader */}
      {isEditing ? (
        <div className="space-y-4">
          {editSections.map((sec, idx) => (
            <div
              key={`${sec.section_key}-${idx}`}
              className="space-y-2 rounded-lg border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={sec.heading}
                  onChange={(e) =>
                    setEditSections((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, heading: e.target.value } : item)),
                    )
                  }
                  className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={sec.grounding_type}
                  onChange={(e) => {
                    const g = e.target.value as GroundingType;
                    setEditSections((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, grounding_type: g, is_source_supported: g === "directly_supported" }
                          : item,
                      ),
                    );
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="directly_supported">Directly Supported</option>
                  <option value="additional_explanation">Additional Explanation</option>
                  <option value="inference">Inference</option>
                  <option value="needs_verification">Needs Verification</option>
                </select>
                <button
                  type="button"
                  onClick={() => setEditSections((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded border border-rose-200 px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                >
                  Remove
                </button>
              </div>
              <textarea
                rows={6}
                value={sec.content_markdown}
                onChange={(e) =>
                  setEditSections((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, content_markdown: e.target.value } : item,
                    ),
                  )
                }
                className="w-full rounded border border-slate-300 bg-white p-2.5 font-mono text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {note.sections.map((sec) => {
            const gType: GroundingType =
              sec.grounding_type in GROUNDING_STYLES
                ? sec.grounding_type
                : sec.is_source_supported
                  ? "directly_supported"
                  : "needs_verification";
            const badge = GROUNDING_STYLES[gType];
            const isChecked = selectedSectionKeys.includes(sec.section_key);

            return (
              <section
                key={sec.id}
                id={`sec-${sec.section_key}`}
                className="scroll-mt-20 space-y-2.5 rounded-lg border border-slate-100 p-4 dark:border-slate-800/80"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSectionSelect(sec.section_key)}
                      aria-label={`Select ${sec.heading} for regeneration`}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                    />
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {sec.heading}
                    </h3>
                  </label>

                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <button
                      type="button"
                      disabled={regenerateMutation.isPending}
                      onClick={() => regenerateMutation.mutate([sec.section_key])}
                      title={`Regenerate "${sec.heading}" via Ollama`}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Regen
                    </button>
                  </div>
                </div>

                <MarkdownContent content={sec.content_markdown} />

                {sec.source_notes && (
                  <p className="text-[11px] text-slate-500">
                    <strong>Source note:</strong> {sec.source_notes}
                  </p>
                )}

                {sec.missing_info_notes && (
                  <div className="flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      <strong>Incomplete source gap:</strong> {sec.missing_info_notes}
                    </span>
                  </div>
                )}
              </section>
            );
          })}

          {/* Generate & append an additional canonical section on demand */}
          {addableSections.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs dark:border-slate-700">
              <Plus className="h-3.5 w-3.5 text-sky-600" />
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Generate additional section with Ollama:
              </span>
              <select
                value={addSectionKey}
                onChange={(e) => setAddSectionKey(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">Choose canonical section...</option>
                {addableSections.map((s) => (
                  <option key={s.section_key} value={s.section_key}>
                    {s.heading}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!addSectionKey || regenerateMutation.isPending}
                onClick={() => {
                  if (!addSectionKey) return;
                  regenerateMutation.mutate([addSectionKey]);
                  setAddSectionKey("");
                }}
                className="rounded bg-sky-600 px-3 py-1 font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {regenerateMutation.isPending ? "Generating..." : "Add Section"}
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

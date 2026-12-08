"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  FolderOpen,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { NoteReaderPanel } from "@/components/notes/NoteReaderPanel";
import { ResourceUploader } from "@/components/notes/ResourceUploader";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { api } from "@/services/api";

export default function NotesPage() {
  const queryClient = useQueryClient();
  const [selectedCertId, setSelectedCertId] = useState("");
  const [selectedDomainId, setSelectedDomainId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [revisionFilter, setRevisionFilter] = useState("");
  const [search, setSearch] = useState("");
  const [topicPrompt, setTopicPrompt] = useState("");
  const [selectedResourceIds, setSelectedResourceIds] = useState<string[]>([]);
  const [showResourceLibrary, setShowResourceLibrary] = useState(true);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  const [newTopicName, setNewTopicName] = useState("");
  const [showAddTopic, setShowAddTopic] = useState(false);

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
    queryFn: () => api.getResources(activeCertId || undefined, selectedDomainId || undefined),
    enabled: Boolean(activeCertId),
  });

  const notesQuery = useQuery({
    queryKey: [
      "notes",
      activeCertId,
      selectedDomainId,
      selectedTopicId,
      bookmarkedOnly,
      revisionFilter,
      search,
    ],
    queryFn: () =>
      api.getNotes({
        certificationId: activeCertId || undefined,
        domainId: selectedDomainId || undefined,
        topicId: selectedTopicId || undefined,
        bookmarkedOnly,
        revisionStatus: revisionFilter || undefined,
        q: search.trim() || undefined,
      }),
    enabled: Boolean(activeCertId),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      api.generateNote({
        certification_id: activeCertId,
        domain_id: selectedDomainId || undefined,
        topic_id: selectedTopicId || undefined,
        topic_title: topicPrompt.trim(),
        resource_ids: selectedResourceIds.length > 0 ? selectedResourceIds : undefined,
      }),
    onSuccess: (note) => {
      setAiMessage(
        `Generated grounded study note "${note.title}" (${note.sections.length} sections via ${note.generated_by_model ?? "Ollama"}).`,
      );
      setTopicPrompt("");
      setActiveNoteId(note.id);
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => setAiMessage(err.message),
  });

  const createTopicMutation = useMutation({
    mutationFn: () => {
      if (!selectedDomainId || !newTopicName.trim()) {
        throw new Error("Select a domain and enter a topic name.");
      }
      const slug = newTopicName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      return api.createTopic({
        domain_id: selectedDomainId,
        slug: slug || "custom-topic",
        name: newTopicName.trim(),
      });
    },
    onSuccess: (topic) => {
      setNewTopicName("");
      setShowAddTopic(false);
      setSelectedTopicId(topic.id);
      setTopicPrompt(topic.name);
      void queryClient.invalidateQueries({ queryKey: ["certifications"] });
    },
    onError: (err: Error) => setAiMessage(err.message),
  });

  const notes = notesQuery.data ?? [];
  const activeNote = notes.find((n) => n.id === activeNoteId) ?? notes[0] ?? null;
  const resources = resourcesQuery.data ?? [];

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    setAiMessage(null);
    if (!activeCertId || !topicPrompt.trim()) return;
    generateMutation.mutate();
  };

  const toggleResourcePick = (id: string) => {
    setSelectedResourceIds((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id],
    );
  };

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-8">
      <StatusBanner />

      {/* Top Header & Certification Selector */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
            <BookOpen className="h-3.5 w-3.5" />
            Phase 3 · AI Notes &amp; Learning Resource Engine
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Notes &amp; Study Resources</h1>
          {activeCert && (
            <p className="text-xs text-slate-500">
              Skills outline:{" "}
              <a
                href={activeCert.official_study_guide_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-sky-600 hover:underline dark:text-sky-400"
              >
                Official {activeCert.code} Study Guide <ExternalLink className="h-3 w-3" />
              </a>
              {activeCert.objectives_last_verified_at &&
                ` · Verified ${new Date(activeCert.objectives_last_verified_at).toLocaleDateString()}`}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select certification"
            value={activeCertId}
            onChange={(e) => {
              setSelectedCertId(e.target.value);
              setSelectedDomainId("");
              setSelectedTopicId("");
              setSelectedResourceIds([]);
              setActiveNoteId(null);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium dark:border-slate-700 dark:bg-slate-900"
          >
            {certsQuery.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowResourceLibrary((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FolderOpen className="h-3.5 w-3.5 text-sky-600" />
            {showResourceLibrary ? "Hide" : "Show"} Resource Library ({resources.length})
          </button>
        </div>
      </header>

      {/* Collapsible Resource Uploader & Document Library */}
      {showResourceLibrary && (
        <ResourceUploader
          certifications={certsQuery.data ?? []}
          selectedCertId={activeCertId}
          selectedDomainId={selectedDomainId}
          resources={resources}
        />
      )}

      {/* AI Notes Generation Bar */}
      <form
        onSubmit={handleGenerate}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={topicPrompt}
            onChange={(e) => setTopicPrompt(e.target.value)}
            placeholder="Topic to generate grounded notes for (e.g. Azure RBAC & Deny Assignments, VNet Peering & UDRs)..."
            className="min-w-[260px] flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="submit"
            disabled={!activeCertId || !topicPrompt.trim() || generateMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing &amp; Generating via qwen3:4b...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Grounded Notes
              </>
            )}
          </button>
        </div>

        {resources.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Focus sources (optional):</span>
            {resources.slice(0, 6).map((res) => {
              const active = selectedResourceIds.includes(res.id);
              return (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => toggleResourcePick(res.id)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                    active
                      ? "border-sky-600 bg-sky-100 font-medium text-sky-900 dark:bg-sky-950 dark:text-sky-200"
                      : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                  }`}
                >
                  {res.title}
                </button>
              );
            })}
          </div>
        )}
      </form>

      {aiMessage && (
        <div
          role="status"
          className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200"
        >
          {aiMessage}
        </div>
      )}

      {/* Main Workspace: Domain/Topic Tree + Notes List | Professional Note Reader */}
      <div className="grid gap-6 lg:grid-cols-[330px_1fr]">
        <aside className="space-y-4">
          {/* Domain & Topic Hierarchy Navigation */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <Layers className="h-3.5 w-3.5 text-sky-600" />
                Domains &amp; Topics
              </h2>
              {selectedDomainId && (
                <button
                  type="button"
                  onClick={() => setShowAddTopic((v) => !v)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400"
                >
                  <Plus className="h-3 w-3" /> Add Topic
                </button>
              )}
            </div>

            {showAddTopic && selectedDomainId && (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newTopicName}
                  onChange={(e) => setNewTopicName(e.target.value)}
                  placeholder="New topic name..."
                  className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => createTopicMutation.mutate()}
                  disabled={!newTopicName.trim() || createTopicMutation.isPending}
                  className="rounded bg-sky-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  Add
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedDomainId("");
                setSelectedTopicId("");
              }}
              className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium ${
                !selectedDomainId
                  ? "bg-sky-600 text-white"
                  : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              All Domains ({activeCert?.domains.length ?? 0})
            </button>

            <ul className="space-y-1.5">
              {activeCert?.domains.map((dom) => {
                const domActive = selectedDomainId === dom.id;
                return (
                  <li key={dom.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDomainId(dom.id);
                        setSelectedTopicId("");
                      }}
                      className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                        domActive
                          ? "bg-sky-50 font-semibold text-sky-900 ring-1 ring-sky-300 dark:bg-sky-950/60 dark:text-sky-200 dark:ring-sky-800"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate">{dom.name}</span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-500">
                          {dom.weight_min_pct}–{dom.weight_max_pct}%
                        </span>
                      </div>
                    </button>

                    {domActive && dom.topics.length > 0 && (
                      <ul className="ml-3 space-y-0.5 border-l border-slate-200 pl-2 dark:border-slate-800">
                        {dom.topics.map((t) => (
                          <li key={t.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTopicId(selectedTopicId === t.id ? "" : t.id);
                                if (!topicPrompt) setTopicPrompt(t.name);
                              }}
                              className={`w-full rounded px-2 py-1 text-left text-[11px] ${
                                selectedTopicId === t.id
                                  ? "bg-sky-600 font-medium text-white"
                                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                              }`}
                            >
                              {t.name}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Search & Filtered Notes List */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes & sections..."
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={bookmarkedOnly}
                  onChange={(e) => setBookmarkedOnly(e.target.checked)}
                />
                <Bookmark className="h-3 w-3 text-amber-500" />
                Bookmarked
              </label>

              <select
                aria-label="Filter by revision status"
                value={revisionFilter}
                onChange={(e) => setRevisionFilter(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Statuses</option>
                <option value="needs_revision">Needs Revision</option>
                <option value="understood">Understood</option>
                <option value="not_started">Not Started</option>
              </select>
            </div>

            {notes.length === 0 ? (
              <p className="text-xs text-slate-500">
                No study notes match this filter yet.
                {activeDomain ? ` Try generating a note for ${activeDomain.name}.` : ""}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {notes.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => setActiveNoteId(n.id)}
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition ${
                        activeNote?.id === n.id
                          ? "border-sky-600 bg-sky-50 dark:bg-sky-950/40"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {n.title}
                        </p>
                        {n.is_bookmarked && (
                          <Bookmark className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {n.sections.length} sections · {n.revision_status.replace("_", " ")}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Note Reader & Editor Surface */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          {!activeNote ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-sm text-slate-500">
              <BookOpen className="h-8 w-8 text-slate-300 dark:text-slate-700" />
              <p className="font-medium text-slate-700 dark:text-slate-300">
                No study note selected
              </p>
              <p className="max-w-md text-xs">
                Upload a PDF, DOCX, TXT, Markdown file, or Microsoft Learn URL above, then enter a
                topic and click <strong>Generate Grounded Notes</strong> to create detailed
                certification notes with local Qwen3.
              </p>
            </div>
          ) : (
            <NoteReaderPanel
              key={activeNote.id}
              note={activeNote}
              certification={activeCert}
              canonicalSections={sectionsCatalogQuery.data ?? []}
              onDeleted={() => setActiveNoteId(null)}
              onFeedback={(msg) => setAiMessage(msg)}
            />
          )}
        </section>
      </div>
    </main>
  );
}

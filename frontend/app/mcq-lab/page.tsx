"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Sparkles } from "lucide-react";
import { useState } from "react";
import { ErrorReviewPanel } from "@/components/mcq/ErrorReviewPanel";
import { ExamWorkspace } from "@/components/mcq/ExamWorkspace";
import { ResultsView } from "@/components/mcq/ResultsView";
import { RevisionSetup } from "@/components/mcq/RevisionSetup";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { api } from "@/services/api";
import type { ActiveExamSession, Difficulty, ExamReviewResponse } from "@/types/api";

type Tab = "setup" | "errors" | "revision";

export default function McqLabPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("setup");
  const [selectedCertId, setSelectedCertId] = useState("");
  const [domainId, setDomainId] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("brutal");
  const [questionCount, setQuestionCount] = useState(10);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [excludeExposed, setExcludeExposed] = useState(true);
  const [autoGenerate, setAutoGenerate] = useState(false);
  const [genCount, setGenCount] = useState(5);
  const [message, setMessage] = useState<string | null>(null);

  const [activeExam, setActiveExam] = useState<ActiveExamSession | null>(null);
  const [review, setReview] = useState<ExamReviewResponse | null>(null);

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const activeCertId = selectedCertId || certsQuery.data?.[0]?.id || "";
  const activeCert = certsQuery.data?.find((c) => c.id === activeCertId);

  const statsQuery = useQuery({
    queryKey: ["mcq-stats", activeCertId],
    queryFn: () => api.getQuestionStats(activeCertId),
    enabled: Boolean(activeCertId),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      api.generateMcqs({
        certification_id: activeCertId,
        count: genCount,
        difficulty,
        domain_id: domainId || undefined,
      }),
    onSuccess: (res) => {
      setMessage(
        `AI Generation complete: ${res.approved_count} approved, ${res.rejected_count} QC-rejected, ${res.duplicate_rejected_count} duplicates blocked.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["mcq-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => setMessage(err.message),
  });

  const startExamMutation = useMutation({
    mutationFn: () =>
      api.startExam({
        certification_id: activeCertId,
        question_count: questionCount,
        duration_minutes: durationMinutes,
        difficulty,
        domain_id: domainId || undefined,
        exclude_previously_exposed: excludeExposed,
        auto_generate_if_insufficient: autoGenerate,
      }),
    onSuccess: (session) => {
      setMessage(null);
      setReview(null);
      setActiveExam(session);
    },
    onError: (err: Error) => setMessage(err.message),
  });

  if (activeExam) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-8">
        <ExamWorkspace
          session={activeExam}
          onSubmitted={(res) => {
            setActiveExam(null);
            setReview(res);
            void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
            void queryClient.invalidateQueries({ queryKey: ["mcq-stats"] });
            void queryClient.invalidateQueries({ queryKey: ["incorrect-questions"] });
          }}
        />
      </main>
    );
  }

  if (review) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-8">
        <ResultsView review={review} onExit={() => setReview(null)} />
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-8">
      <StatusBanner />

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">MCQ Lab — Exam Simulator</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            BRUTAL / EXPERT non-repeating examinations, strict answer-key isolation, Error Review,
            and personalized Mode A / Mode B revision exams.
          </p>
        </div>

        <select
          aria-label="Select certification"
          value={activeCertId}
          onChange={(e) => {
            setSelectedCertId(e.target.value);
            setDomainId("");
          }}
          className="rounded-md border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
        >
          {certsQuery.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {(
          [
            ["setup", "Exam Setup & AI Generator"],
            ["errors", "Error Review (Incorrect Questions)"],
            ["revision", "Revision Exams (Mode A / Mode B)"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium ${
              tab === key
                ? "bg-sky-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {message && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
          {message}
        </div>
      )}

      {tab === "setup" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4 rounded-xl border border-slate-200 p-6 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-semibold">Start Timed Exam</h2>
              <p className="text-xs text-slate-500">
                Fresh unexposed pool:{" "}
                <strong>{statsQuery.data?.fresh_unexposed ?? 0}</strong> /{" "}
                {statsQuery.data?.total_approved ?? 0} approved questions
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-slate-500">Domain</span>
                <select
                  value={domainId}
                  onChange={(e) => setDomainId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-transparent px-2.5 py-2 text-sm dark:border-slate-700"
                >
                  <option value="">All Domains</option>
                  {activeCert?.domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-500">Difficulty</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  className="w-full rounded-md border border-slate-300 bg-transparent px-2.5 py-2 text-sm capitalize dark:border-slate-700"
                >
                  <option value="brutal">Brutal (Default)</option>
                  <option value="expert">Expert</option>
                  <option value="advanced">Advanced</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="foundation">Foundation</option>
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-500">Questions</span>
                <input
                  type="number"
                  min={1}
                  max={65}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value) || 10)}
                  className="w-full rounded-md border border-slate-300 bg-transparent px-2.5 py-2 text-sm dark:border-slate-700"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-500">Timer (Minutes)</span>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                  className="w-full rounded-md border border-slate-300 bg-transparent px-2.5 py-2 text-sm dark:border-slate-700"
                />
              </label>
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={excludeExposed}
                  onChange={(e) => setExcludeExposed(e.target.checked)}
                />
                Exclude previously exposed questions (Non-Repetition enabled)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoGenerate}
                  onChange={(e) => setAutoGenerate(e.target.checked)}
                />
                Auto-generate fresh questions via Ollama if unexposed pool is insufficient
              </label>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
              <strong>Exam Instructions:</strong> Correct answers, hints, and explanations are
              completely hidden by the backend until you submit or the timer expires.
            </div>

            <button
              type="button"
              disabled={!activeCertId || startExamMutation.isPending}
              onClick={() => startExamMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {startExamMutation.isPending ? "Preparing Exam..." : "Start Timed Exam"}
            </button>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 p-6 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-semibold">Generate Original MCQs with Ollama</h2>
              <p className="text-xs text-slate-500">
                Uses your ingested PDFs/notes and exam template profile, then runs Quality Control
                and cosine-similarity duplicate detection before saving approved questions.
              </p>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-500">Batch Size (Questions to Generate)</span>
              <input
                type="number"
                min={1}
                max={20}
                value={genCount}
                onChange={(e) => setGenCount(Number(e.target.value) || 5)}
                className="w-32 rounded-md border border-slate-300 bg-transparent px-2.5 py-2 text-sm dark:border-slate-700"
              />
            </label>

            <button
              type="button"
              disabled={!activeCertId || generateMutation.isPending}
              onClick={() => generateMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {generateMutation.isPending
                ? "Generating & Running QC via Ollama..."
                : `Generate ${genCount} ${difficulty.toUpperCase()} Questions`}
            </button>
          </section>
        </div>
      )}

      {tab === "errors" && (
        <ErrorReviewPanel
          certificationId={activeCertId}
          onStartExam={(session) => {
            setReview(null);
            setActiveExam(session);
          }}
        />
      )}

      {tab === "revision" && (
        <RevisionSetup
          certification={activeCert}
          onStartExam={(session) => {
            setReview(null);
            setActiveExam(session);
          }}
        />
      )}
    </main>
  );
}

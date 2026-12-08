"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { WrittenEvaluationView } from "@/components/written-exam/WrittenEvaluationView";
import { api } from "@/services/api";
import type { WrittenEvaluationResponse } from "@/types/api";

export default function WrittenExamPage() {
  const queryClient = useQueryClient();
  const [selectedCertId, setSelectedCertId] = useState("");
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [userAnswer, setUserAnswer] = useState("");
  const [evaluation, setEvaluation] = useState<WrittenEvaluationResponse | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });
  const activeCertId = selectedCertId || certsQuery.data?.[0]?.id || "";

  const questionsQuery = useQuery({
    queryKey: ["written-questions", activeCertId],
    queryFn: () => api.getWrittenQuestions(activeCertId || undefined),
    enabled: Boolean(activeCertId),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      api.generateWrittenQuestions({
        certification_id: activeCertId,
        count: 5,
        difficulty: "expert",
      }),
    onSuccess: (res) => {
      setStatusMsg(`Generated ${res.generated_count} written technical questions via Ollama.`);
      void queryClient.invalidateQueries({ queryKey: ["written-questions"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => setStatusMsg(err.message),
  });

  const submitMutation = useMutation({
    mutationFn: (questionId: string) =>
      api.submitWrittenAnswer({ written_question_id: questionId, user_answer: userAnswer }),
    onSuccess: (res) => {
      setEvaluation(res);
      setStatusMsg(null);
    },
    onError: (err: Error) => setStatusMsg(err.message),
  });

  const questions = questionsQuery.data ?? [];
  const activeQuestion = questions.find((q) => q.id === activeQuestionId) ?? questions[0] ?? null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeQuestion) return;
    submitMutation.mutate(activeQuestion.id);
  };

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-8">
      <StatusBanner />

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Written Exam Lab</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            One-word answers, exact CLI/Docker/Linux commands, definitions, troubleshooting, and
            scenario explanations graded deterministically or via local AI rubric.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select certification"
            value={activeCertId}
            onChange={(e) => {
              setSelectedCertId(e.target.value);
              setActiveQuestionId(null);
              setEvaluation(null);
            }}
            className="rounded-md border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
          >
            {certsQuery.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!activeCertId || generateMutation.isPending}
            onClick={() => generateMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {generateMutation.isPending ? "Generating..." : "Generate 5 Written Questions"}
          </button>
        </div>
      </header>

      {statusMsg && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Questions ({questions.length})
          </h2>
          {questions.length === 0 ? (
            <p className="text-xs text-slate-500">
              No written questions for this certification yet. Click &ldquo;Generate 5 Written
              Questions&rdquo; (with Ollama running) or add one via API.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {questions.map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveQuestionId(q.id);
                      setUserAnswer("");
                      setEvaluation(null);
                    }}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-xs ${
                      activeQuestion?.id === q.id
                        ? "border-sky-600 bg-sky-50 dark:bg-sky-950/40"
                        : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                    }`}
                  >
                    <p className="line-clamp-2 font-medium">{q.prompt_text}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {q.answer_format.replace("_", " ")} · {q.grading_mode} · {q.max_marks} marks
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="space-y-5">
          {!activeQuestion ? (
            <div className="rounded-xl border border-slate-200 p-6 text-sm text-slate-500 dark:border-slate-800">
              Select a written technical question to practice.
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-xl border border-slate-200 p-6 dark:border-slate-800"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono uppercase dark:bg-slate-800">
                  {activeQuestion.answer_format} · {activeQuestion.grading_mode}
                </span>
                <span className="text-slate-500">
                  {activeQuestion.difficulty} · {activeQuestion.max_marks} marks
                </span>
              </div>

              <p className="text-base font-medium leading-relaxed whitespace-pre-wrap">
                {activeQuestion.prompt_text}
              </p>

              {activeQuestion.answer_format === "one_word" ||
              activeQuestion.answer_format === "command" ||
              activeQuestion.answer_format === "short_answer" ? (
                <input
                  type="text"
                  required
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  placeholder="Type your exact answer or command..."
                  className="w-full rounded-md border border-slate-300 bg-transparent px-3 py-2 font-mono text-sm dark:border-slate-700"
                />
              ) : (
                <textarea
                  rows={6}
                  required
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  placeholder="Write your technical response, steps, or configuration..."
                  className="w-full rounded-md border border-slate-300 bg-transparent p-3 font-mono text-sm dark:border-slate-700"
                />
              )}

              <button
                type="submit"
                disabled={submitMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitMutation.isPending ? "Evaluating..." : "Submit & Evaluate"}
              </button>
            </form>
          )}

          {evaluation && <WrittenEvaluationView result={evaluation} />}
        </section>
      </div>
    </main>
  );
}

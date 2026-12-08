"use client";

import { Clock, Flag, Send } from "lucide-react";
import { useCallback, useState } from "react";
import { useExamTimer } from "@/hooks/useExamTimer";
import { api } from "@/services/api";
import type { ActiveExamSession, ExamReviewResponse } from "@/types/api";

interface Props {
  session: ActiveExamSession;
  onSubmitted: (review: ExamReviewResponse) => void;
}

export function ExamWorkspace({ session, onSubmitted }: Props) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    for (const q of session.questions) {
      init[q.session_question_id] = [...q.selected_option_keys];
    }
    return init;
  });
  const [flags, setFlags] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const q of session.questions) {
      init[q.session_question_id] = q.is_flagged;
    }
    return init;
  });
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finalizeExam = useCallback(
    async (timedOut: boolean) => {
      setSubmitting(true);
      setError(null);
      try {
        const result = await api.submitExam(session.session_id, timedOut);
        onSubmitted(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to submit exam.");
        setSubmitting(false);
      }
    },
    [session.session_id, onSubmitted],
  );

  const { formatted, remainingSeconds } = useExamTimer(
    session.remaining_seconds,
    session.status === "in_progress" && !submitting,
    () => void finalizeExam(true),
  );

  const currentQuestion = session.questions[currentIdx];
  if (!currentQuestion) return null;

  const selectedKeys = answers[currentQuestion.session_question_id] ?? [];
  const isFlagged = Boolean(flags[currentQuestion.session_question_id]);

  const persistChoice = async (nextKeys: string[], nextFlag: boolean) => {
    setAnswers((prev) => ({ ...prev, [currentQuestion.session_question_id]: nextKeys }));
    setFlags((prev) => ({ ...prev, [currentQuestion.session_question_id]: nextFlag }));
    try {
      await api.saveExamAnswer(session.session_id, {
        session_question_id: currentQuestion.session_question_id,
        selected_option_keys: nextKeys,
        is_flagged: nextFlag,
        time_spent_seconds: 0,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save progress.");
    }
  };

  const toggleOption = (optionKey: string) => {
    const isMulti = currentQuestion.required_selections > 1 || currentQuestion.question_type === "multiple_choice";
    let next: string[];
    if (isMulti) {
      next = selectedKeys.includes(optionKey)
        ? selectedKeys.filter((k) => k !== optionKey)
        : [...selectedKeys, optionKey];
    } else {
      next = [optionKey];
    }
    void persistChoice(next, isFlagged);
  };

  const answeredCount = session.questions.filter(
    (q) => (answers[q.session_question_id]?.length ?? 0) > 0,
  ).length;
  const unansweredCount = session.questions.length - answeredCount;
  const flaggedCount = session.questions.filter((q) => flags[q.session_question_id]).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-500">{session.session_type}</p>
          <h2 className="text-base font-bold">{session.title}</h2>
        </div>

        <div className="flex items-center gap-4">
          <div
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-sm font-semibold ${
              remainingSeconds <= 300
                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                : "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200"
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{formatted}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Submit Exam
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
        <article className="space-y-5 rounded-xl border border-slate-200 p-6 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <span className="text-sm font-semibold">
              Question {currentIdx + 1} of {session.questions.length}
            </span>
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded bg-slate-100 px-2 py-0.5 uppercase dark:bg-slate-800">
                {currentQuestion.difficulty}
              </span>
              {currentQuestion.required_selections > 1 && (
                <span className="rounded bg-sky-100 px-2 py-0.5 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200">
                  Select {currentQuestion.required_selections}
                </span>
              )}
              <button
                type="button"
                onClick={() => void persistChoice(selectedKeys, !isFlagged)}
                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-medium ${
                  isFlagged
                    ? "border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                    : "border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {isFlagged ? "Flagged" : "Flag"}
              </button>
            </div>
          </div>

          {currentQuestion.scenario_text && (
            <div className="rounded-lg bg-slate-50 p-4 text-sm whitespace-pre-wrap text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              {currentQuestion.scenario_text}
            </div>
          )}

          <p className="text-base font-medium leading-relaxed whitespace-pre-wrap">
            {currentQuestion.question_text}
          </p>

          <div className="space-y-2.5">
            {currentQuestion.options.map((opt) => {
              const checked = selectedKeys.includes(opt.option_key);
              return (
                <button
                  key={opt.option_key}
                  type="button"
                  onClick={() => toggleOption(opt.option_key)}
                  className={`flex w-full items-start gap-3 rounded-lg border p-3.5 text-left text-sm transition ${
                    checked
                      ? "border-sky-600 bg-sky-50 dark:bg-sky-950/40"
                      : "border-slate-200 hover:border-slate-400 dark:border-slate-800 dark:hover:border-slate-600"
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-300 font-mono text-xs font-bold dark:border-slate-600">
                    {opt.option_key}
                  </span>
                  <span className="leading-relaxed">{opt.option_text}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-40 dark:border-slate-700"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentIdx >= session.questions.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))}
              className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </article>

        <aside className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Question Navigator
          </h3>
          <div className="grid grid-cols-5 gap-2">
            {session.questions.map((q, idx) => {
              const isAns = (answers[q.session_question_id]?.length ?? 0) > 0;
              const isFlg = Boolean(flags[q.session_question_id]);
              return (
                <button
                  key={q.session_question_id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`relative rounded border py-1.5 font-mono text-xs font-semibold ${
                    idx === currentIdx
                      ? "border-sky-600 bg-sky-600 text-white"
                      : isAns
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : "border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  }`}
                >
                  {idx + 1}
                  {isFlg && (
                    <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })}
          </div>
          <div className="space-y-1 border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <p>Answered: {answeredCount}</p>
            <p>Unanswered: {unansweredCount}</p>
            <p>Flagged: {flaggedCount}</p>
          </div>
        </aside>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold">Confirm Exam Submission</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              You have answered <strong>{answeredCount}</strong> of{" "}
              <strong>{session.questions.length}</strong> questions ({unansweredCount} unanswered,{" "}
              {flaggedCount} flagged). Once submitted, answers lock and explanations reveal.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
              >
                Continue Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void finalizeExam(false)}
                className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {submitting ? "Scoring..." : "Confirm & Score"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

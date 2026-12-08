"use client";

import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { api } from "@/services/api";
import type { ActiveExamSession } from "@/types/api";

interface Props {
  certificationId: string;
  onStartExam: (session: ActiveExamSession) => void;
}

export function ErrorReviewPanel({ certificationId, onStartExam }: Props) {
  const [onlyUnresolved, setOnlyUnresolved] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["incorrect-questions", certificationId, onlyUnresolved],
    queryFn: () =>
      api.getIncorrectQuestions({
        certificationId: certificationId || undefined,
        onlyUnresolved,
      }),
  });

  const retrySubset = async (questionIds?: string[]) => {
    if (!certificationId) return;
    setLaunching(true);
    setError(null);
    try {
      const session = await api.startRevisionExam({
        certification_id: certificationId,
        revision_mode: "mode_a_original_errors",
        only_unresolved: questionIds ? false : onlyUnresolved,
        min_times_wrong: 1,
        question_count: questionIds ? questionIds.length : 15,
        duration_minutes: 20,
        question_ids: questionIds,
      });
      onStartExam(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to launch retry session.");
    } finally {
      setLaunching(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyUnresolved}
            onChange={(e) => setOnlyUnresolved(e.target.checked)}
          />
          Show only unresolved mistakes
        </label>

        <button
          type="button"
          disabled={launching || !query.data?.length}
          onClick={() => void retrySubset()}
          className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Retry {onlyUnresolved ? "Unresolved" : "All"} Incorrect Questions
        </button>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}
      {query.isLoading && <p className="text-sm text-slate-500">Loading error history...</p>}

      {query.data && query.data.length === 0 && (
        <div className="rounded-xl border border-slate-200 p-6 text-sm text-slate-500 dark:border-slate-800">
          No incorrect question records match this filter. Historical records are preserved even
          after you master them.
        </div>
      )}

      {query.data && query.data.length > 0 && (
        <div className="space-y-3">
          {query.data.map((item) => (
            <article
              key={item.id}
              className="space-y-2 rounded-xl border border-slate-200 p-5 dark:border-slate-800"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 font-semibold ${
                      item.is_resolved
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                        : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                    }`}
                  >
                    {item.is_resolved ? "Mastered (History Preserved)" : "Unresolved"}
                  </span>
                  <span className="text-slate-500">
                    Missed {item.times_wrong}x · Retried correctly {item.times_retried_correctly}x
                  </span>
                </div>

                <button
                  type="button"
                  disabled={launching}
                  onClick={() => void retrySubset([item.question_id])}
                  className="rounded border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Retry Question
                </button>
              </div>

              <p className="text-sm font-medium">{item.question_text}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Your last selection:{" "}
                <strong className="font-mono">{item.last_selected_keys.join(", ") || "None"}</strong>{" "}
                · Correct:{" "}
                <strong className="font-mono text-emerald-600">
                  {item.correct_option_keys.join(", ")}
                </strong>
              </p>
              <p className="rounded bg-slate-50 p-3 text-xs dark:bg-slate-900">
                {item.explanation}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

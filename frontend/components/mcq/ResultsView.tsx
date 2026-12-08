"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import type { ExamReviewResponse } from "@/types/api";

interface Props {
  review: ExamReviewResponse;
  onExit: () => void;
}

export function ResultsView({ review, onExit }: Props) {
  const { summary } = review;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-6 dark:border-slate-800">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wider text-slate-500">Exam Results &amp; Review</p>
          <h2 className="text-2xl font-bold">{review.title}</h2>
          <p className="text-xs text-slate-500">{summary.score_disclaimer}</p>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-3xl font-bold text-sky-600 dark:text-sky-400">
              {summary.percentage_score}%
            </p>
            <p className="text-xs text-slate-500">
              {summary.raw_score} / {summary.max_score} marks ({summary.correct_count} correct,{" "}
              {summary.incorrect_count} incorrect)
            </p>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="rounded-md border border-slate-300 px-3.5 py-2 text-sm font-medium dark:border-slate-700"
          >
            Back to MCQ Lab
          </button>
        </div>
      </div>

      {summary.domain_breakdown.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="space-y-2 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
            <h3 className="text-sm font-semibold">Domain Performance</h3>
            {summary.domain_breakdown.map((d, idx) => (
              <div key={idx} className="flex justify-between text-xs">
                <span>{d.domain_name}</span>
                <span className="font-mono font-semibold">
                  {d.correct}/{d.total} ({d.percentage}%)
                </span>
              </div>
            ))}
          </section>

          <section className="space-y-2 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
            <h3 className="text-sm font-semibold">Revision Recommendations</h3>
            {summary.revision_recommendations.length === 0 ? (
              <p className="text-xs text-emerald-600">Strong performance across all tested areas.</p>
            ) : (
              <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                {summary.revision_recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <section className="space-y-4">
        <h3 className="text-base font-semibold">Question-by-Question Explanations</h3>
        {review.questions.map((q) => (
          <article
            key={q.session_question_id}
            className="space-y-3 rounded-xl border border-slate-200 p-5 dark:border-slate-800"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                {q.is_correct ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-rose-600" />
                )}
                Question {q.display_order} · {q.is_correct ? "Correct" : "Incorrect"} (
                {q.marks_awarded}/{q.max_marks})
              </span>
              <span className="uppercase text-slate-500">{q.difficulty}</span>
            </div>

            {q.scenario_text && (
              <p className="rounded bg-slate-50 p-3 text-xs whitespace-pre-wrap dark:bg-slate-900">
                {q.scenario_text}
              </p>
            )}
            <p className="text-sm font-medium">{q.question_text}</p>

            <div className="space-y-2 text-xs">
              {q.options.map((o) => {
                const selected = q.selected_option_keys.includes(o.option_key);
                return (
                  <div
                    key={o.option_key}
                    className={`rounded-lg border p-3 ${
                      o.is_correct
                        ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                        : selected
                          ? "border-rose-500 bg-rose-50/70 dark:bg-rose-950/30"
                          : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <p className="font-semibold">
                      {o.option_key}. {o.option_text}{" "}
                      {o.is_correct && <span className="text-emerald-700 dark:text-emerald-300">(Correct)</span>}
                      {selected && !o.is_correct && (
                        <span className="text-rose-700 dark:text-rose-300">(Your Answer)</span>
                      )}
                    </p>
                    {o.distractor_explanation && (
                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                        {o.distractor_explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-lg bg-sky-50 p-3 text-xs text-slate-800 dark:bg-sky-950/30 dark:text-slate-200">
              <strong>Explanation:</strong> {q.explanation}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

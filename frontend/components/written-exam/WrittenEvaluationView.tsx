"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import type { WrittenEvaluationResponse } from "@/types/api";

export function WrittenEvaluationView({ result }: { result: WrittenEvaluationResponse }) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          {result.is_correct ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          ) : (
            <XCircle className="h-5 w-5 text-rose-600" />
          )}
          <span className="font-semibold">
            {result.is_correct ? "Correct" : "Needs Improvement"} · {result.marks_awarded}/
            {result.max_marks} ({result.percentage_score}%)
          </span>
        </div>
        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs dark:bg-slate-800">
          {result.evaluation_method} ({result.matched_rule})
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2 text-xs">
        <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
          <p className="font-semibold text-slate-500">Your Answer</p>
          <p className="mt-1 whitespace-pre-wrap font-mono">{result.user_answer}</p>
        </div>
        <div className="rounded-lg bg-emerald-50/70 p-3 dark:bg-emerald-950/30">
          <p className="font-semibold text-emerald-700 dark:text-emerald-300">Expected Answer</p>
          <p className="mt-1 whitespace-pre-wrap font-mono">{result.expected_answer}</p>
          {result.accepted_alternatives.length > 0 && (
            <p className="mt-2 text-slate-600 dark:text-slate-400">
              Accepted alternatives: {result.accepted_alternatives.join(", ")}
            </p>
          )}
          {result.command_aliases.length > 0 && (
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Command aliases: {result.command_aliases.join(", ")}
            </p>
          )}
        </div>
      </div>

      <div className="text-xs leading-relaxed">
        <p className="font-semibold">Explanation</p>
        <p className="mt-1 text-slate-600 dark:text-slate-300">{result.explanation}</p>
      </div>

      {result.missing_points.length > 0 && (
        <div className="text-xs">
          <p className="font-semibold text-amber-700 dark:text-amber-300">Missing Points</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600 dark:text-slate-300">
            {result.missing_points.map((m, idx) => (
              <li key={idx}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {result.improvement_suggestions.length > 0 && (
        <div className="text-xs">
          <p className="font-semibold text-sky-700 dark:text-sky-300">Improvement Suggestions</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600 dark:text-slate-300">
            {result.improvement_suggestions.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

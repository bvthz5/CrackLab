"use client";

import { AlertCircle, CheckCircle2, Lightbulb, XCircle } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import type { WrittenEvaluationResponse } from "@/types/api";

export function WrittenEvaluationView({
  result,
}: {
  readonly result: WrittenEvaluationResponse;
}) {
  return (
    <Card padding="lg" className="space-y-5 border-[#DCE4F2]">
      {/* Header Result Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F7] pb-4">
        <div className="flex items-center gap-2.5">
          {result.is_correct ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#15803D]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#DC2626]">
              <XCircle className="h-5 w-5" />
            </div>
          )}
          <div>
            <p className="font-display text-base font-bold text-[#172033]">
              {result.is_correct ? "Answer Accepted" : "Needs Improvement"}
            </p>
            <p className="font-mono text-xs text-[#64748B] tabular-nums">
              Marks earned: <strong className="text-[#172033]">{result.marks_awarded}</strong> /{" "}
              {result.max_marks} ({result.percentage_score}%)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={result.evaluation_method === "deterministic" ? "accent" : "neutral"} mono>
            {result.evaluation_method}
          </Badge>
          {result.matched_rule && (
            <Badge tone="neutral" mono>
              {result.matched_rule}
            </Badge>
          )}
        </div>
      </div>

      {/* Submitted vs Expected Comparison */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5 rounded-xl border border-[#E5EAF1] bg-[#F8FAFC] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Your Submitted Answer
          </p>
          <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#172033]">
            {result.user_answer || "(Empty response)"}
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-[#BBF7D0] bg-[#ECFDF5]/65 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
            Expected Reference Answer
          </p>
          <p className="whitespace-pre-wrap font-mono text-xs font-medium leading-relaxed text-[#172033]">
            {result.expected_answer}
          </p>
          {result.accepted_alternatives.length > 0 && (
            <p className="text-xs text-[#334155]">
              <span className="font-medium text-[#15803D]">Accepted alternatives:</span>{" "}
              <span className="font-mono">{result.accepted_alternatives.join(", ")}</span>
            </p>
          )}
          {result.command_aliases.length > 0 && (
            <p className="text-xs text-[#334155]">
              <span className="font-medium text-[#15803D]">Command aliases:</span>{" "}
              <span className="font-mono">{result.command_aliases.join(", ")}</span>
            </p>
          )}
        </div>
      </div>

      {/* Rubric Breakdown */}
      {result.rubric_breakdown.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#172033]">Rubric Breakdown</p>
          <div className="divide-y divide-[#EDF1F7] rounded-xl border border-[#E5EAF1] bg-white">
            {result.rubric_breakdown.map((row, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs">
                <div>
                  <p className="font-medium text-[#172033]">{row.criterion}</p>
                  {row.notes && <p className="mt-0.5 text-[#64748B]">{row.notes}</p>}
                </div>
                <span className="shrink-0 font-mono font-semibold tabular-nums text-[#3157C8]">
                  {row.marks_awarded} / {row.max_marks}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Explanation */}
      <div className="rounded-xl border border-[#C7D6FE] bg-[#EDF2FF]/60 p-4 text-xs leading-relaxed">
        <p className="font-semibold text-[#24429E]">Technical Explanation</p>
        <p className="mt-1 text-[#172033]">{result.explanation}</p>
      </div>

      {/* Missing Concepts / Technical Errors / Suggestions */}
      <div className="grid gap-4 md:grid-cols-2">
        {result.missing_points.length > 0 && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs">
            <p className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]">
              <AlertCircle className="h-3.5 w-3.5" />
              Missing Concepts
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[#78350F]">
              {result.missing_points.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        {result.incorrect_statements.length > 0 && (
          <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs">
            <p className="inline-flex items-center gap-1.5 font-semibold text-[#B91C1C]">
              <XCircle className="h-3.5 w-3.5" />
              Technical Errors
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[#991B1B]">
              {result.incorrect_statements.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {result.improvement_suggestions.length > 0 && (
        <div className="rounded-xl border border-[#E5EAF1] bg-[#F8FAFC] p-4 text-xs">
          <p className="inline-flex items-center gap-1.5 font-semibold text-[#172033]">
            <Lightbulb className="h-3.5 w-3.5 text-[#3157C8]" />
            Improvement Suggestions
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-[#475569]">
            {result.improvement_suggestions.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

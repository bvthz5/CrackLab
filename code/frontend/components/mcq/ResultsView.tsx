"use client";

import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, CardHeader, ProgressBar, Tabs } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { ExamReviewResponse } from "@/types/api";

interface Props {
  readonly review: ExamReviewResponse;
  readonly onExit: () => void;
  readonly exitLabel?: string;
}

export function ResultsView({ review, onExit, exitLabel = "Back to MCQ Lab" }: Props) {
  const { summary } = review;
  const [filter, setFilter] = useState<"all" | "incorrect" | "correct">("all");

  const filteredQuestions = review.questions.filter((q) => {
    if (filter === "incorrect") return !q.is_correct;
    if (filter === "correct") return q.is_correct;
    return true;
  });

  const pctNum = Number(summary.percentage_score) || 0;
  const scoreTone = pctNum >= 75 ? "success" : pctNum >= 50 ? "warning" : "error";

  return (
    <div className="space-y-6">
      {/* Summary Header Card */}
      <Card padding="lg" className="border-[#DCE4F2]">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">CrackLab Practice Scoring</Badge>
              <Badge tone="neutral">{review.session_type.replaceAll("_", " ")}</Badge>
              <Badge tone={review.status === "timed_out" ? "warning" : "success"}>
                {review.status.replaceAll("_", " ")}
              </Badge>
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#172033]">
              {review.title}
            </h2>
            <p className="text-xs text-[#64748B]">{summary.score_disclaimer}</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl border border-[#DCE4F2] bg-[#F8FAFF] px-5 py-3 text-right">
              <p className="font-display text-3xl font-bold tabular-nums text-[#3157C8]">
                {summary.percentage_score}%
              </p>
              <p className="text-xs text-[#64748B] tabular-nums">
                {summary.raw_score} / {summary.max_score} marks
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Button variant="outline" size="sm" onClick={onExit} leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
                {exitLabel}
              </Button>
              {summary.incorrect_count > 0 && (
                <Link href="/revision-center">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  >
                    Revise Mistakes
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="mt-5 grid gap-3 border-t border-[#EDF1F7] pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-[#F8FAFC] px-4 py-3">
            <p className="text-[11px] font-medium text-[#64748B]">Correct Answers</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#15803D]">
              {summary.correct_count}
            </p>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] px-4 py-3">
            <p className="text-[11px] font-medium text-[#64748B]">Incorrect Answers</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#B91C1C]">
              {summary.incorrect_count}
            </p>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] px-4 py-3">
            <p className="text-[11px] font-medium text-[#64748B]">Unanswered</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#B45309]">
              {summary.unanswered_count}
            </p>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] px-4 py-3">
            <p className="text-[11px] font-medium text-[#64748B]">Overall Accuracy</p>
            <div className="mt-2">
              <ProgressBar value={pctNum} tone={scoreTone} size="sm" label="Overall exam score" />
            </div>
          </div>
        </div>
      </Card>

      {/* Performance Breakdown Grid: Domain, Topic, Difficulty */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card padding="md" className="space-y-3">
          <CardHeader title="Domain Performance" />
          {summary.domain_breakdown.length === 0 ? (
            <p className="text-xs text-[#64748B]">No domain mappings on these questions.</p>
          ) : (
            <div className="space-y-3">
              {summary.domain_breakdown.map((d, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-[#172033]">{d.domain_name}</span>
                    <span className="shrink-0 font-mono tabular-nums text-[#475569]">
                      {d.correct}/{d.total} ({d.percentage}%)
                    </span>
                  </div>
                  <ProgressBar
                    value={d.percentage}
                    tone={d.percentage >= 75 ? "success" : d.percentage >= 50 ? "warning" : "error"}
                    size="xs"
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="md" className="space-y-3">
          <CardHeader title="Topic Performance" />
          {summary.topic_breakdown.length === 0 ? (
            <p className="text-xs text-[#64748B]">No specific topics mapped on these questions.</p>
          ) : (
            <div className="space-y-3">
              {summary.topic_breakdown.map((t, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-[#172033]">{t.topic_name}</span>
                    <span className="shrink-0 font-mono tabular-nums text-[#475569]">
                      {t.correct}/{t.total} ({t.percentage}%)
                    </span>
                  </div>
                  <ProgressBar
                    value={t.percentage}
                    tone={t.percentage >= 75 ? "success" : t.percentage >= 50 ? "warning" : "error"}
                    size="xs"
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="md" className="space-y-3">
          <CardHeader title="Difficulty & Next Steps" />
          {summary.difficulty_breakdown && summary.difficulty_breakdown.length > 0 && (
            <div className="space-y-2.5">
              {summary.difficulty_breakdown.map((diff) => (
                <div key={diff.difficulty} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="capitalize font-medium text-[#172033]">
                      {diff.difficulty}
                    </span>
                    <span className="font-mono tabular-nums text-[#475569]">
                      {diff.correct}/{diff.total} ({diff.percentage}%)
                    </span>
                  </div>
                  <ProgressBar
                    value={diff.percentage}
                    tone={
                      diff.percentage >= 75 ? "success" : diff.percentage >= 50 ? "warning" : "error"
                    }
                    size="xs"
                  />
                </div>
              ))}
            </div>
          )}

          {summary.revision_recommendations.length > 0 && (
            <div className="border-t border-[#EDF1F7] pt-3">
              <p className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#3157C8]">
                <Sparkles className="h-3.5 w-3.5" />
                Recommendations
              </p>
              <ul className="list-disc space-y-1 pl-4 text-xs text-[#475569]">
                {summary.revision_recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      {/* Question-by-Question Review */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-[#172033]">
            Detailed Explanations &amp; Answer Breakdown
          </h3>
          <Tabs
            value={filter}
            onChange={setFilter}
            items={[
              { id: "all", label: "All Questions", count: review.questions.length },
              { id: "incorrect", label: "Incorrect", count: summary.incorrect_count },
              { id: "correct", label: "Correct", count: summary.correct_count },
            ]}
          />
        </div>

        <div className="space-y-4">
          {filteredQuestions.map((q) => (
            <Card key={q.session_question_id} padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1F7] pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  {q.is_correct ? (
                    <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[#DC2626]" />
                  )}
                  <span className="text-sm font-semibold text-[#172033]">
                    Question {q.display_order}
                  </span>
                  <Badge tone={q.is_correct ? "success" : "error"}>
                    {q.is_correct ? "Correct" : "Incorrect"} · {q.marks_awarded}/{q.max_marks}
                  </Badge>
                  <Badge tone="neutral">{q.difficulty}</Badge>
                </div>
                <span className="text-xs text-[#64748B]">
                  Your selection:{" "}
                  <strong className="font-mono text-[#172033]">
                    {q.selected_option_keys.join(", ") || "Unanswered"}
                  </strong>
                </span>
              </div>

              {q.scenario_text && (
                <div className="rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] p-3.5 text-xs leading-relaxed whitespace-pre-wrap text-[#475569]">
                  {q.scenario_text}
                </div>
              )}

              <p className="text-[15px] font-medium leading-relaxed text-[#172033]">
                {q.question_text}
              </p>

              <div className="space-y-2">
                {q.options.map((o) => {
                  const selected = q.selected_option_keys.includes(o.option_key);
                  return (
                    <div
                      key={o.option_key}
                      className={cn(
                        "rounded-xl border p-3.5 text-xs",
                        o.is_correct
                          ? "border-[#BBF7D0] bg-[#ECFDF5]/70"
                          : selected
                            ? "border-[#FECACA] bg-[#FEF2F2]/75"
                            : "border-[#E5EAF1] bg-white",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[#172033]">
                          <span className="mr-1.5 font-mono">{o.option_key}.</span>
                          {o.option_text}
                        </p>
                        <div className="flex items-center gap-1.5">
                          {o.is_correct && <Badge tone="success">Correct Answer</Badge>}
                          {selected && !o.is_correct && <Badge tone="error">Your Answer</Badge>}
                        </div>
                      </div>
                      {o.distractor_explanation && (
                        <p className="mt-1.5 leading-relaxed text-[#475569]">
                          {o.distractor_explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-[#C7D6FE] bg-[#EDF2FF]/60 p-4 text-xs leading-relaxed text-[#1E3A8A]">
                <p className="font-semibold text-[#24429E]">Technical Explanation</p>
                <p className="mt-1 text-[#172033]">{q.explanation}</p>
              </div>

              {q.source_references && q.source_references.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[#EDF1F7] pt-3 text-xs text-[#64748B]">
                  <span className="font-medium text-[#475569]">Sources:</span>
                  {q.source_references.map((src, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5EAF1] bg-[#F8FAFC] px-2 py-0.5 text-[11px]"
                    >
                      <span>{src.source_title}</span>
                      {src.source_url_or_path.startsWith("http") && (
                        <a
                          href={src.source_url_or_path}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#3157C8] hover:underline"
                          aria-label={`Open ${src.source_title}`}
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

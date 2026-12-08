"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  Select,
  StatusAlert,
} from "@/components/ui";
import { api } from "@/services/api";
import type { ActiveExamSession, CertificationRead, Difficulty } from "@/types/api";

interface Props {
  readonly certificationId: string;
  readonly certification?: CertificationRead;
  readonly onStartExam: (session: ActiveExamSession) => void;
}

export function ErrorReviewPanel({ certificationId, certification, onStartExam }: Props) {
  const [onlyUnresolved, setOnlyUnresolved] = useState(true);
  const [topicId, setTopicId] = useState("");
  const [difficulty, setDifficulty] = useState<"" | Difficulty>("");
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allTopics = certification?.domains.flatMap((d) => d.topics) ?? [];

  const query = useQuery({
    queryKey: ["incorrect-questions", certificationId, topicId, difficulty, onlyUnresolved],
    queryFn: () =>
      api.getIncorrectQuestions({
        certificationId: certificationId || undefined,
        topicId: topicId || undefined,
        difficulty: difficulty || undefined,
        onlyUnresolved,
      }),
  });

  const retrySubset = async (questionIds?: string[], targetCertId?: string) => {
    const certToUse = targetCertId || certificationId || query.data?.[0]?.certification_id;
    if (!certToUse) return;
    setLaunching(true);
    setError(null);
    try {
      const session = await api.startRevisionExam({
        certification_id: certToUse,
        revision_mode: "mode_a_original_errors",
        only_unresolved: questionIds ? false : onlyUnresolved,
        topic_id: topicId || undefined,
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
      <Card padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={onlyUnresolved}
                onChange={(e) => setOnlyUnresolved(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#3157C8]"
              />
              Unresolved only
            </label>

            {allTopics.length > 0 && (
              <Select
                aria-label="Filter by topic"
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="w-52 py-1.5 text-xs"
              >
                <option value="">All Topics</option>
                {allTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            )}

            <Select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as "" | Difficulty)}
              className="w-40 py-1.5 text-xs"
            >
              <option value="">All Difficulties</option>
              <option value="foundation">Foundation</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
              <option value="brutal">Brutal</option>
            </Select>
          </div>

          <Button
            size="sm"
            loading={launching}
            disabled={!query.data?.length}
            onClick={() => void retrySubset()}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Retry {onlyUnresolved ? "Unresolved" : "Filtered"} ({query.data?.length ?? 0})
          </Button>
        </div>
      </Card>

      {error && <StatusAlert tone="error">{error}</StatusAlert>}
      {query.isLoading && <LoadingSkeleton rows={3} />}
      {query.isError && (
        <ErrorBanner
          message={query.error instanceof Error ? query.error.message : "Failed to load mistakes."}
          onRetry={() => void query.refetch()}
        />
      )}

      {query.data && query.data.length === 0 && (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-[#15803D]" />}
          title="No incorrect questions match this filter"
          description="Mistakes recorded during MCQ exams are preserved permanently here even after you master them."
        />
      )}

      {query.data && query.data.length > 0 && (
        <div className="space-y-3">
          {query.data.map((item) => (
            <Card key={item.id} padding="md" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1F7] pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={item.is_resolved ? "success" : "error"}>
                    {item.is_resolved ? "Mastered (History Kept)" : "Unresolved"}
                  </Badge>
                  {item.certification_code && (
                    <Badge tone="accent" mono>
                      {item.certification_code}
                    </Badge>
                  )}
                  <Badge tone="neutral">{item.difficulty}</Badge>
                  {item.topic_name && (
                    <span className="text-xs font-medium text-[#475569]">{item.topic_name}</span>
                  )}
                  <span className="text-xs text-[#64748B] tabular-nums">
                    Missed {item.times_wrong}x · Retried correctly {item.times_retried_correctly}x
                  </span>
                </div>

                <Button
                  variant="outline"
                  size="xs"
                  disabled={launching}
                  onClick={() => void retrySubset([item.question_id], item.certification_id)}
                  leftIcon={<RotateCcw className="h-3 w-3" />}
                >
                  Retry Question
                </Button>
              </div>

              {item.scenario_text && (
                <p className="rounded-lg bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#475569]">
                  {item.scenario_text}
                </p>
              )}

              <p className="text-sm font-medium leading-relaxed text-[#172033]">
                {item.question_text}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569]">
                <span>
                  Your last choice:{" "}
                  <strong className="font-mono text-[#B91C1C]">
                    {item.last_selected_keys.join(", ") || "Unanswered"}
                  </strong>
                </span>
                <span>
                  Correct key:{" "}
                  <strong className="font-mono text-[#15803D]">
                    {item.correct_option_keys.join(", ")}
                  </strong>
                </span>
              </div>

              <div className="rounded-lg border border-[#DCE4F2] bg-[#F8FAFF] p-3 text-xs leading-relaxed text-[#334155]">
                <strong className="text-[#24429E]">Explanation:</strong> {item.explanation}
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

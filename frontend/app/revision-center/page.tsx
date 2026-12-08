"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FilePenLine,
  History,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ErrorReviewPanel } from "@/components/mcq/ErrorReviewPanel";
import { ExamWorkspace } from "@/components/mcq/ExamWorkspace";
import { ResultsView } from "@/components/mcq/ResultsView";
import { RevisionSetup } from "@/components/mcq/RevisionSetup";
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  ProgressBar,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  useToast,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { api } from "@/services/api";
import type { ActiveExamSession, ExamReviewResponse } from "@/types/api";

type RevTab = "incorrect" | "generator" | "written" | "weak" | "history";

function RevisionCenterInner() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [selectedCertId, setSelectedCertId] = useState(searchParams.get("certId") ?? "");
  const [tab, setTab] = useState<RevTab>("incorrect");
  const [activeExam, setActiveExam] = useState<ActiveExamSession | null>(null);
  const [review, setReview] = useState<ExamReviewResponse | null>(null);

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const activeCertId = selectedCertId || certsQuery.data?.[0]?.id || "";
  const activeCert = certsQuery.data?.find((c) => c.id === activeCertId);

  const unresolvedWrittenQuery = useQuery({
    queryKey: ["unresolved-written", activeCertId],
    queryFn: () => api.getUnresolvedWritten({ certificationId: activeCertId || undefined }),
  });

  const weakTopicsQuery = useQuery({
    queryKey: ["revision-weak-topics", activeCertId],
    queryFn: () => api.getWeakTopics({ certificationId: activeCertId || undefined }),
  });

  const frequentMistakesQuery = useQuery({
    queryKey: ["frequent-mistakes", activeCertId],
    queryFn: () =>
      api.getIncorrectQuestions({
        certificationId: activeCertId || undefined,
        minTimesWrong: 2,
      }),
  });

  const revisionSessionsQuery = useQuery({
    queryKey: ["revision-sessions", activeCertId],
    queryFn: () => api.getRevisionSessions(activeCertId || undefined),
  });

  const openRevisionReview = async (sessionId: string) => {
    try {
      const res = await api.getExamResults(sessionId);
      setReview(res);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Cannot open review",
        description: err instanceof Error ? err.message : "Session not yet submitted.",
      });
    }
  };

  if (activeExam) {
    return (
      <ExamWorkspace
        session={activeExam}
        onSubmitted={(res) => {
          setActiveExam(null);
          setReview(res);
          void queryClient.invalidateQueries({ queryKey: ["incorrect-questions"] });
          void queryClient.invalidateQueries({ queryKey: ["revision-sessions"] });
          void queryClient.invalidateQueries({ queryKey: ["revision-weak-topics"] });
          void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        }}
      />
    );
  }

  if (review) {
    return (
      <ResultsView
        review={review}
        onExit={() => setReview(null)}
        exitLabel="Back to Revision Center"
      />
    );
  }

  const unresolvedWritten = unresolvedWrittenQuery.data ?? [];
  const weakTopics = weakTopicsQuery.data ?? [];
  const frequentMistakes = frequentMistakesQuery.data ?? [];
  const revSessions = revisionSessionsQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(certsQuery.data ?? []).map((cert) => {
              const selected = cert.id === activeCertId;
              return (
                <button
                  key={cert.id}
                  type="button"
                  onClick={() => setSelectedCertId(cert.id)}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    selected
                      ? "border-[#3157C8] bg-[#3157C8] text-white"
                      : "border-[#E5EAF1] bg-white text-[#475569] hover:bg-[#F3F6FA]",
                  )}
                >
                  {cert.code}
                </button>
              );
            })}
          </div>

          <Button
            size="sm"
            variant="primary"
            onClick={() => setTab("generator")}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          >
            Build Revision Exam
          </Button>
        </div>

        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            {
              id: "incorrect",
              label: "Incorrect MCQs",
              icon: <AlertCircle className="h-3.5 w-3.5" />,
            },
            {
              id: "generator",
              label: "Mode A / B Exam",
              icon: <RotateCcw className="h-3.5 w-3.5" />,
            },
            {
              id: "written",
              label: "Unresolved Written",
              count: unresolvedWritten.length,
              icon: <FilePenLine className="h-3.5 w-3.5" />,
            },
            {
              id: "weak",
              label: "Weak & Repeated",
              count: weakTopics.filter((w) => w.accuracy_pct < 70).length,
              icon: <AlertTriangle className="h-3.5 w-3.5" />,
            },
            {
              id: "history",
              label: "Revision Attempts",
              count: revSessions.length,
              icon: <History className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </Card>

      {tab === "incorrect" && (
        <ErrorReviewPanel
          certificationId={activeCertId}
          certification={activeCert}
          onStartExam={setActiveExam}
        />
      )}

      {tab === "generator" && (
        <RevisionSetup certification={activeCert} onStartExam={setActiveExam} />
      )}

      {tab === "written" && (
        <>
          {unresolvedWrittenQuery.isLoading ? (
            <LoadingSkeleton rows={3} />
          ) : unresolvedWrittenQuery.isError ? (
            <ErrorBanner
              message="Could not fetch unresolved written responses."
              onRetry={() => void unresolvedWrittenQuery.refetch()}
            />
          ) : unresolvedWritten.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6 text-[#15803D]" />}
              title="No unresolved written questions"
              description="Any written command or technical response graded below pass threshold appears here until you answer it accurately."
              action={
                <Link href={`/written-exam?certId=${activeCertId}`}>
                  <Button variant="secondary">Practice Written Exam</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {unresolvedWritten.map((item) => (
                <Card key={item.submission_id} padding="md" className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1F7] pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="error">
                        {item.marks_awarded}/{item.max_marks} ({item.percentage_score}%)
                      </Badge>
                      <Badge tone="accent" mono>
                        {item.certification_code}
                      </Badge>
                      <Badge tone="neutral">{item.answer_format.replaceAll("_", " ")}</Badge>
                      <Badge tone="neutral">{item.difficulty}</Badge>
                    </div>
                    <Link
                      href={`/written-exam?certId=${item.certification_id}&questionId=${item.written_question_id}`}
                    >
                      <Button size="xs" variant="primary" leftIcon={<RotateCcw className="h-3 w-3" />}>
                        Retry in Written Lab
                      </Button>
                    </Link>
                  </div>
                  <p className="text-sm font-medium text-[#172033]">{item.prompt_text}</p>
                  <div className="grid gap-3 md:grid-cols-2 text-xs">
                    <div className="rounded-lg bg-[#FEF2F2]/60 p-3">
                      <p className="font-semibold text-[#B91C1C]">Your Last Answer</p>
                      <p className="mt-1 font-mono text-[#172033]">{item.user_answer}</p>
                    </div>
                    <div className="rounded-lg bg-[#ECFDF5]/60 p-3">
                      <p className="font-semibold text-[#15803D]">Expected Reference</p>
                      <p className="mt-1 font-mono text-[#172033]">{item.expected_answer}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "weak" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card padding="md" className="space-y-4">
            <h2 className="text-sm font-semibold text-[#172033]">Weak Topics ({weakTopics.length})</h2>
            {weakTopics.length === 0 ? (
              <p className="text-xs text-[#64748B]">No practiced topics for this track yet.</p>
            ) : (
              <ul className="space-y-3">
                {weakTopics.map((t) => (
                  <li key={t.topic_id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#172033]">{t.topic_name}</span>
                      <span className="font-mono tabular-nums text-[#475569]">
                        {t.accuracy_pct}% ({t.correct_attempts}/{t.total_attempts})
                      </span>
                    </div>
                    <ProgressBar
                      value={t.accuracy_pct}
                      tone={
                        t.accuracy_pct < 50 ? "error" : t.accuracy_pct < 75 ? "warning" : "success"
                      }
                      size="xs"
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card padding="md" className="space-y-4">
            <h2 className="text-sm font-semibold text-[#172033]">
              Frequently Missed Concepts (Missed 2+ times)
            </h2>
            {frequentMistakes.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No questions have been missed more than once in this track.
              </p>
            ) : (
              <ul className="divide-y divide-[#EDF1F7]">
                {frequentMistakes.map((item) => (
                  <li key={item.id} className="space-y-1 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="error">Missed {item.times_wrong}x</Badge>
                      <span className="text-[#64748B]">{item.topic_name || item.difficulty}</span>
                    </div>
                    <p className="font-medium text-[#172033]">{item.question_text}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === "history" && (
        <>
          {revisionSessionsQuery.isLoading ? (
            <LoadingSkeleton rows={3} />
          ) : revSessions.length === 0 ? (
            <EmptyState
              icon={<History className="h-6 w-6" />}
              title="No revision exam attempts yet"
              description="Launch a Mode A (Original Errors) or Mode B (Fresh AI Scenarios) session to track remediation progress over time."
              action={
                <Button onClick={() => setTab("generator")} leftIcon={<RotateCcw className="h-4 w-4" />}>
                  Create Revision Exam
                </Button>
              }
            />
          ) : (
            <DataTable>
              <TableHead>
                <tr>
                  <TableHeaderCell>Session</TableHeaderCell>
                  <TableHeaderCell>Mode</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Score</TableHeaderCell>
                  <TableHeaderCell>Date</TableHeaderCell>
                  <TableHeaderCell className="text-right">Review</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {revSessions.map((rs) => (
                  <TableRow key={rs.id}>
                    <TableCell className="font-medium">
                      <p className="text-sm text-[#172033]">{rs.title}</p>
                      <p className="text-xs text-[#64748B]">
                        Built from {rs.source_question_count} mistake record(s)
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge tone={rs.revision_mode === "mode_b_fresh_on_mistakes" ? "accent" : "neutral"}>
                        {rs.revision_mode === "mode_b_fresh_on_mistakes"
                          ? "Mode B · Fresh AI"
                          : "Mode A · Original"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge tone={rs.status === "submitted" ? "success" : "warning"}>
                        {rs.status.replaceAll("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm font-semibold tabular-nums text-[#3157C8]">
                      {rs.percentage_score !== null ? `${rs.percentage_score}%` : "In Progress"}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {new Date(rs.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {rs.status === "in_progress" ? (
                        <Link href={`/mcq-lab?sessionId=${rs.exam_session_id}`}>
                          <Button size="xs" variant="primary">
                            Resume
                          </Button>
                        </Link>
                      ) : (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => void openRevisionReview(rs.exam_session_id)}
                        >
                          Results
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </DataTable>
          )}
        </>
      )}
    </div>
  );
}

export default function RevisionCenterPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <RevisionCenterInner />
    </Suspense>
  );
}

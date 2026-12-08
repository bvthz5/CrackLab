"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  CheckSquare,
  FilePenLine,
  History,
  Play,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ResultsView } from "@/components/mcq/ResultsView";
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  Select,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  useToast,
} from "@/components/ui";
import { api } from "@/services/api";
import type { ExamReviewResponse } from "@/types/api";

export default function ExamHistoryPage() {
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = useState<"mcq" | "written">("mcq");
  const [certId, setCertId] = useState("");
  const [sessionType, setSessionType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedReview, setSelectedReview] = useState<ExamReviewResponse | null>(null);
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const mcqHistoryQuery = useQuery({
    queryKey: ["exam-history", "mcq", certId, sessionType, statusFilter],
    queryFn: () =>
      api.listExamSessions({
        certificationId: certId || undefined,
        sessionType: sessionType || undefined,
        status: statusFilter || undefined,
        limit: 100,
      }),
  });

  const writtenHistoryQuery = useQuery({
    queryKey: ["written-submissions", certId],
    queryFn: () => api.getWrittenSubmissions(certId || undefined),
  });

  const openReview = async (sessionId: string) => {
    setLoadingReviewId(sessionId);
    try {
      const review = await api.getExamResults(sessionId);
      setSelectedReview(review);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Unable to open review",
        description: err instanceof Error ? err.message : "Results unavailable.",
      });
    } finally {
      setLoadingReviewId(null);
    }
  };

  if (selectedReview) {
    return (
      <ResultsView
        review={selectedReview}
        onExit={() => setSelectedReview(null)}
        exitLabel="Back to Exam History"
      />
    );
  }

  const mcqRows = mcqHistoryQuery.data ?? [];
  const writtenRows = writtenHistoryQuery.data ?? [];

  return (
    <div className="space-y-6">
      <Card padding="md">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={activeTab}
            onChange={setActiveTab}
            items={[
              {
                id: "mcq",
                label: "MCQ Exams",
                count: mcqRows.length,
                icon: <CheckSquare className="h-3.5 w-3.5" />,
              },
              {
                id: "written",
                label: "Written Submissions",
                count: writtenRows.length,
                icon: <FilePenLine className="h-3.5 w-3.5" />,
              },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              aria-label="Filter by certification"
              value={certId}
              onChange={(e) => setCertId(e.target.value)}
              className="w-44 py-1.5 text-xs"
            >
              <option value="">All Certifications</option>
              {(certsQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </Select>

            {activeTab === "mcq" && (
              <>
                <Select
                  aria-label="Filter by session type"
                  value={sessionType}
                  onChange={(e) => setSessionType(e.target.value)}
                  className="w-40 py-1.5 text-xs"
                >
                  <option value="">All Types</option>
                  <option value="regular">Regular Exam</option>
                  <option value="revision_original">Revision Mode A</option>
                  <option value="revision_fresh">Revision Mode B</option>
                </Select>
                <Select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-36 py-1.5 text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="submitted">Submitted</option>
                  <option value="timed_out">Timed Out</option>
                  <option value="in_progress">In Progress</option>
                </Select>
              </>
            )}
          </div>
        </div>
      </Card>

      {activeTab === "mcq" && (
        <>
          {mcqHistoryQuery.isLoading ? (
            <LoadingSkeleton rows={4} />
          ) : mcqHistoryQuery.isError ? (
            <ErrorBanner
              message={
                mcqHistoryQuery.error instanceof Error
                  ? mcqHistoryQuery.error.message
                  : "Could not fetch exam history."
              }
              onRetry={() => void mcqHistoryQuery.refetch()}
            />
          ) : mcqRows.length === 0 ? (
            <EmptyState
              icon={<History className="h-6 w-6" />}
              title="No MCQ exam sessions recorded yet"
              description="Start a timed MCQ or revision exam to build your complete practice history and score breakdown."
              action={
                <Link href="/mcq-lab">
                  <Button leftIcon={<Play className="h-4 w-4" />}>Open MCQ Lab</Button>
                </Link>
              }
            />
          ) : (
            <DataTable>
              <TableHead>
                <tr>
                  <TableHeaderCell>Examination</TableHeaderCell>
                  <TableHeaderCell>Cert</TableHeaderCell>
                  <TableHeaderCell>Mode</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Practice Score</TableHeaderCell>
                  <TableHeaderCell>Started</TableHeaderCell>
                  <TableHeaderCell className="text-right">Action</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {mcqRows.map((row) => (
                  <TableRow key={row.session_id}>
                    <TableCell className="font-medium">
                      <p className="text-sm text-[#172033]">{row.title}</p>
                      <p className="text-xs text-[#64748B]">
                        {row.correct_count}/{row.total_questions} correct
                        {row.raw_score ? ` · ${row.raw_score}/${row.max_score} marks` : ""}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge tone="accent" mono>
                        {row.certification_code}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs capitalize text-[#475569]">
                      {row.session_type.replaceAll("_", " ")}
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={
                          row.status === "submitted"
                            ? "success"
                            : row.status === "in_progress"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {row.status.replaceAll("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm font-semibold tabular-nums text-[#3157C8]">
                      {row.percentage_score !== null ? `${row.percentage_score}%` : "—"}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {new Date(row.started_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {row.status === "in_progress" ? (
                        <Link href={`/mcq-lab?sessionId=${row.session_id}`}>
                          <Button size="xs" variant="primary">
                            Resume
                          </Button>
                        </Link>
                      ) : (
                        <Button
                          size="xs"
                          variant="outline"
                          loading={loadingReviewId === row.session_id}
                          onClick={() => void openReview(row.session_id)}
                        >
                          Review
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

      {activeTab === "written" && (
        <>
          {writtenHistoryQuery.isLoading ? (
            <LoadingSkeleton rows={4} />
          ) : writtenHistoryQuery.isError ? (
            <ErrorBanner
              message="Could not fetch written submission history."
              onRetry={() => void writtenHistoryQuery.refetch()}
            />
          ) : writtenRows.length === 0 ? (
            <EmptyState
              icon={<FilePenLine className="h-6 w-6" />}
              title="No written exam submissions yet"
              description="Practice exact commands, definitions, and troubleshooting answers in the Written Exam Lab."
              action={
                <Link href="/written-exam">
                  <Button>Open Written Exam Lab</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {writtenRows.map((sub) => (
                <Card key={sub.submission_id} padding="md" className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1F7] pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {sub.is_correct ? (
                        <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[#DC2626]" />
                      )}
                      <Badge tone="accent" mono>
                        {sub.certification_code}
                      </Badge>
                      <Badge tone={sub.is_correct ? "success" : "error"}>
                        {sub.marks_awarded}/{sub.max_marks} ({sub.percentage_score}%)
                      </Badge>
                      <Badge tone="neutral">{sub.answer_format.replaceAll("_", " ")}</Badge>
                      <Badge tone="neutral" mono>
                        {sub.evaluation_method}
                      </Badge>
                    </div>
                    <span className="text-xs text-[#64748B]">
                      {new Date(sub.created_at).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-sm font-medium text-[#172033]">{sub.prompt_text}</p>

                  <div className="grid gap-3 md:grid-cols-2 text-xs">
                    <div className="rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] p-3">
                      <p className="font-semibold text-[#64748B]">Submitted</p>
                      <p className="mt-1 whitespace-pre-wrap font-mono text-[#172033]">
                        {sub.user_answer}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#BBF7D0] bg-[#ECFDF5]/60 p-3">
                      <p className="font-semibold text-[#15803D]">Expected</p>
                      <p className="mt-1 whitespace-pre-wrap font-mono text-[#172033]">
                        {sub.expected_answer}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  FilePenLine,
  FolderOpen,
  History,
  Play,
  RotateCcw,
  Target,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  ProgressBar,
  Select,
} from "@/components/ui";
import { api } from "@/services/api";
import type { DashboardActivityItem } from "@/types/api";

function formatRelativeDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const ACTIVITY_META: Record<
  DashboardActivityItem["type"],
  { readonly label: string; readonly icon: typeof BookOpen; readonly tone: "accent" | "success" | "warning" | "neutral" }
> = {
  exam: { label: "Exam", icon: CheckSquare, tone: "accent" },
  note: { label: "Note", icon: BookOpen, tone: "success" },
  resource: { label: "Resource", icon: FolderOpen, tone: "neutral" },
  revision: { label: "Revision", icon: RotateCcw, tone: "warning" },
};

export default function DashboardPage() {
  const [selectedCertId, setSelectedCertId] = useState("");

  const dashQuery = useQuery({
    queryKey: ["dashboard"],
    queryFn: api.getDashboard,
  });

  const data = dashQuery.data;
  const activeCert =
    data?.certifications.find((c) => c.id === selectedCertId) ?? data?.certifications[0];
  const certQueryParam = activeCert ? `?certId=${activeCert.id}` : "";

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Launch Bar */}
      <Card padding="lg" className="border-[#DCE4F2] bg-white">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">CrackLab Learning Workspace</Badge>
              <span className="text-xs text-[#64748B]">AZ-900 · AZ-104 · AZ-400</span>
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#172033]">
              Ready for focused certification practice
            </h2>
            <p className="max-w-2xl text-sm text-[#475569]">
              Study source-grounded notes, drill scenario MCQs under timed isolation, and grade
              exact CLI &amp; PowerShell responses locally.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {data && data.certifications.length > 0 && (
              <Select
                aria-label="Focus certification"
                value={activeCert?.id ?? ""}
                onChange={(e) => setSelectedCertId(e.target.value)}
                className="sm:w-56"
              >
                {data.certifications.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </Select>
            )}
            <Link href={`/mcq-lab${certQueryParam}`}>
              <Button size="md" leftIcon={<Play className="h-4 w-4" />} className="w-full sm:w-auto">
                Start MCQ Exam
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {dashQuery.isLoading && <LoadingSkeleton rows={4} />}

      {dashQuery.isError && (
        <ErrorBanner
          title="Could not load dashboard metrics"
          message={
            dashQuery.error instanceof Error
              ? dashQuery.error.message
              : "Ensure PostgreSQL and the CrackLab FastAPI backend are running on http://127.0.0.1:8000."
          }
          onRetry={() => void dashQuery.refetch()}
        />
      )}

      {data && (
        <>
          {/* Learning Overview KPI Row */}
          <section aria-label="Learning Overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Card padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#64748B]">Exams Completed</p>
                <Award className="h-4 w-4 text-[#3157C8]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172033]">
                {data.total_exams_completed}
              </p>
              <p className="mt-1 text-[11px] text-[#64748B]">Submitted &amp; scored sessions</p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#64748B]">Average Practice Score</p>
                <TrendingUp className="h-4 w-4 text-[#3157C8]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#3157C8]">
                {data.total_exams_completed > 0 ? `${data.average_practice_score}%` : "—"}
              </p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {data.total_exams_completed > 0
                  ? "CrackLab practice percentage"
                  : "Complete an exam to track"}
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#64748B]">Questions Attempted</p>
                <Target className="h-4 w-4 text-[#475569]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172033]">
                {data.total_questions_attempted}
              </p>
              <p className="mt-1 text-[11px] text-[#64748B]">Across MCQ &amp; Written labs</p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#64748B]">Incorrect Questions</p>
                <AlertCircle className="h-4 w-4 text-[#B91C1C]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172033]">
                {data.unresolved_incorrect_count}
                <span className="ml-1.5 text-xs font-normal text-[#64748B]">
                  / {data.incorrect_question_count} total
                </span>
              </p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {data.incorrect_question_count > 0
                  ? `${data.revision_progress_pct}% resolved`
                  : "No mistakes recorded yet"}
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#64748B]">Topics Needing Revision</p>
                <RotateCcw className="h-4 w-4 text-[#B45309]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172033]">
                {data.topics_needing_revision_count}
              </p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {data.notes_needing_revision_count} notes · {data.weak_topics.filter((w) => w.accuracy_pct < 70).length} weak topics
              </p>
            </Card>
          </section>

          {/* Quick Actions Strip */}
          <section aria-label="Quick Actions" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href={`/notes${certQueryParam}`}
              className="group flex items-center justify-between rounded-xl border border-[#E5EAF1] bg-white px-4 py-3.5 transition-all hover:border-[#C7D6FE] hover:bg-[#F8FAFF]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EDF2FF] text-[#3157C8]">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#172033]">Open Notes</p>
                  <p className="text-[11px] text-[#64748B]">Study &amp; synthesize notes</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3157C8]" />
            </Link>

            <Link
              href={`/mcq-lab${certQueryParam}`}
              className="group flex items-center justify-between rounded-xl border border-[#E5EAF1] bg-white px-4 py-3.5 transition-all hover:border-[#C7D6FE] hover:bg-[#F8FAFF]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EDF2FF] text-[#3157C8]">
                  <CheckSquare className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#172033]">Start MCQ Exam</p>
                  <p className="text-[11px] text-[#64748B]">Timed simulation &amp; QC bank</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3157C8]" />
            </Link>

            <Link
              href={`/written-exam${certQueryParam}`}
              className="group flex items-center justify-between rounded-xl border border-[#E5EAF1] bg-white px-4 py-3.5 transition-all hover:border-[#C7D6FE] hover:bg-[#F8FAFF]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EDF2FF] text-[#3157C8]">
                  <FilePenLine className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#172033]">Start Written Exam</p>
                  <p className="text-[11px] text-[#64748B]">CLI, PowerShell &amp; scenarios</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3157C8]" />
            </Link>

            <Link
              href={`/revision-center${certQueryParam}`}
              className="group flex items-center justify-between rounded-xl border border-[#E5EAF1] bg-white px-4 py-3.5 transition-all hover:border-[#C7D6FE] hover:bg-[#F8FAFF]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#B45309]">
                  <RotateCcw className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#172033]">Review Incorrect</p>
                  <p className="text-[11px] text-[#64748B]">
                    {data.unresolved_incorrect_count} unresolved question
                    {data.unresolved_incorrect_count === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3157C8]" />
            </Link>
          </section>

          {/* Certification Tracks */}
          <section aria-label="Azure Certifications" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold tracking-tight text-[#172033]">
                  Certification Tracks
                </h2>
                <p className="text-xs text-[#64748B]">
                  Live domain coverage, study note completion, and exam performance per track.
                </p>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {data.certifications.map((cert) => {
                const domainPct =
                  cert.domain_count > 0
                    ? Math.round((cert.domains_covered_count / cert.domain_count) * 100)
                    : 0;
                const notesPct =
                  cert.note_count > 0
                    ? Math.round((cert.understood_note_count / cert.note_count) * 100)
                    : 0;
                const isSelected = activeCert?.id === cert.id;

                return (
                  <Card
                    key={cert.id}
                    padding="md"
                    interactive
                    className={
                      isSelected ? "border-[#B6C8F7] ring-1 ring-[#3157C8]/15" : undefined
                    }
                  >
                    <div className="flex h-full flex-col justify-between gap-5">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge tone="accent" mono>
                              {cert.code}
                            </Badge>
                            <span className="text-xs capitalize text-[#64748B]">{cert.level}</span>
                          </div>
                          {cert.average_score !== null ? (
                            <span className="font-mono text-xs font-semibold tabular-nums text-[#3157C8]">
                              Avg {cert.average_score}%
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#94A3B8]">No exams yet</span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-display text-base font-semibold text-[#172033]">
                            {cert.title}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#64748B]">
                            {cert.description}
                          </p>
                        </div>

                        {cert.retirement_date && (
                          <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1.5 text-[11px] text-[#92400E]">
                            Retiring {cert.retirement_date} · Successor: AZ-401
                          </p>
                        )}

                        {/* Progress Bars */}
                        <div className="space-y-2.5 pt-1">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-[#475569]">Domain Coverage</span>
                              <span className="font-mono font-medium tabular-nums text-[#172033]">
                                {cert.domains_covered_count}/{cert.domain_count} domains
                              </span>
                            </div>
                            <ProgressBar
                              value={domainPct}
                              tone="accent"
                              size="xs"
                              label={`${cert.code} domain coverage`}
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-[#475569]">Notes Understood</span>
                              <span className="font-mono font-medium tabular-nums text-[#172033]">
                                {cert.note_count > 0
                                  ? `${cert.understood_note_count}/${cert.note_count}`
                                  : "0 notes"}
                              </span>
                            </div>
                            <ProgressBar
                              value={notesPct}
                              tone="success"
                              size="xs"
                              label={`${cert.code} notes completion`}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 border-t border-[#EDF1F7] pt-3.5">
                        <div className="grid grid-cols-4 gap-2 text-center">
                          <div className="rounded-lg bg-[#F8FAFC] py-1.5">
                            <p className="font-mono text-xs font-semibold tabular-nums text-[#172033]">
                              {cert.exam_attempts_count}
                            </p>
                            <p className="text-[10px] text-[#64748B]">Attempts</p>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] py-1.5">
                            <p className="font-mono text-xs font-semibold tabular-nums text-[#172033]">
                              {cert.approved_mcq_count}
                            </p>
                            <p className="text-[10px] text-[#64748B]">MCQs</p>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] py-1.5">
                            <p className="font-mono text-xs font-semibold tabular-nums text-[#172033]">
                              {cert.written_question_count}
                            </p>
                            <p className="text-[10px] text-[#64748B]">Written</p>
                          </div>
                          <div className="rounded-lg bg-[#F8FAFC] py-1.5">
                            <p className="font-mono text-xs font-semibold tabular-nums text-[#172033]">
                              {cert.resource_count}
                            </p>
                            <p className="text-[10px] text-[#64748B]">Sources</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <Link href={`/notes?certId=${cert.id}`}>
                            <Button variant="outline" size="xs" className="w-full">
                              Notes
                            </Button>
                          </Link>
                          <Link href={`/mcq-lab?certId=${cert.id}`}>
                            <Button variant="primary" size="xs" className="w-full">
                              MCQ Lab
                            </Button>
                          </Link>
                          <Link href={`/written-exam?certId=${cert.id}`}>
                            <Button variant="outline" size="xs" className="w-full">
                              Written
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>

          {/* Bottom Split: Recent Activity & Weak Topics */}
          <section className="grid gap-5 lg:grid-cols-12">
            <Card padding="md" className="lg:col-span-7">
              <CardHeader
                title="Recent Activity"
                description="Latest exams, generated notes, uploaded sources, and revision runs"
                action={
                  <Link href="/exam-history">
                    <Button variant="ghost" size="xs" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                      Exam History
                    </Button>
                  </Link>
                }
              />

              <div className="mt-4">
                {data.recent_activity.length === 0 ? (
                  <EmptyState
                    icon={<History className="h-5 w-5" />}
                    title="No study activity yet"
                    description="Upload a study guide in Learning Resources, generate your first note, or launch an MCQ exam to start building your timeline."
                    action={
                      <Link href="/resources">
                        <Button size="sm" variant="secondary">
                          Add Learning Resource
                        </Button>
                      </Link>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-[#EDF1F7]">
                    {data.recent_activity.map((item) => {
                      const meta = ACTIVITY_META[item.type];
                      const Icon = meta.icon;
                      return (
                        <li key={`${item.type}-${item.id}`}>
                          <Link
                            href={item.href}
                            className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-[#F8FAFC]"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F3F6FA] text-[#475569]">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-[#172033]">
                                  {item.title}
                                </p>
                                <p className="truncate text-xs text-[#64748B]">{item.subtitle}</p>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5">
                              <Badge tone={meta.tone}>{meta.label}</Badge>
                              <span className="hidden items-center gap-1 text-[11px] text-[#94A3B8] sm:inline-flex">
                                <Clock className="h-3 w-3" />
                                {formatRelativeDate(item.timestamp)}
                              </span>
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </Card>

            <Card padding="md" className="lg:col-span-5">
              <CardHeader
                title="Weak Topics"
                description="Lowest accuracy exam topics ranked for priority revision"
                action={
                  <Link href="/weak-topics">
                    <Button variant="ghost" size="xs" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                      All Topics
                    </Button>
                  </Link>
                }
              />

              <div className="mt-4">
                {data.weak_topics.length === 0 ? (
                  <EmptyState
                    icon={<CheckCircle2 className="h-5 w-5" />}
                    title="No topic telemetry yet"
                    description="Complete your first MCQ examination to see per-topic accuracy and automated remediation recommendations."
                    action={
                      <Link href={`/mcq-lab${certQueryParam}`}>
                        <Button size="sm" variant="secondary">
                          Open MCQ Lab
                        </Button>
                      </Link>
                    }
                  />
                ) : (
                  <ul className="space-y-3.5">
                    {data.weak_topics.map((topic) => {
                      const tone =
                        topic.accuracy_pct < 50
                          ? "error"
                          : topic.accuracy_pct < 75
                            ? "warning"
                            : "success";
                      return (
                        <li key={topic.topic_id} className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#172033]">
                                {topic.topic_name}
                              </p>
                              {topic.certification_code && (
                                <p className="truncate text-[11px] text-[#64748B]">
                                  {topic.certification_code}
                                  {topic.domain_name ? ` · ${topic.domain_name}` : ""}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#172033]">
                              {topic.accuracy_pct}%{" "}
                              <span className="font-normal text-[#64748B]">
                                ({topic.correct_attempts}/{topic.total_attempts})
                              </span>
                            </span>
                          </div>
                          <ProgressBar
                            value={topic.accuracy_pct}
                            tone={tone}
                            size="xs"
                            label={`${topic.topic_name} accuracy`}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

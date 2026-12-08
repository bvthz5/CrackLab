"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BarChart3,
  CheckSquare,
  History,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ErrorReviewPanel } from "@/components/mcq/ErrorReviewPanel";
import { ExamWorkspace } from "@/components/mcq/ExamWorkspace";
import { ResultsView } from "@/components/mcq/ResultsView";
import { RevisionSetup } from "@/components/mcq/RevisionSetup";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  LoadingSkeleton,
  ProgressBar,
  Select,
  StatusAlert,
  Tabs,
  useToast,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { api } from "@/services/api";
import type { ActiveExamSession, Difficulty, ExamReviewResponse } from "@/types/api";

type Tab = "setup" | "errors" | "revision";
type ExamModeChoice = "practice" | "full_mock" | "custom" | "revision";

const ACTIVE_SESSION_STORAGE_KEY = "cracklab.activeExamSessionId";

const DIFFICULTIES: readonly Difficulty[] = [
  "foundation",
  "intermediate",
  "advanced",
  "expert",
  "brutal",
];

function McqLabInner() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const initialTabParam = searchParams.get("tab");
  const [tab, setTab] = useState<Tab>(
    initialTabParam === "errors" || initialTabParam === "revision" ? initialTabParam : "setup",
  );
  const [selectedCertId, setSelectedCertId] = useState(searchParams.get("certId") ?? "");
  const [examMode, setExamMode] = useState<ExamModeChoice>("practice");
  const [domainId, setDomainId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty | "">("brutal");
  const [questionCount, setQuestionCount] = useState(10);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [excludeExposed, setExcludeExposed] = useState(true);
  const [autoGenerate, setAutoGenerate] = useState(false);

  // Batch generator state
  const [genCount, setGenCount] = useState(5);
  const [genDifficulty, setGenDifficulty] = useState<Difficulty>("brutal");

  const [validationError, setValidationError] = useState<string | null>(null);
  const [activeExam, setActiveExam] = useState<ActiveExamSession | null>(null);
  const [review, setReview] = useState<ExamReviewResponse | null>(null);
  const [resuming, setResuming] = useState(false);

  // Restore active exam session safely on refresh or deep link (?sessionId=... or ?reviewId=...)
  useEffect(() => {
    const reviewIdParam = searchParams.get("reviewId");
    const sessionIdParam = searchParams.get("sessionId");
    if (reviewIdParam) {
      setResuming(true);
      api
        .getExamResults(reviewIdParam)
        .then((res) => setReview(res))
        .catch(() => {
          /* ignore invalid id */
        })
        .finally(() => setResuming(false));
      return;
    }

    let storedId = sessionIdParam;
    if (!storedId) {
      try {
        storedId = window.sessionStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      } catch {
        storedId = null;
      }
    }
    if (!storedId) return;

    setResuming(true);
    api
      .getActiveExam(storedId)
      .then((session) => {
        if (session.status === "in_progress") {
          setActiveExam(session);
        } else {
          try {
            window.sessionStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        try {
          window.sessionStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
        } catch {
          // ignore
        }
      })
      .finally(() => setResuming(false));
  }, [searchParams]);

  const beginExamSession = (session: ActiveExamSession) => {
    try {
      window.sessionStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, session.session_id);
    } catch {
      // ignore
    }
    setValidationError(null);
    setReview(null);
    setActiveExam(session);
  };

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const activeCertId = selectedCertId || certsQuery.data?.[0]?.id || "";
  const activeCert = certsQuery.data?.find((c) => c.id === activeCertId);
  const activeDomain = activeCert?.domains.find((d) => d.id === domainId);
  const availableTopics = activeDomain
    ? activeDomain.topics
    : (activeCert?.domains.flatMap((d) => d.topics) ?? []);

  const statsQuery = useQuery({
    queryKey: ["mcq-stats", activeCertId],
    queryFn: () => api.getQuestionStats(activeCertId),
    enabled: Boolean(activeCertId),
  });

  const templatesQuery = useQuery({
    queryKey: ["templates", activeCertId],
    queryFn: () => api.getTemplates(activeCertId || undefined),
    enabled: Boolean(activeCertId),
  });

  const historyQuery = useQuery({
    queryKey: ["mcq-exams", activeCertId],
    queryFn: () => api.listExamSessions({ certificationId: activeCertId || undefined, limit: 6 }),
    enabled: Boolean(activeCertId),
  });

  const incorrectQuery = useQuery({
    queryKey: ["incorrect-questions-count", activeCertId],
    queryFn: () =>
      api.getIncorrectQuestions({ certificationId: activeCertId || undefined, onlyUnresolved: true }),
    enabled: Boolean(activeCertId),
  });

  const weakTopicsQuery = useQuery({
    queryKey: ["weak-topics", activeCertId],
    queryFn: () => api.getWeakTopics({ certificationId: activeCertId || undefined }),
    enabled: Boolean(activeCertId),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      api.generateMcqs({
        certification_id: activeCertId,
        count: genCount,
        difficulty: genDifficulty,
        domain_id: domainId || undefined,
        topic_id: topicId || undefined,
        template_id: templateId || undefined,
      }),
    onSuccess: (res) => {
      pushToast({
        tone: "success",
        title: `Generated ${res.approved_count} approved MCQ(s)`,
        description: `${res.rejected_count} QC-rejected · ${res.duplicate_rejected_count} duplicates blocked`,
      });
      void queryClient.invalidateQueries({ queryKey: ["mcq-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) =>
      pushToast({ tone: "error", title: "MCQ generation failed", description: err.message }),
  });

  const startExamMutation = useMutation({
    mutationFn: () => {
      const apiMode = examMode === "revision" ? "practice" : examMode;
      return api.startExam({
        certification_id: activeCertId,
        question_count: questionCount,
        duration_minutes: durationMinutes,
        difficulty: difficulty || undefined,
        domain_id: domainId || undefined,
        topic_id: topicId || undefined,
        template_id: templateId || undefined,
        exam_mode: apiMode,
        exclude_previously_exposed: excludeExposed,
        auto_generate_if_insufficient: autoGenerate,
      });
    },
    onSuccess: (session) => beginExamSession(session),
    onError: (err: Error) => setValidationError(err.message),
  });

  const handleModeChange = (mode: ExamModeChoice) => {
    setExamMode(mode);
    setValidationError(null);
    if (mode === "revision") {
      setTab("revision");
      return;
    }
    if (mode === "full_mock") {
      const defaultTpl = templatesQuery.data?.[0];
      setQuestionCount(defaultTpl?.default_question_count ?? 40);
      setDurationMinutes(defaultTpl?.duration_minutes ?? 100);
      setDomainId("");
      setTopicId("");
      setDifficulty("");
    } else if (mode === "practice") {
      setQuestionCount(10);
      setDurationMinutes(25);
    }
  };

  const handleStartExam = () => {
    setValidationError(null);
    if (!activeCertId) {
      setValidationError("Select a certification track first.");
      return;
    }
    if (questionCount < 1 || questionCount > 65) {
      setValidationError("Number of questions must be between 1 and 65.");
      return;
    }
    if (durationMinutes < 1 || durationMinutes > 240) {
      setValidationError("Duration must be between 1 and 240 minutes.");
      return;
    }
    if (
      !autoGenerate &&
      statsQuery.data &&
      statsQuery.data.total_approved === 0
    ) {
      setValidationError(
        "No approved MCQs exist in this certification bank yet. Generate MCQs with Ollama below or enable auto-generation.",
      );
      return;
    }
    startExamMutation.mutate();
  };

  const openExamResult = async (sessionId: string) => {
    try {
      const res = await api.getExamResults(sessionId);
      setReview(res);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Could not open exam review",
        description: err instanceof Error ? err.message : "Failed to load results.",
      });
    }
  };

  const resumeExamSession = async (sessionId: string) => {
    try {
      const session = await api.getActiveExam(sessionId);
      beginExamSession(session);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Could not resume session",
        description: err instanceof Error ? err.message : "Session unavailable.",
      });
    }
  };

  if (resuming) {
    return <LoadingSkeleton rows={4} />;
  }

  if (activeExam) {
    return (
      <ExamWorkspace
        session={activeExam}
        onSubmitted={(res) => {
          setActiveExam(null);
          setReview(res);
          void queryClient.invalidateQueries({ queryKey: ["mcq-stats"] });
          void queryClient.invalidateQueries({ queryKey: ["mcq-exams"] });
          void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          void queryClient.invalidateQueries({ queryKey: ["incorrect-questions"] });
          void queryClient.invalidateQueries({ queryKey: ["weak-topics"] });
        }}
      />
    );
  }

  if (review) {
    return <ResultsView review={review} onExit={() => setReview(null)} />;
  }

  const stats = statsQuery.data;
  const unresolvedCount = incorrectQuery.data?.length ?? 0;
  const totalDistCount = stats ? Math.max(1, stats.total_approved) : 1;

  return (
    <div className="space-y-6">
      {/* Top Certification Selector & Sub-tabs */}
      <Card padding="md">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            {(certsQuery.data ?? []).map((cert) => {
              const selected = cert.id === activeCertId;
              return (
                <button
                  key={cert.id}
                  type="button"
                  onClick={() => {
                    setSelectedCertId(cert.id);
                    setDomainId("");
                    setTopicId("");
                    setTemplateId("");
                  }}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    selected
                      ? "border-[#3157C8] bg-[#3157C8] text-white"
                      : "border-[#E5EAF1] bg-white text-[#475569] hover:bg-[#F3F6FA] hover:text-[#172033]",
                  )}
                >
                  {cert.code} — {cert.title}
                </button>
              );
            })}
          </div>

          <Tabs
            value={tab}
            onChange={(next) => {
              setTab(next);
              if (next === "setup" && examMode === "revision") setExamMode("practice");
            }}
            items={[
              { id: "setup", label: "Exam Setup", icon: <CheckSquare className="h-3.5 w-3.5" /> },
              {
                id: "errors",
                label: "Error Review",
                count: unresolvedCount,
                icon: <AlertCircle className="h-3.5 w-3.5" />,
              },
              {
                id: "revision",
                label: "Revision Exam",
                icon: <RotateCcw className="h-3.5 w-3.5" />,
              },
            ]}
          />
        </div>
      </Card>

      {tab === "errors" && (
        <ErrorReviewPanel
          certificationId={activeCertId}
          certification={activeCert}
          onStartExam={beginExamSession}
        />
      )}

      {tab === "revision" && (
        <RevisionSetup certification={activeCert} onStartExam={beginExamSession} />
      )}

      {tab === "setup" && (
        <>
          {/* Question Bank & Difficulty Overview */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="md">
              <p className="text-xs font-medium text-[#64748B]">Validated Questions</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#172033]">
                {stats?.total_approved ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">QC-approved &amp; deduplicated</p>
            </Card>
            <Card padding="md">
              <p className="text-xs font-medium text-[#64748B]">Fresh Unexposed</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#15803D]">
                {stats?.fresh_unexposed ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">Never seen in past sessions</p>
            </Card>
            <Card padding="md">
              <p className="text-xs font-medium text-[#64748B]">Unresolved Mistakes</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#B91C1C]">
                {unresolvedCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">Tracked in Error Review</p>
            </Card>
            <Card padding="md">
              <p className="text-xs font-medium text-[#64748B]">Weak Areas (&lt; 70%)</p>
              <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#B45309]">
                {(weakTopicsQuery.data ?? []).filter((w) => w.accuracy_pct < 70).length}
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">Topics needing targeted drills</p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Exam Configuration Form */}
            <Card padding="lg" className="space-y-5 lg:col-span-7">
              <CardHeader
                title="Configure Timed Examination"
                description="Answer keys, explanations, and hints stay locked on the server until submission."
              />

              {/* Mode Selector Cards */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    ["practice", "Practice", "Focused drill"],
                    ["full_mock", "Full Mock", "Exam duration"],
                    ["custom", "Custom Exam", "Topic / filter"],
                    ["revision", "Revision", "Missed items"],
                  ] as const
                ).map(([key, label, sub]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleModeChange(key)}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-all",
                      examMode === key
                        ? "border-[#3157C8] bg-[#EDF2FF]/80 ring-1 ring-[#3157C8]/15"
                        : "border-[#E5EAF1] bg-white hover:border-[#CBD5E1]",
                    )}
                  >
                    <p className="text-xs font-semibold text-[#172033]">{label}</p>
                    <p className="text-[10.5px] text-[#64748B]">{sub}</p>
                  </button>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Exam Domain">
                  <Select
                    value={domainId}
                    onChange={(e) => {
                      setDomainId(e.target.value);
                      setTopicId("");
                    }}
                  >
                    <option value="">All Domains</option>
                    {activeCert?.domains.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} — {d.name} ({stats?.domain_counts?.[d.id] ?? 0}Q)
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Topic Selection">
                  <Select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                    <option value="">All Topics</option>
                    {availableTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({stats?.topic_counts?.[t.id] ?? 0}Q)
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Difficulty">
                  <Select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty | "")}
                  >
                    <option value="">Any Difficulty</option>
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {d.charAt(0).toUpperCase() + d.slice(1)} (
                        {stats?.difficulty_distribution?.[d] ?? 0})
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Exam Template">
                  <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                    <option value="">Default Profile</option>
                    {(templatesQuery.data ?? []).map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.default_question_count}Q · {tpl.duration_minutes}m)
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Number of Questions" required helper="Range: 1 to 65">
                  <Input
                    type="number"
                    min={1}
                    max={65}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value) || 1)}
                  />
                </Field>

                <Field label="Duration (minutes)" required helper="Range: 1 to 240">
                  <Input
                    type="number"
                    min={1}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 5)}
                  />
                </Field>
              </div>

              <div className="space-y-2 border-t border-[#EDF1F7] pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#334155]">
                  <input
                    type="checkbox"
                    checked={excludeExposed}
                    onChange={(e) => setExcludeExposed(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] text-[#3157C8]"
                  />
                  Exclude previously exposed questions (fresh exam policy)
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#334155]">
                  <input
                    type="checkbox"
                    checked={autoGenerate}
                    onChange={(e) => setAutoGenerate(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] text-[#3157C8]"
                  />
                  Auto-generate shortfall via local Ollama if bank has fewer fresh questions
                </label>
              </div>

              {validationError && <StatusAlert tone="warning">{validationError}</StatusAlert>}

              <div className="pt-1">
                <Button
                  size="lg"
                  loading={startExamMutation.isPending}
                  onClick={handleStartExam}
                  leftIcon={<Play className="h-4 w-4" />}
                >
                  {startExamMutation.isPending ? "Preparing Exam Session..." : "Start Timed MCQ Exam"}
                </Button>
              </div>
            </Card>

            {/* Right Column: AI Generator + Difficulty Distribution */}
            <div className="space-y-5 lg:col-span-5">
              <Card padding="md" className="space-y-4">
                <CardHeader
                  title="Generate Validated MCQs"
                  description="Uses local Ollama + QC Gate + cosine deduplication"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Batch Size (1–25)">
                    <Input
                      type="number"
                      min={1}
                      max={25}
                      value={genCount}
                      onChange={(e) => setGenCount(Number(e.target.value) || 5)}
                    />
                  </Field>
                  <Field label="Target Difficulty">
                    <Select
                      value={genDifficulty}
                      onChange={(e) => setGenDifficulty(e.target.value as Difficulty)}
                    >
                      {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>
                          {d.charAt(0).toUpperCase() + d.slice(1)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Button
                  variant="secondary"
                  className="w-full"
                  loading={generateMutation.isPending}
                  onClick={() => generateMutation.mutate()}
                  leftIcon={<Sparkles className="h-4 w-4" />}
                >
                  {generateMutation.isPending
                    ? "Generating & Running QC..."
                    : `Generate ${genCount} ${activeCert?.code ?? ""} MCQs`}
                </Button>
              </Card>

              <Card padding="md" className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172033]">
                    <BarChart3 className="h-4 w-4 text-[#3157C8]" />
                    Difficulty Distribution
                  </span>
                  <span className="font-mono text-xs text-[#64748B]">
                    {stats?.total_approved ?? 0} approved
                  </span>
                </div>
                <div className="space-y-2.5">
                  {DIFFICULTIES.map((level) => {
                    const cnt = stats?.difficulty_distribution?.[level] ?? 0;
                    const pct = Math.round((cnt / totalDistCount) * 100);
                    return (
                      <div key={level} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="capitalize text-[#475569]">{level}</span>
                          <span className="font-mono font-medium tabular-nums text-[#172033]">
                            {cnt}
                          </span>
                        </div>
                        <ProgressBar value={cnt > 0 ? pct : 0} tone="accent" size="xs" />
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          </div>

          {/* Previous Exam History Preview */}
          <Card padding="md" className="space-y-4">
            <CardHeader
              title="Recent MCQ Sessions"
              description={`Recent ${activeCert?.code ?? ""} sessions — resume active exams or open full post-exam reviews`}
              action={
                <Link href="/exam-history">
                  <Button variant="ghost" size="xs" leftIcon={<History className="h-3.5 w-3.5" />}>
                    View Full History
                  </Button>
                </Link>
              }
            />

            {historyQuery.isError ? (
              <ErrorBanner
                message="Could not load recent exam history."
                onRetry={() => void historyQuery.refetch()}
              />
            ) : (historyQuery.data ?? []).length === 0 ? (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="No MCQ sessions yet"
                description="Start your first timed exam above to record scores, domain metrics, and error history."
              />
            ) : (
              <div className="divide-y divide-[#EDF1F7]">
                {(historyQuery.data ?? []).map((s) => (
                  <div
                    key={s.session_id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-[#172033]">{s.title}</p>
                        <Badge tone={s.status === "in_progress" ? "warning" : "neutral"}>
                          {s.status.replaceAll("_", " ")}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#64748B]">
                        {s.certification_code} · {s.total_questions} questions ·{" "}
                        {new Date(s.started_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {s.percentage_score !== null && (
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#3157C8]">
                          {s.percentage_score}%
                        </span>
                      )}
                      {s.status === "in_progress" ? (
                        <Button
                          size="xs"
                          variant="primary"
                          onClick={() => void resumeExamSession(s.session_id)}
                        >
                          Resume
                        </Button>
                      ) : (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => void openExamResult(s.session_id)}
                        >
                          Review Results
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

export default function McqLabPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <McqLabInner />
    </Suspense>
  );
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  FilePenLine,
  Flag,
  Plus,
  Send,
  Sparkles,
  Terminal,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { WrittenEvaluationView } from "@/components/written-exam/WrittenEvaluationView";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  LoadingSkeleton,
  Modal,
  Select,
  StatusAlert,
  Textarea,
  useToast,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { api } from "@/services/api";
import type { Difficulty, WrittenEvaluationResponse } from "@/types/api";

const COMMAND_FORMATS = new Set(["command", "command_output", "configuration"]);

const FORMAT_LABELS: Record<string, string> = {
  one_word: "One-Word / Abbreviation",
  short_answer: "Short Technical Answer",
  command: "Exact CLI / Command",
  command_purpose: "Command Purpose",
  command_output: "Command Output",
  definition: "Technical Definition",
  comparison: "Technology Comparison",
  configuration: "Configuration Snippet",
  troubleshooting: "Troubleshooting Scenario",
  scenario_explanation: "Long Technical Scenario",
};

function WrittenExamInner() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [selectedCertId, setSelectedCertId] = useState(searchParams.get("certId") ?? "");
  const [formatFilter, setFormatFilter] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<"" | Difficulty>("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [evaluations, setEvaluations] = useState<Record<string, WrittenEvaluationResponse>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Modals
  const [genModalOpen, setGenModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Generate form state
  const [genCount, setGenCount] = useState(5);
  const [genDifficulty, setGenDifficulty] = useState<Difficulty>("expert");

  // Create form state
  const [newFormat, setNewFormat] = useState("command");
  const [newGrading, setNewGrading] = useState<"deterministic" | "hybrid" | "ai_rubric">(
    "deterministic",
  );
  const [newDiff, setNewDiff] = useState<Difficulty>("expert");
  const [newPrompt, setNewPrompt] = useState("");
  const [newExpected, setNewExpected] = useState("");
  const [newAlts, setNewAlts] = useState("");
  const [newAliases, setNewAliases] = useState("");
  const [newExactSyntax, setNewExactSyntax] = useState(false);
  const [newMarks, setNewMarks] = useState(2);
  const [newExplanation, setNewExplanation] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  // Live session timer
  useEffect(() => {
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const activeCertId = selectedCertId || certsQuery.data?.[0]?.id || "";
  const activeCert = certsQuery.data?.find((c) => c.id === activeCertId);

  const questionsQuery = useQuery({
    queryKey: ["written-questions", activeCertId, formatFilter, difficultyFilter],
    queryFn: () =>
      api.getWrittenQuestions({
        certificationId: activeCertId || undefined,
        answerFormat: formatFilter || undefined,
        difficulty: difficultyFilter || undefined,
      }),
    enabled: Boolean(activeCertId),
  });

  const questions = useMemo(() => questionsQuery.data ?? [], [questionsQuery.data]);
  const safeIndex = questions.length > 0 ? Math.min(activeIndex, questions.length - 1) : 0;
  const activeQuestion = questions[safeIndex] ?? null;

  // Deep link to specific question (?questionId=...)
  useEffect(() => {
    const qParam = searchParams.get("questionId");
    if (!qParam || questions.length === 0) return;
    const foundIdx = questions.findIndex((q) => q.id === qParam);
    if (foundIdx >= 0) setActiveIndex(foundIdx);
  }, [questions, searchParams]);

  const generateMutation = useMutation({
    mutationFn: () =>
      api.generateWrittenQuestions({
        certification_id: activeCertId,
        count: genCount,
        difficulty: genDifficulty,
        answer_formats: formatFilter ? [formatFilter] : undefined,
      }),
    onSuccess: (res) => {
      setGenModalOpen(false);
      pushToast({
        tone: "success",
        title: `Generated ${res.generated_count} written question(s)`,
        description: `Ready in ${activeCert?.code ?? ""} Written Exam Lab`,
      });
      void queryClient.invalidateQueries({ queryKey: ["written-questions"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) =>
      pushToast({ tone: "error", title: "Generation failed", description: err.message }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.createWrittenQuestion({
        certification_id: activeCertId,
        answer_format: newFormat,
        grading_mode: newGrading,
        difficulty: newDiff,
        prompt_text: newPrompt.trim(),
        expected_answer: newExpected.trim(),
        accepted_alternatives: newAlts
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        command_aliases: newAliases
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        exact_syntax_required: newExactSyntax,
        explanation: newExplanation.trim(),
        max_marks: newMarks,
      }),
    onSuccess: () => {
      setCreateModalOpen(false);
      setNewPrompt("");
      setNewExpected("");
      setNewAlts("");
      setNewAliases("");
      setNewExplanation("");
      setCreateError(null);
      pushToast({ tone: "success", title: "Written question created" });
      void queryClient.invalidateQueries({ queryKey: ["written-questions"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => setCreateError(err.message),
  });

  const submitMutation = useMutation({
    mutationFn: ({ questionId, answer }: { questionId: string; answer: string }) =>
      api.submitWrittenAnswer({ written_question_id: questionId, user_answer: answer }),
    onSuccess: (res) => {
      setSubmitError(null);
      setEvaluations((prev) => ({ ...prev, [res.written_question_id]: res }));
      pushToast({
        tone: res.is_correct ? "success" : "warning",
        title: res.is_correct ? "Answer accepted" : "Graded — review feedback",
        description: `${res.marks_awarded}/${res.max_marks} marks (${res.evaluation_method})`,
      });
      void queryClient.invalidateQueries({ queryKey: ["written-submissions"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["unresolved-written"] });
    },
    onError: (err: Error) => setSubmitError(err.message),
  });

  const currentAnswer = activeQuestion ? (drafts[activeQuestion.id] ?? "") : "";
  const currentEval = activeQuestion ? evaluations[activeQuestion.id] : undefined;
  const isCommandPrompt = activeQuestion
    ? COMMAND_FORMATS.has(activeQuestion.answer_format)
    : false;
  const wordCount = currentAnswer.trim() ? currentAnswer.trim().split(/\s+/).length : 0;

  const timerMinutes = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const timerSecs = String(elapsedSeconds % 60).padStart(2, "0");

  const handleSubmitAnswer = (e: FormEvent) => {
    e.preventDefault();
    if (!activeQuestion) return;
    if (!currentAnswer.trim()) {
      setSubmitError("Enter an answer or command before submitting for grading.");
      return;
    }
    setSubmitError(null);
    submitMutation.mutate({ questionId: activeQuestion.id, answer: currentAnswer });
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (newPrompt.trim().length < 5) {
      setCreateError("Prompt must be at least 5 characters.");
      return;
    }
    if (!newExpected.trim()) {
      setCreateError("Provide an expected reference answer.");
      return;
    }
    setCreateError(null);
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <Card padding="md">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(certsQuery.data ?? []).map((cert) => {
              const selected = cert.id === activeCertId;
              return (
                <button
                  key={cert.id}
                  type="button"
                  onClick={() => {
                    setSelectedCertId(cert.id);
                    setActiveIndex(0);
                  }}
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

            <Select
              aria-label="Filter by question format"
              value={formatFilter}
              onChange={(e) => {
                setFormatFilter(e.target.value);
                setActiveIndex(0);
              }}
              className="w-48 py-1.5 text-xs"
            >
              <option value="">All Formats</option>
              {Object.entries(FORMAT_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => {
                setDifficultyFilter(e.target.value as "" | Difficulty);
                setActiveIndex(0);
              }}
              className="w-36 py-1.5 text-xs"
            >
              <option value="">All Levels</option>
              <option value="foundation">Foundation</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
              <option value="brutal">Brutal</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs font-medium tabular-nums text-[#475569]">
              <Clock className="h-3.5 w-3.5 text-[#3157C8]" />
              {timerMinutes}:{timerSecs}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCreateModalOpen(true)}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add Prompt
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setGenModalOpen(true)}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Generate Prompts
            </Button>
          </div>
        </div>
      </Card>

      {questionsQuery.isError && (
        <ErrorBanner
          title="Could not load written questions"
          message={
            questionsQuery.error instanceof Error
              ? questionsQuery.error.message
              : "Backend request failed."
          }
          onRetry={() => void questionsQuery.refetch()}
        />
      )}

      {questionsQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : questions.length === 0 ? (
        <EmptyState
          icon={<FilePenLine className="h-6 w-6" />}
          title="No written questions for this filter yet"
          description="Generate Azure CLI, PowerShell, Linux, Docker, Kubernetes, or troubleshooting prompts with Ollama, or author your own written prompt."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => setGenModalOpen(true)}
                leftIcon={<Sparkles className="h-4 w-4" />}
              >
                Generate via Ollama
              </Button>
              <Button
                variant="outline"
                onClick={() => setCreateModalOpen(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Create Manual Prompt
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
          {/* Question Navigator Sidebar */}
          <aside className="space-y-3">
            <Card padding="sm" className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[#172033]">
                  Prompts ({questions.length})
                </span>
                <span className="font-mono text-[11px] text-[#64748B]">
                  {Object.keys(evaluations).length} graded
                </span>
              </div>

              <div className="max-h-[540px] space-y-1.5 overflow-y-auto pr-0.5">
                {questions.map((q, idx) => {
                  const selected = idx === safeIndex;
                  const ev = evaluations[q.id];
                  const isFlg = Boolean(flaggedIds[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setActiveIndex(idx);
                        setSubmitError(null);
                      }}
                      className={cn(
                        "w-full cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-all",
                        selected
                          ? "border-[#3157C8] bg-[#EDF2FF]/80"
                          : "border-[#EDF1F7] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-[#3157C8]">Q{idx + 1}</span>
                        <div className="flex items-center gap-1.5">
                          {isFlg && <Flag className="h-3 w-3 fill-[#D97706] text-[#D97706]" />}
                          {ev && (
                            <Badge tone={ev.is_correct ? "success" : "error"}>
                              {ev.marks_awarded}/{ev.max_marks}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs font-medium text-[#172033]">
                        {q.prompt_text}
                      </p>
                      <p className="mt-1 text-[10.5px] text-[#64748B]">
                        {FORMAT_LABELS[q.answer_format] ?? q.answer_format} · {q.max_marks}m
                      </p>
                    </button>
                  );
                })}
              </div>
            </Card>
          </aside>

          {/* Active Answer Workspace */}
          {activeQuestion && (
            <div className="space-y-5">
              <Card padding="lg" className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F7] pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold text-[#172033]">
                      Question {safeIndex + 1} of {questions.length}
                    </span>
                    <Badge tone="accent">
                      {FORMAT_LABELS[activeQuestion.answer_format] ?? activeQuestion.answer_format}
                    </Badge>
                    <Badge tone="neutral">{activeQuestion.difficulty}</Badge>
                    <Badge tone="neutral" mono>
                      {activeQuestion.max_marks} marks
                    </Badge>
                    <Badge tone="neutral">{activeQuestion.grading_mode.replace("_", " ")}</Badge>
                  </div>

                  <Button
                    variant={flaggedIds[activeQuestion.id] ? "secondary" : "outline"}
                    size="xs"
                    onClick={() =>
                      setFlaggedIds((prev) => ({
                        ...prev,
                        [activeQuestion.id]: !prev[activeQuestion.id],
                      }))
                    }
                    leftIcon={
                      <Flag
                        className={cn(
                          "h-3.5 w-3.5",
                          flaggedIds[activeQuestion.id] && "fill-current",
                        )}
                      />
                    }
                  >
                    {flaggedIds[activeQuestion.id] ? "Flagged" : "Flag"}
                  </Button>
                </div>

                <p className="text-[16px] font-medium leading-[1.65] whitespace-pre-wrap text-[#172033]">
                  {activeQuestion.prompt_text}
                </p>

                <form onSubmit={handleSubmitAnswer} className="space-y-4">
                  {isCommandPrompt ? (
                    <div className="overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#162033]">
                      <div className="flex items-center justify-between border-b border-white/10 bg-[#11192A] px-4 py-2 text-[11px] text-[#94A3B8]">
                        <span className="inline-flex items-center gap-1.5 font-mono">
                          <Terminal className="h-3.5 w-3.5 text-[#7DD3FC]" />
                          Command / Syntax Editor
                        </span>
                        <span>
                          {activeQuestion.exact_syntax_required
                            ? "Exact syntax enforced"
                            : "Normalized command matching"}
                        </span>
                      </div>
                      <textarea
                        rows={4}
                        value={currentAnswer}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [activeQuestion.id]: e.target.value }))
                        }
                        spellCheck={false}
                        aria-label="Command answer editor"
                        placeholder="Type the exact Linux, Docker, Git, Kubernetes, Azure CLI, or PowerShell command..."
                        className="w-full resize-y bg-transparent p-4 font-mono text-sm leading-relaxed text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                      />
                    </div>
                  ) : (
                    <Field
                      label="Your Technical Answer"
                      helper={`Word count: ${wordCount} words · Expected answer remains hidden until graded`}
                    >
                      <Textarea
                        rows={6}
                        value={currentAnswer}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [activeQuestion.id]: e.target.value }))
                        }
                        placeholder="Write a concise, technically accurate answer covering key mechanisms and trade-offs..."
                      />
                    </Field>
                  )}

                  {submitError && <StatusAlert tone="warning">{submitError}</StatusAlert>}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={safeIndex === 0}
                        onClick={() => {
                          setActiveIndex((i) => Math.max(0, i - 1));
                          setSubmitError(null);
                        }}
                        leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={safeIndex >= questions.length - 1}
                        onClick={() => {
                          setActiveIndex((i) => Math.min(questions.length - 1, i + 1));
                          setSubmitError(null);
                        }}
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        Next
                      </Button>
                    </div>

                    <Button
                      type="submit"
                      size="md"
                      loading={submitMutation.isPending}
                      leftIcon={<Send className="h-4 w-4" />}
                    >
                      {submitMutation.isPending ? "Evaluating..." : "Submit & Grade Answer"}
                    </Button>
                  </div>
                </form>
              </Card>

              {currentEval && <WrittenEvaluationView result={currentEval} />}
            </div>
          )}
        </div>
      )}

      {/* Generate Written Questions Modal */}
      <Modal
        open={genModalOpen}
        onClose={() => setGenModalOpen(false)}
        title="Generate Written Exam Prompts"
        description={`Uses local Ollama to author technical prompts for ${activeCert?.code ?? "Azure"}.`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setGenModalOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={generateMutation.isPending}
              onClick={() => generateMutation.mutate()}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Generate Prompts
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Question Count (1–20)">
            <Input
              type="number"
              min={1}
              max={20}
              value={genCount}
              onChange={(e) => setGenCount(Number(e.target.value) || 5)}
            />
          </Field>
          <Field label="Difficulty">
            <Select
              value={genDifficulty}
              onChange={(e) => setGenDifficulty(e.target.value as Difficulty)}
            >
              <option value="foundation">Foundation</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
              <option value="brutal">Brutal</option>
            </Select>
          </Field>
        </div>
      </Modal>

      {/* Manual Written Prompt Modal */}
      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Written Technical Prompt"
        description={`Save a custom prompt and reference key under ${activeCert?.code ?? "Azure"}.`}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={createMutation.isPending} onClick={(e) => handleCreateSubmit(e)}>
              Save Prompt
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Format">
              <Select value={newFormat} onChange={(e) => setNewFormat(e.target.value)}>
                {Object.entries(FORMAT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Grading Mode">
              <Select
                value={newGrading}
                onChange={(e) =>
                  setNewGrading(e.target.value as "deterministic" | "hybrid" | "ai_rubric")
                }
              >
                <option value="deterministic">Deterministic</option>
                <option value="hybrid">Hybrid (Exact → AI)</option>
                <option value="ai_rubric">AI Rubric</option>
              </Select>
            </Field>
            <Field label="Marks">
              <Input
                type="number"
                min={1}
                max={20}
                value={newMarks}
                onChange={(e) => setNewMarks(Number(e.target.value) || 2)}
              />
            </Field>
          </div>

          <Field label="Difficulty">
            <Select value={newDiff} onChange={(e) => setNewDiff(e.target.value as Difficulty)}>
              <option value="foundation">Foundation</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
              <option value="brutal">Brutal</option>
            </Select>
          </Field>

          <Field label="Question Prompt" required error={createError}>
            <Textarea
              rows={3}
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              placeholder="e.g., What Azure CLI command lists all role assignments for a subscription?"
            />
          </Field>

          <Field label="Expected Reference Answer" required>
            <Input
              value={newExpected}
              onChange={(e) => setNewExpected(e.target.value)}
              placeholder="e.g., az role assignment list"
              className="font-mono text-xs"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Accepted Alternatives (comma-separated)">
              <Input
                value={newAlts}
                onChange={(e) => setNewAlts(e.target.value)}
                placeholder="az role assignment list --all"
              />
            </Field>
            <Field label="Command Aliases (comma-separated)">
              <Input
                value={newAliases}
                onChange={(e) => setNewAliases(e.target.value)}
                placeholder="Get-AzRoleAssignment"
              />
            </Field>
          </div>

          <Field label="Explanation">
            <Textarea
              rows={2}
              value={newExplanation}
              onChange={(e) => setNewExplanation(e.target.value)}
              placeholder="Technical justification revealed after submission"
            />
          </Field>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#334155]">
            <input
              type="checkbox"
              checked={newExactSyntax}
              onChange={(e) => setNewExactSyntax(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#3157C8]"
            />
            Enforce exact case &amp; syntax matching
          </label>
        </form>
      </Modal>
    </div>
  );
}

export default function WrittenExamPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <WrittenExamInner />
    </Suspense>
  );
}

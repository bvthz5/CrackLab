"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Keyboard,
  Send,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Card, ConfirmDialog, ProgressBar, StatusAlert } from "@/components/ui";
import { useExamTimer } from "@/hooks/useExamTimer";
import { cn } from "@/lib/cn";
import { api } from "@/services/api";
import type { ActiveExamSession, ExamReviewResponse } from "@/types/api";

interface Props {
  readonly session: ActiveExamSession;
  readonly onSubmitted: (review: ExamReviewResponse) => void;
}

type NavFilter = "all" | "unanswered" | "flagged";

export function ExamWorkspace({ session, onSubmitted }: Props) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [navFilter, setNavFilter] = useState<NavFilter>("all");
  const [answers, setAnswers] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    for (const q of session.questions) {
      init[q.session_question_id] = [...q.selected_option_keys];
    }
    return init;
  });
  const [flags, setFlags] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const q of session.questions) {
      init[q.session_question_id] = q.is_flagged;
    }
    return init;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const questionStartRef = useRef<number>(Date.now());

  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [currentIdx]);

  const finalizeExam = useCallback(
    async (timedOut: boolean) => {
      setSubmitting(true);
      setError(null);
      try {
        const result = await api.submitExam(session.session_id, timedOut);
        try {
          window.sessionStorage.removeItem("cracklab.activeExamSessionId");
        } catch {
          // ignore
        }
        onSubmitted(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to submit exam.");
        setSubmitting(false);
      }
    },
    [session.session_id, onSubmitted],
  );

  const { formatted, remainingSeconds } = useExamTimer(
    session.remaining_seconds,
    session.status === "in_progress" && !submitting,
    () => void finalizeExam(true),
  );

  const currentQuestion = session.questions[currentIdx];

  const persistChoice = useCallback(
    async (questionId: string, nextKeys: string[], nextFlag: boolean) => {
      setAnswers((prev) => ({ ...prev, [questionId]: nextKeys }));
      setFlags((prev) => ({ ...prev, [questionId]: nextFlag }));
      setSavingId(questionId);
      setError(null);
      const elapsedSec = Math.max(0, Math.round((Date.now() - questionStartRef.current) / 1000));
      try {
        await api.saveExamAnswer(session.session_id, {
          session_question_id: questionId,
          selected_option_keys: nextKeys,
          is_flagged: nextFlag,
          time_spent_seconds: elapsedSec,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not sync progress to server.");
      } finally {
        setSavingId((curr) => (curr === questionId ? null : curr));
      }
    },
    [session.session_id],
  );

  const toggleOption = useCallback(
    (optionKey: string) => {
      if (!currentQuestion) return;
      const qid = currentQuestion.session_question_id;
      const currentSelected = answers[qid] ?? [];
      const currentFlag = Boolean(flags[qid]);
      const isMulti =
        currentQuestion.required_selections > 1 ||
        currentQuestion.question_type === "multiple_choice";

      let next: string[];
      if (isMulti) {
        next = currentSelected.includes(optionKey)
          ? currentSelected.filter((k) => k !== optionKey)
          : [...currentSelected, optionKey];
      } else {
        next = [optionKey];
      }
      void persistChoice(qid, next, currentFlag);
    },
    [answers, currentQuestion, flags, persistChoice],
  );

  // Full keyboard navigation (no mouse required)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showConfirm || !currentQuestion) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (e.key === "ArrowRight" || e.key.toLowerCase() === "n") {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1));
      } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "p") {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        const qid = currentQuestion.session_question_id;
        void persistChoice(qid, answers[qid] ?? [], !flags[qid]);
      } else {
        const keyUpper = e.key.toUpperCase();
        const byLetter = currentQuestion.options.find((o) => o.option_key === keyUpper);
        if (byLetter) {
          e.preventDefault();
          toggleOption(byLetter.option_key);
          return;
        }
        const num = Number(e.key);
        if (num >= 1 && num <= currentQuestion.options.length) {
          const opt = currentQuestion.options[num - 1];
          if (opt) {
            e.preventDefault();
            toggleOption(opt.option_key);
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [answers, currentQuestion, flags, persistChoice, session.questions.length, showConfirm, toggleOption]);

  if (!currentQuestion) return null;

  const selectedKeys = answers[currentQuestion.session_question_id] ?? [];
  const isFlagged = Boolean(flags[currentQuestion.session_question_id]);
  const isMulti =
    currentQuestion.required_selections > 1 || currentQuestion.question_type === "multiple_choice";

  const answeredCount = session.questions.filter(
    (q) => (answers[q.session_question_id]?.length ?? 0) > 0,
  ).length;
  const unansweredCount = session.questions.length - answeredCount;
  const flaggedCount = session.questions.filter((q) => flags[q.session_question_id]).length;
  const progressPct = Math.round((answeredCount / Math.max(1, session.questions.length)) * 100);

  const visibleNavItems = session.questions
    .map((q, idx) => ({ q, idx }))
    .filter(({ q }) => {
      if (navFilter === "unanswered") return (answers[q.session_question_id]?.length ?? 0) === 0;
      if (navFilter === "flagged") return Boolean(flags[q.session_question_id]);
      return true;
    });

  return (
    <div className="space-y-5">
      {/* Sticky Exam Status Header */}
      <Card padding="md" className="sticky top-18 z-20 border-[#D8E1EE] bg-white/98 backdrop-blur-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{session.session_type.replaceAll("_", " ")}</Badge>
              <span className="text-xs font-medium text-[#64748B]">
                Answer keys strictly isolated until submission
              </span>
            </div>
            <h2 className="truncate font-display text-base font-bold text-[#172033]">
              {session.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              aria-live="off"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums",
                remainingSeconds <= 300
                  ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                  : "border-[#C7D6FE] bg-[#EDF2FF] text-[#24429E]",
              )}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>{formatted}</span>
            </div>

            <Button
              variant="success"
              size="md"
              disabled={submitting}
              onClick={() => setShowConfirm(true)}
              leftIcon={<Send className="h-4 w-4" />}
            >
              Submit Exam
            </Button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <ProgressBar
            value={progressPct}
            tone="accent"
            size="xs"
            label="Exam completion progress"
            className="flex-1"
          />
          <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-[#475569]">
            {answeredCount}/{session.questions.length} answered
          </span>
        </div>
      </Card>

      {error && <StatusAlert tone="error">{error}</StatusAlert>}

      {/* Main Split: Focused Question Canvas + Navigator */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Card padding="lg" className="space-y-6">
          {/* Question Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F7] pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-bold text-[#172033]">
                Question {currentIdx + 1} of {session.questions.length}
              </span>
              <Badge tone="neutral">{currentQuestion.question_type.replaceAll("_", " ")}</Badge>
              <Badge tone="accent">{currentQuestion.difficulty}</Badge>
              <Badge tone="neutral" mono>
                {currentQuestion.max_marks} mark{Number(currentQuestion.max_marks) === 1 ? "" : "s"}
              </Badge>
              {isMulti && (
                <Badge tone="warning">
                  Select {currentQuestion.required_selections} options
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              {savingId === currentQuestion.session_question_id && (
                <span className="text-[11px] text-[#64748B]">Saving...</span>
              )}
              <Button
                variant={isFlagged ? "secondary" : "outline"}
                size="xs"
                onClick={() =>
                  void persistChoice(
                    currentQuestion.session_question_id,
                    selectedKeys,
                    !isFlagged,
                  )
                }
                leftIcon={<Flag className={cn("h-3.5 w-3.5", isFlagged && "fill-current")} />}
              >
                {isFlagged ? "Flagged" : "Flag for Review"}
              </Button>
            </div>
          </div>

          {/* Scenario Context */}
          {currentQuestion.scenario_text && (
            <div className="rounded-xl border border-[#E5EAF1] bg-[#F8FAFC] p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#334155]">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Scenario
              </p>
              {currentQuestion.scenario_text}
            </div>
          )}

          {/* Question Stem */}
          <div className="text-[16px] font-medium leading-[1.65] whitespace-pre-wrap text-[#172033]">
            {currentQuestion.question_text}
          </div>

          {/* Answer Options */}
          <fieldset className="space-y-2.5">
            <legend className="sr-only">Answer choices</legend>
            {currentQuestion.options.map((opt) => {
              const checked = selectedKeys.includes(opt.option_key);
              return (
                <button
                  key={opt.option_key}
                  type="button"
                  role={isMulti ? "checkbox" : "radio"}
                  aria-checked={checked}
                  onClick={() => toggleOption(opt.option_key)}
                  className={cn(
                    "group flex w-full cursor-pointer items-start gap-3.5 rounded-xl border p-4 text-left transition-all duration-150",
                    checked
                      ? "border-[#3157C8] bg-[#EDF2FF]/75 ring-1 ring-[#3157C8]/20"
                      : "border-[#E5EAF1] bg-white hover:border-[#B6C8F7] hover:bg-[#F8FAFF]",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold transition-colors",
                      checked
                        ? "border-[#3157C8] bg-[#3157C8] text-white"
                        : "border-[#CBD5E1] bg-[#F8FAFC] text-[#475569] group-hover:border-[#3157C8] group-hover:text-[#3157C8]",
                    )}
                  >
                    {opt.option_key}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed text-[#172033]">
                    {opt.option_text}
                  </span>
                  {checked && (
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[#3157C8]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </fieldset>

          {/* Previous / Next Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1F7] pt-5">
            <Button
              variant="outline"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              leftIcon={<ArrowLeft className="h-4 w-4" />}
            >
              Previous
            </Button>

            <span className="hidden items-center gap-1.5 text-[11px] text-[#64748B] sm:inline-flex">
              <Keyboard className="h-3.5 w-3.5" />
              Keys: ←/→ navigate · A–D select · F flag
            </span>

            {currentIdx < session.questions.length - 1 ? (
              <Button
                variant="primary"
                onClick={() => setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Next Question
              </Button>
            ) : (
              <Button
                variant="success"
                onClick={() => setShowConfirm(true)}
                leftIcon={<Send className="h-4 w-4" />}
              >
                Review &amp; Submit
              </Button>
            )}
          </div>
        </Card>

        {/* Question Navigator Sidebar */}
        <aside className="space-y-4">
          <Card padding="md" className="sticky top-44 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Question Navigator
              </h3>
              <span className="font-mono text-[11px] text-[#64748B]">
                {session.questions.length} total
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3F6FA] p-1 text-[11px]">
              {(
                [
                  ["all", `All (${session.questions.length})`],
                  ["unanswered", `Open (${unansweredCount})`],
                  ["flagged", `Flag (${flaggedCount})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setNavFilter(key)}
                  className={cn(
                    "cursor-pointer rounded-md py-1 font-medium transition-colors",
                    navFilter === key
                      ? "bg-white text-[#172033] shadow-2xs"
                      : "text-[#64748B] hover:text-[#172033]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {visibleNavItems.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748B]">
                No questions match this filter.
              </p>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {visibleNavItems.map(({ q, idx }) => {
                  const isAns = (answers[q.session_question_id]?.length ?? 0) > 0;
                  const isFlg = Boolean(flags[q.session_question_id]);
                  const isCurr = idx === currentIdx;
                  return (
                    <button
                      key={q.session_question_id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      aria-label={`Question ${idx + 1}${isAns ? ", answered" : ", unanswered"}${isFlg ? ", flagged" : ""}`}
                      className={cn(
                        "relative flex h-9 cursor-pointer items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums transition-all",
                        isCurr
                          ? "border-[#3157C8] bg-[#3157C8] text-white shadow-xs"
                          : isAns
                            ? "border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D] hover:border-[#86EFAC]"
                            : "border-[#DCE3EE] bg-white text-[#475569] hover:border-[#3157C8] hover:text-[#3157C8]",
                      )}
                    >
                      {idx + 1}
                      {isFlg && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border border-white bg-[#D97706]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-1.5 border-t border-[#EDF1F7] pt-3 text-xs text-[#475569]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#ECFDF5] ring-1 ring-[#86EFAC]" />
                  Answered
                </span>
                <span className="font-mono font-semibold tabular-nums">{answeredCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-white ring-1 ring-[#CBD5E1]" />
                  Unanswered
                </span>
                <span className="font-mono font-semibold tabular-nums">{unansweredCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                  Flagged
                </span>
                <span className="font-mono font-semibold tabular-nums">{flaggedCount}</span>
              </div>
            </div>
          </Card>
        </aside>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={() => void finalizeExam(false)}
        title="Submit Examination for Scoring"
        variant="success"
        confirmLabel={submitting ? "Scoring..." : "Confirm & Score"}
        cancelLabel="Return to Exam"
        loading={submitting}
        description={
          <div className="space-y-2">
            <p>
              You have answered <strong>{answeredCount}</strong> of{" "}
              <strong>{session.questions.length}</strong> questions ({unansweredCount} unanswered,{" "}
              {flaggedCount} flagged).
            </p>
            <p className="text-xs text-[#64748B]">
              Once submitted, answers lock, CrackLab calculates your practice score, and full
              technical explanations &amp; source references will unlock.
            </p>
          </div>
        }
      />
    </div>
  );
}

"use client";

import { RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button, Card, CardHeader, Field, Input, Select, StatusAlert } from "@/components/ui";
import { cn } from "@/lib/cn";
import { api } from "@/services/api";
import type { ActiveExamSession, CertificationRead } from "@/types/api";

interface Props {
  readonly certification: CertificationRead | undefined;
  readonly onStartExam: (session: ActiveExamSession) => void;
}

export function RevisionSetup({ certification, onStartExam }: Props) {
  const [mode, setMode] = useState<"mode_a_original_errors" | "mode_b_fresh_on_mistakes">(
    "mode_a_original_errors",
  );
  const [onlyUnresolved, setOnlyUnresolved] = useState(true);
  const [minWrong, setMinWrong] = useState(1);
  const [domainId, setDomainId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [count, setCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDomain = certification?.domains.find((d) => d.id === domainId);
  const topics = selectedDomain
    ? selectedDomain.topics
    : (certification?.domains.flatMap((d) => d.topics) ?? []);

  const launch = async () => {
    if (!certification) return;
    if (count < 1 || count > 50) {
      setError("Question count must be between 1 and 50.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const session = await api.startRevisionExam({
        certification_id: certification.id,
        revision_mode: mode,
        only_unresolved: onlyUnresolved,
        domain_id: domainId || undefined,
        topic_id: topicId || undefined,
        min_times_wrong: minWrong,
        question_count: count,
        duration_minutes: Math.max(10, count * 2),
      });
      onStartExam(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate revision exam.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card padding="lg" className="space-y-5">
      <CardHeader
        title="Personalized Revision Exam Builder"
        description="Retry exact missed questions (Mode A) or let local Ollama synthesize fresh scenarios targeting your weak concepts (Mode B)."
      />

      <div className="grid gap-3 md:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode("mode_a_original_errors")}
          className={cn(
            "cursor-pointer rounded-xl border p-4 text-left transition-all",
            mode === "mode_a_original_errors"
              ? "border-[#3157C8] bg-[#EDF2FF]/75 ring-1 ring-[#3157C8]/15"
              : "border-[#E5EAF1] bg-white hover:border-[#CBD5E1]",
          )}
        >
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172033]">
            <RotateCcw className="h-4 w-4 text-[#3157C8]" />
            Mode A — Original Error Questions
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
            Re-tests your exact previously incorrect questions to verify recall and mark errors
            resolved while preserving history.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setMode("mode_b_fresh_on_mistakes")}
          className={cn(
            "cursor-pointer rounded-xl border p-4 text-left transition-all",
            mode === "mode_b_fresh_on_mistakes"
              ? "border-[#3157C8] bg-[#EDF2FF]/75 ring-1 ring-[#3157C8]/15"
              : "border-[#E5EAF1] bg-white hover:border-[#CBD5E1]",
          )}
        >
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172033]">
            <Sparkles className="h-4 w-4 text-[#3157C8]" />
            Mode B — Fresh AI Scenarios on Mistakes
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
            Uses local Ollama to generate brand-new scenario questions testing the exact concepts
            you missed without memorization bias.
          </p>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Exam Domain">
          <Select
            value={domainId}
            onChange={(e) => {
              setDomainId(e.target.value);
              setTopicId("");
            }}
          >
            <option value="">All Domains</option>
            {certification?.domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Topic">
          <Select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
            <option value="">All Topics</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Min Times Missed">
          <Input
            type="number"
            min={1}
            max={10}
            value={minWrong}
            onChange={(e) => setMinWrong(Number(e.target.value) || 1)}
          />
        </Field>

        <Field label="Question Count">
          <Input
            type="number"
            min={1}
            max={50}
            value={count}
            onChange={(e) => setCount(Number(e.target.value) || 5)}
          />
        </Field>
      </div>

      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#334155]">
        <input
          type="checkbox"
          checked={onlyUnresolved}
          onChange={(e) => setOnlyUnresolved(e.target.checked)}
          className="h-4 w-4 rounded border-[#CBD5E1] text-[#3157C8]"
        />
        Only include currently unresolved mistakes
      </label>

      {error && <StatusAlert tone="warning">{error}</StatusAlert>}

      <div>
        <Button
          size="md"
          disabled={!certification}
          loading={loading}
          onClick={() => void launch()}
          leftIcon={
            mode === "mode_b_fresh_on_mistakes" ? (
              <Sparkles className="h-4 w-4" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )
          }
        >
          {loading
            ? mode === "mode_b_fresh_on_mistakes"
              ? "Generating Fresh Scenarios via Ollama..."
              : "Building Revision Exam..."
            : "Start Personalized Revision Exam"}
        </Button>
      </div>
    </Card>
  );
}

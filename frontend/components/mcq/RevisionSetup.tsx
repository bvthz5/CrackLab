"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { api } from "@/services/api";
import type { ActiveExamSession, CertificationRead } from "@/types/api";

interface Props {
  certification: CertificationRead | undefined;
  onStartExam: (session: ActiveExamSession) => void;
}

export function RevisionSetup({ certification, onStartExam }: Props) {
  const [mode, setMode] = useState<"mode_a_original_errors" | "mode_b_fresh_on_mistakes">(
    "mode_a_original_errors",
  );
  const [onlyUnresolved, setOnlyUnresolved] = useState(true);
  const [minWrong, setMinWrong] = useState(1);
  const [domainId, setDomainId] = useState("");
  const [count, setCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const launch = async () => {
    if (!certification) return;
    setLoading(true);
    setError(null);
    try {
      const session = await api.startRevisionExam({
        certification_id: certification.id,
        revision_mode: mode,
        only_unresolved: onlyUnresolved,
        domain_id: domainId || undefined,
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
    <section className="space-y-5 rounded-xl border border-slate-200 p-6 dark:border-slate-800">
      <div>
        <h2 className="text-lg font-semibold">Personalized Revision Exam Generator</h2>
        <p className="text-xs text-slate-500">
          Choose Mode A to drill your exact missed questions, or Mode B to let local Ollama
          generate genuinely new scenarios targeting your weak concepts.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode("mode_a_original_errors")}
          className={`rounded-lg border p-4 text-left ${
            mode === "mode_a_original_errors"
              ? "border-sky-600 bg-sky-50 dark:bg-sky-950/40"
              : "border-slate-200 dark:border-slate-800"
          }`}
        >
          <p className="text-sm font-semibold">Mode A — Original Error Questions</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Re-tests your exact previously incorrect questions to verify mastery.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setMode("mode_b_fresh_on_mistakes")}
          className={`rounded-lg border p-4 text-left ${
            mode === "mode_b_fresh_on_mistakes"
              ? "border-sky-600 bg-sky-50 dark:bg-sky-950/40"
              : "border-slate-200 dark:border-slate-800"
          }`}
        >
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-sky-600" />
            Mode B — Fresh AI Questions on Mistakes
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Generates brand-new scenarios and distractors testing the same missed concepts via
            Ollama.
          </p>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1 text-xs">
          <span className="text-slate-500">Domain Filter</span>
          <select
            value={domainId}
            onChange={(e) => setDomainId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-transparent px-2.5 py-2 text-sm dark:border-slate-700"
          >
            <option value="">All Domains</option>
            {certification?.domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-slate-500">Min Times Missed</span>
          <input
            type="number"
            min={1}
            max={10}
            value={minWrong}
            onChange={(e) => setMinWrong(Number(e.target.value) || 1)}
            className="w-full rounded-md border border-slate-300 bg-transparent px-2.5 py-2 text-sm dark:border-slate-700"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-slate-500">Question Count</span>
          <input
            type="number"
            min={1}
            max={30}
            value={count}
            onChange={(e) => setCount(Number(e.target.value) || 5)}
            className="w-full rounded-md border border-slate-300 bg-transparent px-2.5 py-2 text-sm dark:border-slate-700"
          />
        </label>
      </div>

      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={onlyUnresolved}
          onChange={(e) => setOnlyUnresolved(e.target.checked)}
        />
        Only include unresolved mistakes
      </label>

      {error && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {error}
        </div>
      )}

      <div>
        <button
          type="button"
          disabled={!certification || loading}
          onClick={() => void launch()}
          className="rounded-md bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {loading
            ? mode === "mode_b_fresh_on_mistakes"
              ? "Generating Fresh Questions via Ollama..."
              : "Building Revision Exam..."
            : "Start Personalized Revision Exam"}
        </button>
      </div>
    </section>
  );
}

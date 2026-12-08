"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FlaskConical,
  Loader2,
  Play,
  Send,
  Sparkles,
} from "lucide-react";
import { useRef, useState } from "react";
import { AIStatusCard } from "@/components/shared/AIStatusCard";
import { api } from "@/services/api";
import type {
  AIGenerateResponse,
  AITaskType,
  AITestResponse,
  Difficulty,
} from "@/types/api";

const DEFAULT_TASK_OPTION = {
  value: "text" as const,
  label: "Text Generation",
  samplePrompt:
    "In 3 bullet points, compare Azure Availability Sets and Availability Zones for AZ-104.",
  helper: "Plain text generation with optional live token streaming.",
};

const TASK_OPTIONS: readonly {
  readonly value: AITaskType;
  readonly label: string;
  readonly samplePrompt: string;
  readonly helper: string;
}[] = [
  DEFAULT_TASK_OPTION,
  {
    value: "json",
    label: "Structured JSON",
    samplePrompt:
      "Return a JSON object with keys 'service', 'purpose', and 'az104_exam_tip' describing Azure Private Link.",
    helper: "Validates raw JSON output with controlled syntax repair if needed.",
  },
  {
    value: "explain_concept",
    label: "Explain Technical Concept",
    samplePrompt: "Azure RBAC Deny Assignments vs Azure Policy Deny Effect",
    helper: "Structured concept breakdown validated via TechnicalConceptExplanation schema.",
  },
  {
    value: "summarize_resource",
    label: "Summarize Learning Resource",
    samplePrompt:
      "Azure Key Vault stores secrets, keys, and certificates. Access can be controlled using Azure RBAC (recommended) or legacy Vault Access Policies. Soft-delete is enabled by default for 7 to 90 days, and purge protection prevents permanent deletion during the retention period. Use `az keyvault secret set --vault-name <vault> --name <secret> --value <val>` to store secrets.",
    helper: "Extracts summary, concepts, Azure services, commands, and exam takeaways.",
  },
  {
    value: "generate_mcq",
    label: "Sample MCQ Generation (JSON)",
    samplePrompt: "Azure Virtual Network Peering and Gateway Transit",
    helper: "Generates 1 validated sample MCQ (not persisted to database in Phase 2).",
  },
  {
    value: "generate_written",
    label: "Sample Written Question (JSON)",
    samplePrompt: "Azure CLI commands for managing NSG rules and effective routes",
    helper: "Generates 1 validated sample written technical question (not persisted).",
  },
  {
    value: "evaluate_answer",
    label: "Evaluate Short Technical Answer",
    samplePrompt: "Why does a ReadOnly lock on a resource group block retrieving Storage Account keys?",
    helper: "Grades a short technical answer against an expected reference answer.",
  },
];

export default function AITestPage() {
  const [task, setTask] = useState<AITaskType>("text");
  const [prompt, setPrompt] = useState<string>(DEFAULT_TASK_OPTION.samplePrompt);
  const [certification, setCertification] = useState<string>("AZ-104");
  const [difficulty, setDifficulty] = useState<Difficulty>("advanced");
  const [expectedAnswer, setExpectedAnswer] = useState<string>(
    "listKeys is a POST control-plane action, and ReadOnly locks block all POST/PUT/DELETE operations.",
  );
  const [userAnswer, setUserAnswer] = useState<string>(
    "Because listing storage account keys uses a POST request, which ReadOnly locks block.",
  );
  const [useStreaming, setUseStreaming] = useState<boolean>(true);
  const [selectedModel, setSelectedModel] = useState<string>("");

  const [streamedText, setStreamedText] = useState<string>("");
  const [streamMeta, setStreamMeta] = useState<{
    readonly model: string;
    readonly elapsedMs: number;
    readonly evalCount: number | null;
  } | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);

  const [lastGenerateResult, setLastGenerateResult] = useState<AIGenerateResponse | null>(null);
  const [lastSmokeResult, setLastSmokeResult] = useState<AITestResponse | null>(null);

  const modelsQuery = useQuery({
    queryKey: ["ai", "models"],
    queryFn: api.getAIModels,
    refetchInterval: 60_000,
    retry: 1,
  });

  const smokeMutation = useMutation({
    mutationFn: () =>
      api.testAI({
        mode: "structured",
        model: selectedModel || undefined,
      }),
    onSuccess: (res) => {
      setLastSmokeResult(res);
    },
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      api.generateAI({
        task,
        prompt,
        certification,
        difficulty,
        count: 1,
        expected_answer: task === "evaluate_answer" ? expectedAnswer : undefined,
        user_answer: task === "evaluate_answer" ? userAnswer : undefined,
        model: selectedModel || undefined,
        stream: false,
      }),
    onSuccess: (res) => {
      setLastGenerateResult(res);
    },
  });

  const activeTaskMeta =
    TASK_OPTIONS.find((opt) => opt.value === task) ?? DEFAULT_TASK_OPTION;

  const handleTaskChange = (nextTask: AITaskType) => {
    setTask(nextTask);
    const meta = TASK_OPTIONS.find((opt) => opt.value === nextTask);
    if (meta) {
      setPrompt(meta.samplePrompt);
    }
    setStreamError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setStreamError(null);
    setStreamMeta(null);

    if (task === "text" && useStreaming) {
      setLastGenerateResult(null);
      setStreamedText("");
      setIsStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await api.streamAIText(
          {
            task: "text",
            prompt,
            model: selectedModel || undefined,
            stream: true,
          },
          (event) => {
            if (event.type === "token") {
              setStreamedText((prev) => prev + event.content);
            } else if (event.type === "done") {
              setStreamMeta({
                model: event.model,
                elapsedMs: event.elapsed_ms,
                evalCount: event.eval_count,
              });
            } else if (event.type === "error") {
              setStreamError(`${event.code}: ${event.message}`);
            }
          },
          controller.signal,
        );
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setStreamError(err instanceof Error ? err.message : "Streaming generation failed.");
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
      return;
    }

    setStreamedText("");
    generateMutation.mutate();
  };

  const isBusy = isStreaming || generateMutation.isPending;

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
            <FlaskConical className="h-3.5 w-3.5" />
            Phase 2 · Local AI Integration
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Local AI Testing Console</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Verify your local Ollama connection, inspect installed models, and test real text and
            validated JSON inference on <code className="font-mono">qwen3:4b</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => smokeMutation.mutate()}
          disabled={smokeMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg border border-sky-600 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-800 hover:bg-sky-100 disabled:opacity-50 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-200 dark:hover:bg-sky-900/60"
        >
          {smokeMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          Run Quick Connection Test
        </button>
      </header>

      <AIStatusCard showTestLink={false} />

      {smokeMutation.isError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Connection Smoke Test Failed</p>
            <p className="mt-0.5">
              {smokeMutation.error instanceof Error
                ? smokeMutation.error.message
                : "Could not complete local inference test."}
            </p>
          </div>
        </div>
      )}

      {lastSmokeResult && (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Structured Smoke Test Passed ({lastSmokeResult.model})
            </span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400">
              {(lastSmokeResult.elapsed_ms / 1000).toFixed(1)}s · ctx {lastSmokeResult.num_ctx}
              {lastSmokeResult.eval_count ? ` · ${lastSmokeResult.eval_count} tokens` : ""}
            </span>
          </div>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-100">
            {JSON.stringify(lastSmokeResult.validated_output, null, 2)}
          </pre>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Prompt Submission Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              Submit Prompt to Local Model
            </h2>
            <span className="text-[11px] text-slate-500">CPU inference · 1 request at a time</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium text-slate-700 dark:text-slate-300">AI Task Mode</span>
              <select
                value={task}
                onChange={(e) => handleTaskChange(e.target.value as AITaskType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {TASK_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Certification</span>
              <select
                value={certification}
                onChange={(e) => setCertification(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="AZ-900">AZ-900</option>
                <option value="AZ-104">AZ-104</option>
                <option value="AZ-400">AZ-400</option>
              </select>
            </label>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">{activeTaskMeta.helper}</p>

          {(task === "generate_mcq" || task === "generate_written") && (
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Difficulty</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="foundation">Foundation</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
                <option value="brutal">Brutal</option>
              </select>
            </label>
          )}

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {task === "evaluate_answer"
                ? "Technical Question"
                : task === "summarize_resource"
                  ? "Study Material Text"
                  : "Prompt / Topic"}
            </span>
            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Enter an Azure certification prompt..."
              className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </label>

          {task === "evaluate_answer" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Expected Reference Answer
                </span>
                <textarea
                  rows={3}
                  value={expectedAnswer}
                  onChange={(e) => setExpectedAnswer(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Student Answer to Grade
                </span>
                <textarea
                  rows={3}
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {task === "text" ? (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={useStreaming}
                  onChange={(e) => setUseStreaming(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                Stream response live (SSE)
              </label>
            ) : (
              <span className="text-xs text-slate-500">
                Strict Pydantic validation enabled (no malformed payloads)
              </span>
            )}

            <div className="flex items-center gap-2">
              {isStreaming && (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Stop
                </button>
              )}
              <button
                type="submit"
                disabled={isBusy || !prompt.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Running on Local CPU...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Generate Response
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Installed Models Sidebar */}
        <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-base font-semibold">Installed Local Models</h2>
          </div>

          {modelsQuery.isLoading && (
            <p className="text-xs text-slate-500">Querying local Ollama /api/models...</p>
          )}

          {modelsQuery.isError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              Could not load local model inventory.
            </p>
          )}

          {modelsQuery.data && (
            <div className="space-y-3 text-xs">
              {modelsQuery.data.installed_models.length === 0 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  No local models detected. Manually pull one with{" "}
                  <code className="font-mono font-semibold">{modelsQuery.data.pull_command}</code>.
                </div>
              ) : (
                <ul className="space-y-2">
                  {modelsQuery.data.installed_models.map((m) => (
                    <li
                      key={m.name}
                      className={`rounded-lg border p-3 ${
                        m.is_configured
                          ? "border-sky-300 bg-sky-50/70 dark:border-sky-800 dark:bg-sky-950/30"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {m.name}
                        </span>
                        {m.is_loaded && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            Loaded
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {m.size_gb} GB · {m.parameter_size ?? "local"} ·{" "}
                        {m.quantization_level ?? "GGUF"}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedModel(m.name === selectedModel ? "" : m.name)}
                        className="mt-2 text-[11px] font-medium text-sky-700 hover:underline dark:text-sky-400"
                      >
                        {selectedModel === m.name
                          ? "Selected for test requests (click to reset)"
                          : m.is_configured
                            ? "Default configured model"
                            : "Use for test requests"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800">
                <p>
                  Recommended for this machine:{" "}
                  <code className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {modelsQuery.data.recommended_model}
                  </code>
                </p>
                <p className="mt-1">
                  Alternatives: {modelsQuery.data.alternative_models.join(", ")}
                </p>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Error Output */}
      {(generateMutation.isError || streamError) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Model Generation Error</p>
            <p className="mt-0.5">
              {streamError ??
                (generateMutation.error instanceof Error
                  ? generateMutation.error.message
                  : "Generation failed.")}
            </p>
          </div>
        </div>
      )}

      {/* Live Response Output */}
      {(streamedText || lastGenerateResult) && (
        <section
          aria-label="Model Response"
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="text-base font-semibold">Model Response</h2>
            {streamMeta && (
              <span className="font-mono text-xs text-slate-500">
                {streamMeta.model} · {(streamMeta.elapsedMs / 1000).toFixed(1)}s
                {streamMeta.evalCount ? ` · ${streamMeta.evalCount} tokens` : ""} · streamed
              </span>
            )}
            {lastGenerateResult && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
                <span>
                  {lastGenerateResult.model} · {(lastGenerateResult.elapsed_ms / 1000).toFixed(1)}s
                </span>
                {lastGenerateResult.eval_count && (
                  <span>· {lastGenerateResult.eval_count} tokens</span>
                )}
                <span>· attempts: {lastGenerateResult.attempts}</span>
                {lastGenerateResult.repair_applied && (
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    JSON repaired ({lastGenerateResult.repair_steps.join(", ")})
                  </span>
                )}
              </div>
            )}
          </div>

          {streamedText && (
            <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              {streamedText}
            </div>
          )}

          {lastGenerateResult?.output_text && (
            <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              {lastGenerateResult.output_text}
            </div>
          )}

          {lastGenerateResult?.structured_output && (
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
              {JSON.stringify(lastGenerateResult.structured_output, null, 2)}
            </pre>
          )}
        </section>
      )}
    </main>
  );
}

"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Cpu,
  FlaskConical,
  Play,
  Send,
  Sparkles,
} from "lucide-react";
import { useRef, useState } from "react";
import { AIStatusCard } from "@/components/shared/AIStatusCard";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Select,
  StatusAlert,
  Textarea,
} from "@/components/ui";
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
    "In 3 concise bullet points, compare Azure Availability Sets and Availability Zones for AZ-104.",
  helper: "Plain text generation with optional live SSE token streaming.",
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
    helper: "Validates raw JSON output with controlled syntax repair when needed.",
  },
  {
    value: "explain_concept",
    label: "Explain Technical Concept",
    samplePrompt: "Azure RBAC Deny Assignments vs Azure Policy Deny Effect",
    helper: "Structured concept explanation validated via Pydantic schema.",
  },
  {
    value: "summarize_resource",
    label: "Summarize Learning Resource",
    samplePrompt:
      "Azure Key Vault stores secrets, keys, and certificates. Access can be controlled using Azure RBAC (recommended) or legacy Vault Access Policies. Soft-delete is enabled by default for 7 to 90 days, and purge protection prevents permanent deletion during the retention period.",
    helper: "Extracts summary, concepts, Azure services, commands, and exam takeaways.",
  },
  {
    value: "generate_mcq",
    label: "Sample MCQ Generation (JSON)",
    samplePrompt: "Azure Virtual Network Peering and Gateway Transit",
    helper: "Generates 1 validated sample MCQ preview (not persisted to database).",
  },
  {
    value: "generate_written",
    label: "Sample Written Prompt (JSON)",
    samplePrompt: "Azure CLI commands for managing NSG rules and effective routes",
    helper: "Generates 1 validated sample written question preview.",
  },
  {
    value: "evaluate_answer",
    label: "Evaluate Short Technical Answer",
    samplePrompt:
      "Why does a ReadOnly lock on a resource group block retrieving Storage Account keys?",
    helper: "Grades a short technical answer against an expected reference answer.",
  },
];

export default function LocalAIStatusPage() {
  const [task, setTask] = useState<AITaskType>("text");
  const [prompt, setPrompt] = useState<string>(DEFAULT_TASK_OPTION.samplePrompt);
  const [certification, setCertification] = useState("AZ-104");
  const [difficulty, setDifficulty] = useState<Difficulty>("brutal");
  const [resourceTitle, setResourceTitle] = useState("Azure Key Vault Study Excerpt");
  const [expectedAnswer, setExpectedAnswer] = useState(
    "Listing Storage Account keys is a POST operation in Azure Resource Manager, and a ReadOnly lock blocks all POST, PUT, PATCH, and DELETE operations.",
  );
  const [userAnswer, setUserAnswer] = useState(
    "A ReadOnly lock blocks POST actions on the control plane, and listing storage keys uses a POST request.",
  );
  const [selectedModel, setSelectedModel] = useState("");
  const [useStreaming, setUseStreaming] = useState(true);

  const [streamingText, setStreamingText] = useState("");
  const [streamMeta, setStreamMeta] = useState<{
    readonly model: string;
    readonly elapsed_ms: number;
    readonly eval_count: number | null;
  } | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const modelsQuery = useQuery({
    queryKey: ["ai", "models"],
    queryFn: api.getAIModels,
    refetchInterval: 45_000,
  });

  const testMutation = useMutation<AITestResponse, Error, "structured" | "text">({
    mutationFn: (mode) =>
      api.testAI({
        mode,
        model: selectedModel || undefined,
      }),
  });

  const generateMutation = useMutation<AIGenerateResponse, Error>({
    mutationFn: () =>
      api.generateAI({
        task,
        prompt: prompt.trim(),
        certification,
        difficulty,
        count: 1,
        title: resourceTitle.trim() || undefined,
        expected_answer: task === "evaluate_answer" ? expectedAnswer.trim() : undefined,
        user_answer: task === "evaluate_answer" ? userAnswer.trim() : undefined,
        max_score: 5,
        model: selectedModel || undefined,
        stream: false,
      }),
  });

  const currentTaskOption =
    TASK_OPTIONS.find((item) => item.value === task) ?? DEFAULT_TASK_OPTION;

  const handleTaskChange = (nextTask: AITaskType) => {
    setTask(nextTask);
    const option = TASK_OPTIONS.find((item) => item.value === nextTask);
    if (option) setPrompt(option.samplePrompt);
    setStreamError(null);
    generateMutation.reset();
  };

  const handleRunPrompt = async () => {
    if (!prompt.trim()) return;
    setStreamError(null);
    setStreamMeta(null);

    if (task === "text" && useStreaming) {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStreamingText("");
      setIsStreaming(true);
      generateMutation.reset();

      try {
        await api.streamAIText(
          {
            task: "text",
            prompt: prompt.trim(),
            model: selectedModel || undefined,
            stream: true,
          },
          (event) => {
            if (event.type === "token") {
              setStreamingText((prev) => prev + event.content);
            } else if (event.type === "done") {
              setStreamMeta({
                model: event.model,
                elapsed_ms: event.elapsed_ms,
                eval_count: event.eval_count,
              });
            } else if (event.type === "error") {
              setStreamError(`${event.code}: ${event.message}`);
            }
          },
          controller.signal,
        );
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setStreamError(err instanceof Error ? err.message : "Streaming failed.");
        }
      } finally {
        setIsStreaming(false);
      }
      return;
    }

    setStreamingText("");
    generateMutation.mutate();
  };

  const installedModels = modelsQuery.data?.installed_models ?? [];
  const runningModels = modelsQuery.data?.running_models ?? [];

  return (
    <div className="space-y-6">
      <AIStatusCard showTestLink={false} />

      {/* Installed Models & Smoke Test */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card padding="lg" className="space-y-4">
          <CardHeader
            title="Installed Local Models"
            description="Detected directly via local Ollama (/api/tags & /api/ps)"
            action={
              modelsQuery.data && (
                <Badge tone="accent" mono>
                  Rec: {modelsQuery.data.recommended_model}
                </Badge>
              )
            }
          />

          {installedModels.length === 0 ? (
            <StatusAlert tone="warning" title="No local models available">
              <p>
                {modelsQuery.data?.error ??
                  "Ensure Ollama is running locally and pull a model manually."}
              </p>
              {modelsQuery.data?.pull_command && (
                <p className="mt-1 font-mono text-[11px]">{modelsQuery.data.pull_command}</p>
              )}
            </StatusAlert>
          ) : (
            <ul className="divide-y divide-[#EDF1F7]">
              {installedModels.map((model) => (
                <li
                  key={model.name}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-semibold text-[#172033]">{model.name}</span>
                      {model.is_configured && <Badge tone="accent">Active</Badge>}
                      {model.is_loaded && <Badge tone="success">Loaded in RAM</Badge>}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {model.family ?? "local"} · {model.parameter_size ?? "—"} ·{" "}
                      {model.quantization_level ?? "—"}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-medium text-[#475569]">
                    {model.size_gb} GB
                  </span>
                </li>
              ))}
            </ul>
          )}

          {runningModels.length > 0 && (
            <div className="rounded-lg border border-[#E5EAF1] bg-[#F8FAFC] p-3 text-xs">
              <p className="font-semibold text-[#172033]">Currently Loaded in Memory</p>
              {runningModels.map((rm) => (
                <p key={rm.name} className="mt-1 font-mono text-[11px] text-[#475569]">
                  {rm.name} · {rm.size_gb} GB · {rm.processor}
                  {rm.context_length ? ` · ctx ${rm.context_length}` : ""}
                </p>
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="space-y-4">
          <CardHeader
            title="Live Connection Smoke Test"
            description="Verifies real local inference latency and structured JSON output"
          />

          <div className="flex flex-wrap gap-2.5">
            <Button
              size="sm"
              loading={testMutation.isPending}
              onClick={() => testMutation.mutate("structured")}
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              Run JSON Smoke Test
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={testMutation.isPending}
              onClick={() => testMutation.mutate("text")}
              leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
            >
              Run Text Smoke Test
            </Button>
          </div>

          {testMutation.isError && (
            <StatusAlert tone="error" title="Smoke test failed">
              {testMutation.error.message}
            </StatusAlert>
          )}

          {testMutation.data && (
            <div className="space-y-2.5 rounded-xl border border-[#BBF7D0] bg-[#ECFDF5]/60 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D]">
                  <CheckCircle2 className="h-4 w-4" />
                  Inference Verified ({testMutation.data.model})
                </span>
                <span className="font-mono text-[11px] text-[#166534] tabular-nums">
                  {testMutation.data.elapsed_ms} ms
                  {testMutation.data.eval_count ? ` · ${testMutation.data.eval_count} tok` : ""}
                </span>
              </div>
              <pre className="max-h-44 overflow-auto rounded-lg bg-white p-3 font-mono text-[11px] text-[#172033] ring-1 ring-[#DCE4F0]">
                {testMutation.data.validated_output
                  ? JSON.stringify(testMutation.data.validated_output, null, 2)
                  : testMutation.data.text_output}
              </pre>
            </div>
          )}
        </Card>
      </div>

      {/* Interactive Prompt Workbench */}
      <Card padding="lg" className="space-y-5">
        <CardHeader
          title="Interactive Prompt Workbench"
          description={currentTaskOption.helper}
          action={
            <Badge tone="neutral">
              <Cpu className="h-3 w-3" />
              No Fake Fallbacks
            </Badge>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Task Type">
            <Select
              value={task}
              onChange={(e) => handleTaskChange(e.target.value as AITaskType)}
            >
              {TASK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Model Override">
            <Select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)}>
              <option value="">
                Configured ({modelsQuery.data?.configured_model ?? "qwen3:4b"})
              </option>
              {installedModels.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name} ({m.size_gb} GB)
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Certification">
            <Select value={certification} onChange={(e) => setCertification(e.target.value)}>
              <option value="AZ-900">AZ-900</option>
              <option value="AZ-104">AZ-104</option>
              <option value="AZ-400">AZ-400</option>
            </Select>
          </Field>

          <Field label="Difficulty">
            <Select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            >
              <option value="foundation">Foundation</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
              <option value="brutal">Brutal</option>
            </Select>
          </Field>
        </div>

        {task === "summarize_resource" && (
          <Field label="Resource Title">
            <Input
              value={resourceTitle}
              onChange={(e) => setResourceTitle(e.target.value)}
            />
          </Field>
        )}

        <Field label={task === "evaluate_answer" ? "Question Prompt" : "Prompt"}>
          <Textarea
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </Field>

        {task === "evaluate_answer" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Expected Reference Answer">
              <Textarea
                rows={3}
                value={expectedAnswer}
                onChange={(e) => setExpectedAnswer(e.target.value)}
              />
            </Field>
            <Field label="Candidate Answer">
              <Textarea
                rows={3}
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
              />
            </Field>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {task === "text" ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={useStreaming}
                onChange={(e) => setUseStreaming(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#3157C8]"
              />
              Stream tokens live (SSE)
            </label>
          ) : (
            <span className="text-xs text-[#64748B]">Validated via Pydantic schema + JSON repair</span>
          )}

          <div className="flex items-center gap-2">
            {isStreaming && (
              <Button variant="outline" size="sm" onClick={() => abortRef.current?.abort()}>
                Stop Stream
              </Button>
            )}
            <Button
              size="md"
              disabled={!prompt.trim() || isStreaming}
              loading={generateMutation.isPending || isStreaming}
              onClick={() => void handleRunPrompt()}
              leftIcon={
                task === "text" ? <Send className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />
              }
            >
              {isStreaming
                ? "Streaming..."
                : generateMutation.isPending
                  ? "Generating..."
                  : "Run Local Inference"}
            </Button>
          </div>
        </div>

        {(streamError || generateMutation.isError) && (
          <StatusAlert tone="error" title="Inference Error">
            {streamError ?? generateMutation.error?.message}
          </StatusAlert>
        )}

        {(streamingText || generateMutation.data) && (
          <div className="space-y-2.5 rounded-xl border border-[#DCE4F2] bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
              <span className="font-semibold text-[#172033]">Model Output</span>
              <span className="font-mono tabular-nums">
                {streamMeta
                  ? `${streamMeta.model} · ${streamMeta.elapsed_ms} ms`
                  : generateMutation.data
                    ? `${generateMutation.data.model} · ${generateMutation.data.elapsed_ms} ms · ${generateMutation.data.attempts} attempt(s)`
                    : "Streaming..."}
              </span>
            </div>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border border-[#E5EAF1] bg-white p-4 font-mono text-xs leading-relaxed text-[#172033]">
              {streamingText ||
                (generateMutation.data?.structured_output
                  ? JSON.stringify(generateMutation.data.structured_output, null, 2)
                  : generateMutation.data?.output_text ?? "")}
            </pre>
          </div>
        )}
      </Card>
    </div>
  );
}

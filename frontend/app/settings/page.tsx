"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorBanner,
  Field,
  LoadingSkeleton,
  Select,
  StatusAlert,
  useToast,
} from "@/components/ui";
import { api } from "@/services/api";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [selectedModel, setSelectedModel] = useState("");

  const readinessQuery = useQuery({
    queryKey: ["health", "ready"],
    queryFn: api.getReadiness,
    retry: 0,
  });

  const aiStatusQuery = useQuery({
    queryKey: ["ai", "status"],
    queryFn: api.getAIStatus,
    retry: 0,
  });

  const modelsQuery = useQuery({
    queryKey: ["ai", "models"],
    queryFn: api.getAIModels,
    retry: 0,
  });

  const configQuery = useQuery({
    queryKey: ["ai", "config"],
    queryFn: api.getAIConfig,
    retry: 0,
  });

  useEffect(() => {
    if (aiStatusQuery.data?.configured_model) {
      setSelectedModel(aiStatusQuery.data.configured_model);
    }
  }, [aiStatusQuery.data?.configured_model]);

  const selectModelMutation = useMutation({
    mutationFn: (model: string) => api.selectAIModel(model),
    onSuccess: (res) => {
      pushToast({
        tone: "success",
        title: `Active model set to ${res.selected_model}`,
        description: res.persisted_to_env
          ? "Saved to local .env for future restarts."
          : "Applied to current runtime session.",
      });
      void queryClient.invalidateQueries({ queryKey: ["ai"] });
      void queryClient.invalidateQueries({ queryKey: ["health"] });
    },
    onError: (err: Error) =>
      pushToast({ tone: "error", title: "Could not switch model", description: err.message }),
  });

  const refreshAll = () => {
    void readinessQuery.refetch();
    void aiStatusQuery.refetch();
    void modelsQuery.refetch();
    void configQuery.refetch();
  };

  const backendReachable = !readinessQuery.isError || Boolean(configQuery.data);
  const dbOk = readinessQuery.data?.database.status === "ok";
  const aiStatus = aiStatusQuery.data;
  const installedModels = modelsQuery.data?.installed_models ?? [];
  const cfg = configQuery.data;

  const isSelectedConfirmedInstalled = installedModels.some(
    (m) => m.name === selectedModel,
  );

  return (
    <div className="space-y-6">
      {/* Live Infrastructure Health Grid */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#172033]">
            System Connections &amp; Runtime Status
          </h2>
          <p className="text-xs text-[#64748B]">
            Live local status for FastAPI, PostgreSQL, and loopback Ollama. Credentials are never
            exposed in the UI.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={refreshAll}
          loading={readinessQuery.isFetching || aiStatusQuery.isFetching}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Check Connections
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569]">
              <Server className="h-4 w-4 text-[#3157C8]" />
              Backend API
            </span>
            <Badge tone={backendReachable ? "success" : "error"}>
              {backendReachable ? (
                <>
                  <CheckCircle2 className="h-3 w-3" /> Connected
                </>
              ) : (
                <>
                  <XCircle className="h-3 w-3" /> Offline
                </>
              )}
            </Badge>
          </div>
          <p className="font-mono text-sm font-semibold text-[#172033]">
            {cfg ? `${cfg.app_name} v${cfg.app_version}` : "http://127.0.0.1:8000"}
          </p>
          <p className="text-xs text-[#64748B]">
            Environment: <span className="font-mono">{cfg?.app_env ?? "local"}</span>
          </p>
        </Card>

        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569]">
              <Database className="h-4 w-4 text-[#3157C8]" />
              PostgreSQL Database
            </span>
            <Badge tone={dbOk ? "success" : "error"}>
              {dbOk ? (
                <>
                  <CheckCircle2 className="h-3 w-3" /> Connected
                </>
              ) : (
                <>
                  <XCircle className="h-3 w-3" /> Unavailable
                </>
              )}
            </Badge>
          </div>
          <p className="font-mono text-sm font-semibold text-[#172033]">
            {readinessQuery.data?.database.name ?? cfg?.db_name ?? "cracklab"}
          </p>
          <p className="text-xs text-[#64748B]">
            {cfg ? `${cfg.db_host}:${cfg.db_port} · 33 Alembic tables` : "Local PostgreSQL service"}
          </p>
          {readinessQuery.data?.database.error && (
            <p className="text-xs text-[#B91C1C]">{readinessQuery.data.database.error}</p>
          )}
        </Card>

        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569]">
              <Cpu className="h-4 w-4 text-[#3157C8]" />
              Local Ollama Daemon
            </span>
            <Badge
              tone={
                aiStatus?.reachable && aiStatus?.model_available
                  ? "success"
                  : aiStatus?.reachable
                    ? "warning"
                    : "error"
              }
            >
              {aiStatus?.reachable && aiStatus?.model_available
                ? "Model Ready"
                : aiStatus?.reachable
                  ? "Model Missing"
                  : "Offline"}
            </Badge>
          </div>
          <p className="font-mono text-sm font-semibold text-[#172033]">
            {aiStatus?.configured_model ?? "Unknown"}
          </p>
          <p className="flex items-center gap-1 text-xs text-[#64748B]">
            <Clock className="h-3 w-3" />
            Last check:{" "}
            {aiStatus?.last_checked_at
              ? new Date(aiStatus.last_checked_at).toLocaleTimeString()
              : "—"}
          </p>
        </Card>
      </div>

      {/* Model Selection Card (strictly installed models only) */}
      <Card padding="lg" className="space-y-4">
        <CardHeader
          title="Local AI Model Selection"
          description="Only models confirmed installed in local Ollama can be selected. CrackLab never auto-downloads models."
          action={
            <Link href="/ai-status">
              <Button variant="outline" size="xs">
                Open Local AI Diagnostics
              </Button>
            </Link>
          }
        />

        {modelsQuery.isLoading ? (
          <LoadingSkeleton rows={2} />
        ) : !modelsQuery.data?.reachable ? (
          <StatusAlert tone="error" title="Ollama is not reachable">
            <p>
              {modelsQuery.data?.error ??
                "Start the local Ollama desktop service on http://localhost:11434 to list and select installed models."}
            </p>
          </StatusAlert>
        ) : installedModels.length === 0 ? (
          <StatusAlert tone="warning" title="No local Ollama models detected">
            <p>
              Pull a Qwen3 model manually in PowerShell (e.g.{" "}
              <code className="font-mono font-semibold">ollama pull qwen3:4b</code>) then click
              Check Connections.
            </p>
          </StatusAlert>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <Field
              label="Confirmed Installed Models"
              helper={`Currently active: ${aiStatus?.configured_model ?? "—"} · Recommended for host hardware: ${modelsQuery.data.recommended_model}`}
              className="flex-1"
            >
              <Select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
              >
                {!isSelectedConfirmedInstalled && selectedModel && (
                  <option value={selectedModel} disabled>
                    {selectedModel} (NOT INSTALLED — choose a confirmed model)
                  </option>
                )}
                {installedModels.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name} ({m.size_gb} GB
                    {m.parameter_size ? ` · ${m.parameter_size}` : ""}
                    {m.quantization_level ? ` · ${m.quantization_level}` : ""})
                  </option>
                ))}
              </Select>
            </Field>

            <Button
              disabled={
                !isSelectedConfirmedInstalled ||
                selectedModel === aiStatus?.configured_model
              }
              loading={selectModelMutation.isPending}
              onClick={() => selectModelMutation.mutate(selectedModel)}
            >
              Apply Selected Model
            </Button>
          </div>
        )}
      </Card>

      {/* Current Safe Configuration Table */}
      <Card padding="lg" className="space-y-4">
        <CardHeader
          title="Current Local Configuration"
          description="Non-secret runtime parameters loaded from your local .env file"
          action={
            <Badge tone="success">
              <ShieldCheck className="h-3 w-3" />
              Secrets Redacted
            </Badge>
          }
        />

        {configQuery.isLoading ? (
          <LoadingSkeleton rows={2} />
        ) : configQuery.isError ? (
          <ErrorBanner
            message="Could not fetch runtime configuration."
            onRetry={() => void configQuery.refetch()}
          />
        ) : (
          cfg && (
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Ollama Loopback URL", cfg.ollama_base_url],
                ["Active Model", cfg.ollama_model],
                ["Context Window (num_ctx)", String(cfg.ollama_num_ctx)],
                ["Parallel Requests", String(cfg.ollama_num_parallel)],
                ["Auto-Download Models", cfg.auto_download_enabled ? "Enabled" : "Disabled (Manual Only)"],
                ["AI Temperature", String(cfg.ai_temperature)],
                ["AI Max Tokens", String(cfg.ai_max_tokens)],
                ["AI Timeout / Retries", `${cfg.ai_timeout_seconds}s / ${cfg.ai_max_retries}`],
                ["MCQ Duplicate Cutoff", String(cfg.similarity_duplicate_threshold)],
                ["Database Target", `${cfg.db_host}:${cfg.db_port}/${cfg.db_name}`],
                ["Auto DB Init / Seed", `${cfg.auto_init_db ? "On" : "Off"} / ${cfg.auto_seed_catalog ? "On" : "Off"}`],
                ["Log Level", cfg.log_level],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-lg border border-[#EDF1F7] bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <dt className="text-[11px] font-medium text-[#64748B]">{label}</dt>
                  <dd className="mt-0.5 truncate font-mono text-xs font-semibold text-[#172033]">
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          )
        )}
      </Card>
    </div>
  );
}

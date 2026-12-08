"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  RefreshCw,
  ServerOff,
  Sparkles,
} from "lucide-react";
import { api } from "@/services/api";

interface AIStatusCardProps {
  readonly showTestLink?: boolean;
}

function formatCheckTime(iso: string | undefined): string {
  if (!iso) return "Not checked yet";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function AIStatusCard({ showTestLink = true }: AIStatusCardProps) {
  const statusQuery = useQuery({
    queryKey: ["ai", "status"],
    queryFn: api.getAIStatus,
    refetchInterval: 30_000,
    retry: 1,
  });

  const data = statusQuery.data;
  const activeRun = data?.running_models.find(
    (m) =>
      m.name === data.configured_model ||
      m.name.split(":")[0] === data.configured_model.split(":")[0],
  );

  const isConnected = Boolean(data?.reachable);
  const isModelReady = Boolean(data?.reachable && data?.model_available);

  return (
    <section
      aria-label="Local AI Status"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-950"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-lg ${
              isModelReady
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : isConnected
                  ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                  : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
            }`}
          >
            {isConnected ? <Cpu className="h-5 w-5" /> : <ServerOff className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Local AI Engine (Ollama)
              </h2>
              {statusQuery.isLoading ? (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Checking...
                </span>
              ) : isConnected ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Ollama Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                  <AlertTriangle className="h-3 w-3" />
                  Ollama Disconnected
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {data ? `${data.base_url} · loopback only · auto-download disabled` : "Local Ollama check"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void statusQuery.refetch()}
            disabled={statusQuery.isFetching}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${statusQuery.isFetching ? "animate-spin" : ""}`} />
            Refresh
          </button>

          {showTestLink && (
            <Link
              href="/ai-test"
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Test Screen
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {statusQuery.isError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Unable to reach CrackLab AI status endpoint</p>
            <p className="mt-0.5">
              {statusQuery.error instanceof Error
                ? statusQuery.error.message
                : "Backend API did not respond."}
            </p>
          </div>
        </div>
      )}

      {data && (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <dt className="text-[11px] font-medium text-slate-500">Selected Model</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                {data.configured_model}
              </dd>
              <p className="text-[11px] text-slate-500">
                ctx {data.num_ctx} · parallel {data.num_parallel}
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <dt className="text-[11px] font-medium text-slate-500">Model Availability</dt>
              <dd
                className={`mt-0.5 text-sm font-semibold ${
                  isModelReady
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-700 dark:text-amber-300"
                }`}
              >
                {isModelReady
                  ? "Available Locally"
                  : data.reachable
                    ? "Model Not Installed"
                    : "Unavailable (Offline)"}
              </dd>
              <p className="text-[11px] text-slate-500">
                {data.installed_models.length} local model
                {data.installed_models.length === 1 ? "" : "s"} found
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <dt className="text-[11px] font-medium text-slate-500">Runtime Allocation</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {activeRun ? activeRun.processor : data.reachable ? "Idle (loads on demand)" : "—"}
              </dd>
              <p className="text-[11px] text-slate-500">
                {activeRun
                  ? `${activeRun.size_gb} GB RAM · ${activeRun.runner ?? "local"}`
                  : data.hardware.ram_gb
                    ? `${data.hardware.ram_gb} GB host RAM`
                    : "CPU inference"}
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <dt className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Clock className="h-3 w-3" />
                Last Connection Check
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatCheckTime(data.last_checked_at)}
              </dd>
              <p className="text-[11px] text-slate-500">Auto-refreshes every 30s</p>
            </div>
          </dl>

          {data.error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">Local AI Error</p>
                <p>{data.error}</p>
                <p className="font-mono text-[11px]">Manual install: {data.pull_command}</p>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

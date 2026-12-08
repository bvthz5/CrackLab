"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Cpu, Database } from "lucide-react";
import { ApiClientError } from "@/lib/api-client";
import { api } from "@/services/api";

export function StatusBanner() {
  const readyQuery = useQuery({
    queryKey: ["health", "ready"],
    queryFn: api.getReadiness,
    refetchInterval: 30_000,
    retry: 0,
  });

  const aiQuery = useQuery({
    queryKey: ["ai", "status"],
    queryFn: api.getAIStatus,
    refetchInterval: 30_000,
    retry: 1,
  });

  if (readyQuery.isLoading && aiQuery.isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800">
        Checking local PostgreSQL and Ollama AI status...
      </div>
    );
  }

  const isPgDegraded =
    readyQuery.isError &&
    readyQuery.error instanceof ApiClientError &&
    readyQuery.error.status === 503;

  if (readyQuery.isError && !isPgDegraded && aiQuery.isError) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          Backend API unreachable at <code className="font-mono">http://127.0.0.1:8000</code>.
          Start FastAPI with{" "}
          <code className="font-mono">.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload</code>.
        </span>
      </div>
    );
  }

  const dbOk = readyQuery.data?.database.status === "ok";
  const dbName = readyQuery.data?.database.name ?? "cracklab";
  const aiStatus = aiQuery.data;
  const aiReady = Boolean(aiStatus?.reachable && aiStatus?.model_available);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
      <div className="flex items-center gap-2">
        <Database className="h-4 w-4 text-sky-600 dark:text-sky-400" />
        <span className="font-medium">
          PostgreSQL ({dbName}):{" "}
          <span
            className={
              dbOk ? "text-emerald-600 dark:text-emerald-400" : "text-amber-700 dark:text-amber-300"
            }
          >
            {dbOk ? "ok" : "unavailable (check DB_PASSWORD in .env)"}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Cpu className="h-4 w-4 text-sky-600 dark:text-sky-400" />
        {aiReady && aiStatus ? (
          <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Ollama Connected · {aiStatus.configured_model} (ctx {aiStatus.num_ctx})
          </span>
        ) : aiStatus ? (
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Ollama ({aiStatus.configured_model}, ctx {aiStatus.num_ctx}):{" "}
              {aiStatus.reachable ? "model not installed" : "disconnected"} — run{" "}
              <code className="font-mono font-semibold">{aiStatus.pull_command}</code>
            </span>
          </span>
        ) : (
          <span className="text-slate-500">Checking Ollama...</span>
        )}
      </div>
    </div>
  );
}

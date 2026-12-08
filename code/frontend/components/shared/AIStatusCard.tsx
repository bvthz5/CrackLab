"use client";

import { useQuery } from "@tanstack/react-query";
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
import Link from "next/link";
import { Badge, Button, Card, ErrorBanner, StatusAlert } from "@/components/ui";
import { api } from "@/services/api";

interface AIStatusCardProps {
  readonly showTestLink?: boolean;
}

function formatCheckTime(iso: string | undefined): string {
  if (!iso) return "Not checked";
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
    refetchInterval: 45_000,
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
    <Card padding="md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              isModelReady
                ? "bg-[#ECFDF5] text-[#15803D]"
                : isConnected
                  ? "bg-[#FFFBEB] text-[#B45309]"
                  : "bg-[#FEF2F2] text-[#B91C1C]"
            }`}
          >
            {isConnected ? <Cpu className="h-5 w-5" /> : <ServerOff className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[#172033]">Local AI Engine (Ollama)</h2>
              {statusQuery.isLoading ? (
                <Badge tone="neutral">Checking...</Badge>
              ) : isModelReady ? (
                <Badge tone="success">
                  <CheckCircle2 className="h-3 w-3" />
                  Connected &amp; Ready
                </Badge>
              ) : isConnected ? (
                <Badge tone="warning">
                  <AlertTriangle className="h-3 w-3" />
                  Model Not Installed
                </Badge>
              ) : (
                <Badge tone="error">
                  <AlertTriangle className="h-3 w-3" />
                  Ollama Offline
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {data
                ? `${data.base_url} · loopback only · auto-download disabled`
                : "Checking loopback Ollama connection..."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void statusQuery.refetch()}
            loading={statusQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          {showTestLink && (
            <Link href="/ai-status">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                AI Workbench
              </Button>
            </Link>
          )}
        </div>
      </div>

      {statusQuery.isError && (
        <div className="mt-4">
          <ErrorBanner
            title="Unable to reach CrackLab AI status endpoint"
            message={
              statusQuery.error instanceof Error
                ? statusQuery.error.message
                : "Backend API did not respond."
            }
            onRetry={() => void statusQuery.refetch()}
          />
        </div>
      )}

      {data && (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-[#EDF1F7] bg-[#F8FAFC] px-3.5 py-2.5">
              <dt className="text-[11px] font-medium text-[#64748B]">Selected Model</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-[#172033]">
                {data.configured_model}
              </dd>
              <p className="text-[11px] text-[#64748B]">
                ctx {data.num_ctx} · parallel {data.num_parallel}
              </p>
            </div>

            <div className="rounded-lg border border-[#EDF1F7] bg-[#F8FAFC] px-3.5 py-2.5">
              <dt className="text-[11px] font-medium text-[#64748B]">Model Availability</dt>
              <dd
                className={`mt-0.5 text-sm font-semibold ${
                  isModelReady ? "text-[#15803D]" : "text-[#B45309]"
                }`}
              >
                {isModelReady
                  ? "Available Locally"
                  : data.reachable
                    ? "Not Installed"
                    : "Unavailable"}
              </dd>
              <p className="text-[11px] text-[#64748B]">
                {data.installed_models.length} local model
                {data.installed_models.length === 1 ? "" : "s"} detected
              </p>
            </div>

            <div className="rounded-lg border border-[#EDF1F7] bg-[#F8FAFC] px-3.5 py-2.5">
              <dt className="text-[11px] font-medium text-[#64748B]">Runtime Allocation</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[#172033]">
                {activeRun ? activeRun.processor : data.reachable ? "Idle (on-demand)" : "—"}
              </dd>
              <p className="text-[11px] text-[#64748B]">
                {activeRun
                  ? `${activeRun.size_gb} GB RAM`
                  : data.hardware.ram_gb
                    ? `${data.hardware.ram_gb} GB host RAM`
                    : "Local CPU"}
              </p>
            </div>

            <div className="rounded-lg border border-[#EDF1F7] bg-[#F8FAFC] px-3.5 py-2.5">
              <dt className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                <Clock className="h-3 w-3" />
                Last Status Check
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#172033]">
                {formatCheckTime(data.last_checked_at)}
              </dd>
              <p className="text-[11px] text-[#64748B]">Refreshes automatically</p>
            </div>
          </dl>

          {data.error && (
            <div className="mt-4">
              <StatusAlert tone="warning" title="Local AI Action Required">
                <p>{data.error}</p>
                <p className="mt-1 font-mono text-[11px]">Manual install: {data.pull_command}</p>
              </StatusAlert>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BookOpen, CheckCircle2, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  ProgressBar,
  Select,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
} from "@/components/ui";
import { api } from "@/services/api";

export default function WeakTopicsPage() {
  const [certId, setCertId] = useState("");
  const [band, setBand] = useState<"all" | "weak" | "critical">("all");

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const maxAccuracy = band === "critical" ? 50 : band === "weak" ? 70 : undefined;

  const weakQuery = useQuery({
    queryKey: ["weak-topics-page", certId, maxAccuracy],
    queryFn: () =>
      api.getWeakTopics({
        certificationId: certId || undefined,
        maxAccuracy,
      }),
  });

  const rows = weakQuery.data ?? [];
  const criticalCount = rows.filter((r) => r.accuracy_pct < 50).length;
  const needsWorkCount = rows.filter((r) => r.accuracy_pct >= 50 && r.accuracy_pct < 75).length;
  const totalUnresolved = rows.reduce((sum, r) => sum + r.unresolved_incorrect_count, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">Critical Topics (&lt; 50%)</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#B91C1C]">
            {criticalCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Prioritize notes &amp; Mode B drills</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">Needs Reinforcement (50–74%)</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#B45309]">
            {needsWorkCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Approaching exam readiness</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">Unresolved Topic Mistakes</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#172033]">
            {totalUnresolved}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Active items in Revision Center</p>
        </Card>
      </div>

      <Card padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={band}
            onChange={setBand}
            items={[
              { id: "all", label: "All Practiced Topics" },
              { id: "weak", label: "Weak (< 70%)" },
              { id: "critical", label: "Critical (< 50%)" },
            ]}
          />

          <Select
            aria-label="Filter by certification"
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
            className="w-52 py-1.5 text-xs"
          >
            <option value="">All Certifications</option>
            {(certsQuery.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {weakQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : weakQuery.isError ? (
        <ErrorBanner
          message={
            weakQuery.error instanceof Error
              ? weakQuery.error.message
              : "Failed to fetch topic accuracy."
          }
          onRetry={() => void weakQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={band === "all" ? <AlertTriangle className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6 text-[#15803D]" />}
          title={
            band === "all"
              ? "No topic performance data recorded yet"
              : "No weak topics in this accuracy range"
          }
          description="Topic accuracy is automatically computed from every submitted MCQ exam session."
          action={
            <Link href="/mcq-lab">
              <Button>Start an MCQ Exam</Button>
            </Link>
          }
        />
      ) : (
        <DataTable>
          <TableHead>
            <tr>
              <TableHeaderCell>Topic &amp; Domain</TableHeaderCell>
              <TableHeaderCell>Cert</TableHeaderCell>
              <TableHeaderCell>Accuracy</TableHeaderCell>
              <TableHeaderCell>Attempts</TableHeaderCell>
              <TableHeaderCell>Unresolved</TableHeaderCell>
              <TableHeaderCell className="text-right">Actions</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {rows.map((item) => {
              const tone =
                item.accuracy_pct < 50
                  ? "error"
                  : item.accuracy_pct < 75
                    ? "warning"
                    : "success";
              return (
                <TableRow key={item.topic_id}>
                  <TableCell>
                    <p className="font-semibold text-[#172033]">{item.topic_name}</p>
                    <p className="text-xs text-[#64748B]">
                      {item.domain_code} — {item.domain_name}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge tone="accent" mono>
                      {item.certification_code}
                    </Badge>
                  </TableCell>
                  <TableCell className="w-52">
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-mono font-semibold tabular-nums text-[#172033]">
                          {item.accuracy_pct}%
                        </span>
                        <Badge tone={tone}>
                          {tone === "error" ? "Critical" : tone === "warning" ? "Revise" : "Strong"}
                        </Badge>
                      </div>
                      <ProgressBar value={item.accuracy_pct} tone={tone} size="xs" />
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums text-[#475569]">
                    {item.correct_attempts}/{item.total_attempts} correct
                  </TableCell>
                  <TableCell>
                    <Badge tone={item.unresolved_incorrect_count > 0 ? "error" : "success"}>
                      {item.unresolved_incorrect_count} open
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/notes?certId=${item.certification_id}&domainId=${item.domain_id}&topicId=${item.topic_id}`}
                      >
                        <Button variant="outline" size="xs" leftIcon={<BookOpen className="h-3 w-3" />}>
                          Notes
                        </Button>
                      </Link>
                      <Link href={`/revision-center?certId=${item.certification_id}`}>
                        <Button variant="secondary" size="xs" leftIcon={<RotateCcw className="h-3 w-3" />}>
                          Revise
                        </Button>
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </DataTable>
      )}
    </div>
  );
}

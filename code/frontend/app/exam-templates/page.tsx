"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FileCode2,
  FileUp,
  Layers,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  LoadingSkeleton,
  Select,
  StatusAlert,
  useToast,
} from "@/components/ui";
import { api } from "@/services/api";
import type { ExamTemplateRead } from "@/types/api";

function renderProfileList(profile: Record<string, unknown>, key: string): string[] {
  const val = profile[key];
  if (Array.isArray(val)) {
    return val.map((item) => String(item)).filter(Boolean);
  }
  return [];
}

export default function ExamTemplatesPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [filterCertId, setFilterCertId] = useState("");
  const [uploadCertId, setUploadCertId] = useState("");
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [selectedResourceId, setSelectedResourceId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [defaultQuestionCount, setDefaultQuestionCount] = useState(40);
  const [formError, setFormError] = useState<string | null>(null);

  const certsQuery = useQuery({
    queryKey: ["certifications"],
    queryFn: api.getCertifications,
  });

  const activeUploadCertId = uploadCertId || filterCertId || certsQuery.data?.[0]?.id || "";

  const templatesQuery = useQuery({
    queryKey: ["templates", filterCertId],
    queryFn: () => api.getTemplates(filterCertId || undefined),
  });

  const resourcesQuery = useQuery({
    queryKey: ["resources", "for-templates", activeUploadCertId],
    queryFn: () =>
      api.getResources({
        certificationId: activeUploadCertId || undefined,
      }),
    enabled: Boolean(activeUploadCertId),
  });

  const uploadTemplateResourceMutation = useMutation({
    mutationFn: async () => {
      if (!templateFile) throw new Error("Choose a template file (.pdf, .docx, .md, or .txt) first.");
      const formData = new FormData();
      formData.append("file", templateFile);
      formData.append("resource_type", "exam_template");
      if (templateName.trim()) formData.append("title", templateName.trim());
      if (activeUploadCertId) formData.append("certification_id", activeUploadCertId);
      return api.uploadResourceFile(formData);
    },
    onSuccess: (res) => {
      setTemplateFile(null);
      setSelectedResourceId(res.id);
      if (!templateName.trim()) setTemplateName(`${res.title} Profile`);
      pushToast({
        tone: "success",
        title: "Template file preserved & indexed",
        description: `${res.title} (${res.chunk_count} chunks). Ready to analyze.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const analyzeMutation = useMutation({
    mutationFn: () =>
      api.analyzeTemplate({
        certification_id: activeUploadCertId,
        resource_id: selectedResourceId,
        name: templateName.trim(),
        duration_minutes: durationMinutes,
        default_question_count: defaultQuestionCount,
      }),
    onSuccess: (tpl) => {
      setTemplateName("");
      setSelectedResourceId("");
      setFormError(null);
      pushToast({
        tone: "success",
        title: "Template analyzed",
        description: `Extracted ${tpl.allowed_formats.length} question formats & difficulty profile.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const reanalyzeMutation = useMutation({
    mutationFn: (templateId: string) => api.reanalyzeTemplate(templateId),
    onSuccess: (tpl) => {
      pushToast({
        tone: "success",
        title: "Template reanalyzed",
        description: `Updated analysis profile for "${tpl.name}".`,
      });
      void queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
    onError: (err: Error) =>
      pushToast({ tone: "error", title: "Reanalysis failed", description: err.message }),
  });

  const handleAnalyzeSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!activeUploadCertId) {
      setFormError("Select a target certification.");
      return;
    }
    if (!selectedResourceId) {
      setFormError("Select or upload a source template resource first.");
      return;
    }
    if (templateName.trim().length < 3) {
      setFormError("Template name must be at least 3 characters.");
      return;
    }
    analyzeMutation.mutate();
  };

  const certMap = new Map((certsQuery.data ?? []).map((c) => [c.id, c]));
  const templates = templatesQuery.data ?? [];
  const indexedResources = (resourcesQuery.data ?? []).filter(
    (r) => r.processing_status === "completed",
  );

  return (
    <div className="space-y-6">
      {/* Upload & Analyze Workflow */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card padding="lg" className="space-y-4">
          <CardHeader
            title="1. Upload Template Source"
            description="Original template files are preserved safely in Learning Resources so you can reanalyze anytime."
          />

          <Field label="Target Certification">
            <Select
              value={activeUploadCertId}
              onChange={(e) => {
                setUploadCertId(e.target.value);
                setSelectedResourceId("");
              }}
            >
              {(certsQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Template File (.pdf, .docx, .md, .txt)">
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md,.markdown"
              onChange={(e) => setTemplateFile(e.target.files?.[0] ?? null)}
              className="block w-full cursor-pointer rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs text-[#475569] file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[#EDF2FF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#3157C8]"
            />
          </Field>

          <Button
            variant="secondary"
            disabled={!templateFile}
            loading={uploadTemplateResourceMutation.isPending}
            onClick={() => uploadTemplateResourceMutation.mutate()}
            leftIcon={<FileUp className="h-4 w-4" />}
          >
            Preserve &amp; Index Template File
          </Button>
        </Card>

        <Card padding="lg" className="space-y-4">
          <CardHeader
            title="2. Analyze Pattern Profile with Local AI"
            description="Extracts question style, difficulty, distractor patterns, and domain structure without copying questions."
          />

          <form onSubmit={handleAnalyzeSubmit} className="space-y-3.5">
            <Field label="Select Indexed Source Document" required>
              <Select
                value={selectedResourceId}
                onChange={(e) => setSelectedResourceId(e.target.value)}
              >
                <option value="">Choose an indexed resource...</option>
                {indexedResources.map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.resource_type}] {r.title} ({r.chunk_count} chunks)
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Template Profile Name" required>
              <Input
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g., AZ-104 Case Study & Scenario Profile"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Default Questions">
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={defaultQuestionCount}
                  onChange={(e) => setDefaultQuestionCount(Number(e.target.value) || 20)}
                />
              </Field>
              <Field label="Duration (minutes)">
                <Input
                  type="number"
                  min={5}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
                />
              </Field>
            </div>

            {formError && <StatusAlert tone="warning">{formError}</StatusAlert>}

            <Button
              type="submit"
              loading={analyzeMutation.isPending}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              {analyzeMutation.isPending ? "Analyzing via Ollama..." : "Analyze Exam Template"}
            </Button>
          </form>
        </Card>
      </div>

      {/* Saved Template Library */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#172033]">
              Saved Exam Templates ({templates.length})
            </h2>
            <p className="text-xs text-[#64748B]">
              Detected question formats, difficulty structure, distractor style, and domain notes.
            </p>
          </div>

          <Select
            aria-label="Filter templates by certification"
            value={filterCertId}
            onChange={(e) => setFilterCertId(e.target.value)}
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

        {templatesQuery.isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : templatesQuery.isError ? (
          <ErrorBanner
            message="Failed to load exam templates."
            onRetry={() => void templatesQuery.refetch()}
          />
        ) : templates.length === 0 ? (
          <EmptyState
            icon={<FileCode2 className="h-6 w-6" />}
            title="No exam templates found"
            description="Upload and analyze a sample exam specification above to build a structured simulation template."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {templates.map((tpl: ExamTemplateRead) => {
              const cert = certMap.get(tpl.certification_id);
              const profile = tpl.analysis_profile ?? {};
              const distractors = renderProfileList(profile, "distractor_patterns");
              const skills = renderProfileList(profile, "skills_assessed");
              const domainNotes =
                typeof profile.domain_distribution_notes === "string"
                  ? profile.domain_distribution_notes
                  : "";
              const scenarioDepth =
                typeof profile.scenario_depth === "string"
                  ? profile.scenario_depth
                  : typeof profile.scenario_length === "string"
                    ? profile.scenario_length
                    : "";

              return (
                <Card key={tpl.id} padding="md" className="space-y-3.5 border-[#DCE4F2]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {cert && (
                          <Badge tone="accent" mono>
                            {cert.code}
                          </Badge>
                        )}
                        <Badge tone="neutral">{tpl.default_difficulty}</Badge>
                        <Badge tone="neutral" mono>
                          {tpl.default_question_count}Q · {tpl.duration_minutes}m
                        </Badge>
                      </div>
                      <h3 className="font-display text-sm font-semibold text-[#172033]">
                        {tpl.name}
                      </h3>
                    </div>

                    {tpl.source_resource_id && (
                      <Button
                        variant="outline"
                        size="xs"
                        loading={reanalyzeMutation.isPending}
                        onClick={() => reanalyzeMutation.mutate(tpl.id)}
                        leftIcon={<RefreshCw className="h-3 w-3" />}
                      >
                        Reanalyze
                      </Button>
                    )}
                  </div>

                  {tpl.description && (
                    <p className="text-xs leading-relaxed text-[#475569]">{tpl.description}</p>
                  )}

                  <div className="space-y-2 border-t border-[#EDF1F7] pt-3 text-xs">
                    <div>
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        Allowed Question Formats
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {tpl.allowed_formats.map((fmt) => (
                          <Badge key={fmt} tone="neutral">
                            {fmt.replaceAll("_", " ")}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {scenarioDepth && (
                      <p className="text-[#475569]">
                        <span className="font-medium text-[#172033]">Scenario Pattern:</span>{" "}
                        {scenarioDepth.replaceAll("_", " ")}
                      </p>
                    )}

                    {domainNotes && (
                      <p className="text-[#475569]">
                        <span className="font-medium text-[#172033]">Domain Distribution:</span>{" "}
                        {domainNotes}
                      </p>
                    )}

                    {distractors.length > 0 && (
                      <div>
                        <p className="font-medium text-[#172033]">Distractor Patterns:</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#475569]">
                          {distractors.slice(0, 4).map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {skills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Layers className="h-3.5 w-3.5 text-[#3157C8]" />
                        {skills.slice(0, 6).map((s, i) => (
                          <Badge key={i} tone="accent">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {/* Official certification domain distribution preview */}
                    {cert && cert.domains.length > 0 && (
                      <div className="rounded-lg bg-[#F8FAFC] p-2.5 text-[11px] text-[#475569]">
                        <p className="mb-1 font-semibold text-[#172033]">
                          {cert.code} Official Domain Weights
                        </p>
                        <div className="space-y-0.5">
                          {cert.domains.map((dom) => (
                            <div key={dom.id} className="flex justify-between gap-2">
                              <span className="truncate">{dom.name}</span>
                              <span className="shrink-0 font-mono text-[#64748B]">
                                {dom.weight_min_pct}–{dom.weight_max_pct}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

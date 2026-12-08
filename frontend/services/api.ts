import { ApiClientError, apiRequest, type ApiErrorEnvelope } from "@/lib/api-client";
import { getPublicEnv } from "@/lib/env";
import type {
  ActiveExamSession,
  AIGenerateRequest,
  AIGenerateResponse,
  AIModelSelectResponse,
  AIModelsResponse,
  AIStatusResponse,
  AIStreamEvent,
  AITestRequest,
  AITestResponse,
  CanonicalSectionItem,
  CertificationRead,
  DashboardSummary,
  Difficulty,
  ExamReviewResponse,
  ExamSessionSummary,
  ExamTemplateRead,
  GlobalSearchResponse,
  GlobalSearchScope,
  GroundingType,
  IncorrectQuestionItem,
  NoteRead,
  QuestionBankStats,
  ReadinessResponse,
  ResourceBatchUploadResponse,
  ResourceChunkRead,
  ResourceRead,
  RevisionSessionHistoryItem,
  SafeRuntimeConfig,
  SubtopicRead,
  TopicRead,
  UnresolvedWrittenItem,
  WeakTopicItem,
  WrittenEvaluationResponse,
  WrittenQuestionItem,
  WrittenSubmissionHistoryItem,
} from "@/types/api";

export const api = {
  // Health & System
  getReadiness: () => apiRequest<ReadinessResponse>("/health/ready"),
  getAIStatus: () => apiRequest<AIStatusResponse>("/ai/status"),
  getAIModels: () => apiRequest<AIModelsResponse>("/ai/models"),
  getAIConfig: () => apiRequest<SafeRuntimeConfig>("/ai/config"),
  selectAIModel: (model: string) =>
    apiRequest<AIModelSelectResponse>("/ai/model", { method: "PATCH", body: { model } }),
  testAI: (body?: AITestRequest) =>
    apiRequest<AITestResponse>("/ai/test", { method: "POST", body: body ?? {} }),
  generateAI: (body: AIGenerateRequest) =>
    apiRequest<AIGenerateResponse>("/ai/generate", { method: "POST", body }),
  streamAIText: async (
    body: AIGenerateRequest,
    onEvent: (event: AIStreamEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> => {
    const { apiBaseUrl } = getPublicEnv();
    const response = await fetch(`${apiBaseUrl}/ai/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ ...body, task: "text", stream: true }),
      signal,
    });

    if (!response.ok) {
      let parsed: ApiErrorEnvelope | null = null;
      try {
        parsed = (await response.json()) as ApiErrorEnvelope;
      } catch {
        parsed = null;
      }
      throw new ApiClientError(
        response.status,
        parsed?.error?.code ?? "HTTP_ERROR",
        parsed?.error?.message ?? `Streaming request failed (${response.status})`,
      );
    }

    if (!response.body) {
      throw new ApiClientError(500, "STREAM_UNAVAILABLE", "Streaming response body was empty.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        for (const line of frame.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;
          try {
            const event = JSON.parse(payload) as AIStreamEvent;
            onEvent(event);
          } catch {
            // Ignore partial/malformed SSE frames
          }
        }
      }
    }
  },

  // Global Search
  globalSearch: (params: {
    q: string;
    scope?: GlobalSearchScope;
    certificationId?: string;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    qs.set("q", params.q);
    if (params.scope && params.scope !== "all") qs.set("scope", params.scope);
    if (params.certificationId) qs.set("certification_id", params.certificationId);
    if (params.limit) qs.set("limit", String(params.limit));
    return apiRequest<GlobalSearchResponse>(`/search?${qs.toString()}`);
  },

  // Dashboard & Certifications
  getDashboard: () => apiRequest<DashboardSummary>("/dashboard"),
  getCertifications: () => apiRequest<CertificationRead[]>("/certifications"),
  createTopic: (body: {
    domain_id: string;
    slug: string;
    name: string;
    description?: string;
    sort_order?: number;
  }) => apiRequest<TopicRead>("/certifications/topics", { method: "POST", body }),
  createSubtopic: (body: {
    topic_id: string;
    slug: string;
    name: string;
    objective_summary?: string;
    sort_order?: number;
  }) => apiRequest<SubtopicRead>("/certifications/subtopics", { method: "POST", body }),

  // Resources
  getResources: (params?: {
    certificationId?: string;
    domainId?: string;
    resourceType?: string;
    processingStatus?: string;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.certificationId) qs.set("certification_id", params.certificationId);
    if (params?.domainId) qs.set("domain_id", params.domainId);
    if (params?.resourceType) qs.set("resource_type", params.resourceType);
    if (params?.processingStatus) qs.set("processing_status", params.processingStatus);
    if (params?.q) qs.set("q", params.q);
    const s = qs.toString();
    return apiRequest<ResourceRead[]>(`/resources${s ? `?${s}` : ""}`);
  },
  uploadResourceFile: (formData: FormData) =>
    apiRequest<ResourceRead>("/resources/upload", { method: "POST", body: formData }),
  uploadMultipleResources: (formData: FormData) =>
    apiRequest<ResourceBatchUploadResponse>("/resources/upload-batch", {
      method: "POST",
      body: formData,
    }),
  ingestResourceUrl: (body: {
    url: string;
    title?: string;
    description?: string;
    certification_id?: string;
    domain_id?: string;
    topic_label?: string;
  }) => apiRequest<ResourceRead>("/resources/url", { method: "POST", body }),
  ingestResourceText: (body: {
    title: string;
    raw_text: string;
    description?: string;
    resource_type: "text" | "markdown" | "exam_template";
    certification_id?: string;
    domain_id?: string;
    topic_label?: string;
  }) => apiRequest<ResourceRead>("/resources/text", { method: "POST", body }),
  reprocessResource: (resourceId: string, refreshUrl = false) =>
    apiRequest<ResourceRead>(`/resources/${resourceId}/process?refresh_url=${refreshUrl}`, {
      method: "POST",
    }),
  getResourceChunks: (resourceId: string) =>
    apiRequest<ResourceChunkRead[]>(`/resources/${resourceId}/chunks`),
  deleteResource: (resourceId: string) =>
    apiRequest<{ status: string; resource_id: string; title: string }>(`/resources/${resourceId}`, {
      method: "DELETE",
    }),

  // Notes
  getCanonicalSections: () => apiRequest<CanonicalSectionItem[]>("/notes/sections/catalog"),
  getNotes: (params: {
    certificationId?: string;
    domainId?: string;
    topicId?: string;
    subtopicId?: string;
    bookmarkedOnly?: boolean;
    revisionStatus?: string;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.certificationId) qs.set("certification_id", params.certificationId);
    if (params.domainId) qs.set("domain_id", params.domainId);
    if (params.topicId) qs.set("topic_id", params.topicId);
    if (params.subtopicId) qs.set("subtopic_id", params.subtopicId);
    if (params.bookmarkedOnly) qs.set("bookmarked_only", "true");
    if (params.revisionStatus) qs.set("revision_status", params.revisionStatus);
    if (params.q) qs.set("q", params.q);
    const s = qs.toString();
    return apiRequest<NoteRead[]>(`/notes${s ? `?${s}` : ""}`);
  },
  getNote: (noteId: string) => apiRequest<NoteRead>(`/notes/${noteId}`),
  createNote: (body: {
    certification_id: string;
    domain_id?: string;
    topic_id?: string;
    subtopic_id?: string;
    title: string;
    summary?: string;
    sections?: readonly {
      section_key: string;
      heading: string;
      content_markdown: string;
      is_source_supported?: boolean;
      grounding_type?: GroundingType;
      source_notes?: string;
      sort_order?: number;
    }[];
  }) => apiRequest<NoteRead>("/notes", { method: "POST", body }),
  generateNote: (body: {
    certification_id: string;
    topic_title: string;
    domain_id?: string;
    topic_id?: string;
    subtopic_id?: string;
    resource_ids?: string[];
    section_keys?: string[];
    allow_duplicate?: boolean;
  }) => apiRequest<NoteRead>("/notes/generate", { method: "POST", body }),
  regenerateNote: (
    noteId: string,
    body?: { section_keys?: string[]; resource_ids?: string[] },
  ) => apiRequest<NoteRead>(`/notes/${noteId}/regenerate`, { method: "POST", body: body ?? {} }),
  updateNote: (
    noteId: string,
    body: {
      title?: string;
      summary?: string;
      is_bookmarked?: boolean;
      bookmark_note?: string;
      revision_status?: "not_started" | "needs_revision" | "understood";
      sections?: readonly {
        section_key: string;
        heading: string;
        content_markdown: string;
        is_source_supported: boolean;
        grounding_type?: GroundingType;
        source_notes: string;
        missing_info_notes?: string;
        sort_order: number;
      }[];
    },
  ) => apiRequest<NoteRead>(`/notes/${noteId}`, { method: "PUT", body }),
  bookmarkNote: (noteId: string, body?: { is_bookmarked?: boolean; bookmark_note?: string }) =>
    apiRequest<NoteRead>(`/notes/${noteId}/bookmark`, { method: "POST", body: body ?? {} }),
  setNoteRevisionStatus: (
    noteId: string,
    body: { revision_status: "not_started" | "needs_revision" | "understood"; notes_memo?: string },
  ) => apiRequest<NoteRead>(`/notes/${noteId}/revision-status`, { method: "POST", body }),
  deleteNote: (noteId: string) =>
    apiRequest<{ status: string; note_id: string; title: string }>(`/notes/${noteId}`, {
      method: "DELETE",
    }),

  // MCQ Lab & Exam Engine
  getTemplates: (certificationId?: string) =>
    apiRequest<ExamTemplateRead[]>(
      certificationId ? `/mcq/templates?certification_id=${certificationId}` : "/mcq/templates",
    ),
  analyzeTemplate: (body: {
    certification_id: string;
    resource_id: string;
    name: string;
    duration_minutes: number;
    default_question_count: number;
  }) => apiRequest<ExamTemplateRead>("/mcq/templates/analyze", { method: "POST", body }),
  reanalyzeTemplate: (templateId: string) =>
    apiRequest<ExamTemplateRead>(`/mcq/templates/${templateId}/reanalyze`, { method: "POST" }),
  getQuestionStats: (certificationId: string) =>
    apiRequest<QuestionBankStats>(`/mcq/questions/stats?certification_id=${certificationId}`),
  generateMcqs: (body: {
    certification_id: string;
    count: number;
    difficulty: Difficulty;
    domain_id?: string;
    topic_id?: string;
    template_id?: string;
  }) =>
    apiRequest<{
      batch_id: string;
      approved_count: number;
      rejected_count: number;
      duplicate_rejected_count: number;
      status: string;
    }>("/mcq/generate", { method: "POST", body }),
  listExamSessions: (params?: {
    certificationId?: string;
    sessionType?: string;
    status?: string;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.certificationId) qs.set("certification_id", params.certificationId);
    if (params?.sessionType) qs.set("session_type", params.sessionType);
    if (params?.status) qs.set("status", params.status);
    if (params?.limit) qs.set("limit", String(params.limit));
    const s = qs.toString();
    return apiRequest<ExamSessionSummary[]>(`/mcq/exams${s ? `?${s}` : ""}`);
  },
  getActiveExam: (sessionId: string) =>
    apiRequest<ActiveExamSession>(`/mcq/exams/${sessionId}`),
  startExam: (body: {
    certification_id: string;
    question_count: number;
    duration_minutes: number;
    difficulty?: Difficulty;
    domain_id?: string;
    topic_id?: string;
    template_id?: string;
    exam_mode?: "practice" | "full_mock" | "custom";
    exclude_previously_exposed: boolean;
    auto_generate_if_insufficient: boolean;
  }) => apiRequest<ActiveExamSession>("/mcq/exams/start", { method: "POST", body }),
  saveExamAnswer: (
    sessionId: string,
    body: {
      session_question_id: string;
      selected_option_keys: string[];
      is_flagged: boolean;
      time_spent_seconds: number;
    },
  ) => apiRequest(`/mcq/exams/${sessionId}/answers`, { method: "PUT", body }),
  submitExam: (sessionId: string, timedOut = false) =>
    apiRequest<ExamReviewResponse>(`/mcq/exams/${sessionId}/submit`, {
      method: "POST",
      body: { timed_out: timedOut },
    }),
  getExamResults: (sessionId: string) =>
    apiRequest<ExamReviewResponse>(`/mcq/exams/${sessionId}/results`),

  // Error Review, Weak Topics & Revision Center
  getIncorrectQuestions: (params: {
    certificationId?: string;
    topicId?: string;
    difficulty?: string;
    onlyUnresolved?: boolean;
    minTimesWrong?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.certificationId) qs.set("certification_id", params.certificationId);
    if (params.topicId) qs.set("topic_id", params.topicId);
    if (params.difficulty) qs.set("difficulty", params.difficulty);
    if (params.onlyUnresolved) qs.set("only_unresolved", "true");
    if (params.minTimesWrong) qs.set("min_times_wrong", String(params.minTimesWrong));
    const s = qs.toString();
    return apiRequest<IncorrectQuestionItem[]>(`/revision/incorrect${s ? `?${s}` : ""}`);
  },
  getWeakTopics: (params?: { certificationId?: string; maxAccuracy?: number }) => {
    const qs = new URLSearchParams();
    if (params?.certificationId) qs.set("certification_id", params.certificationId);
    if (params?.maxAccuracy !== undefined) qs.set("max_accuracy", String(params.maxAccuracy));
    const s = qs.toString();
    return apiRequest<WeakTopicItem[]>(`/revision/weak-topics${s ? `?${s}` : ""}`);
  },
  getRevisionSessions: (certificationId?: string) =>
    apiRequest<RevisionSessionHistoryItem[]>(
      certificationId
        ? `/revision/sessions?certification_id=${certificationId}`
        : "/revision/sessions",
    ),
  getUnresolvedWritten: (params?: { certificationId?: string; difficulty?: string }) => {
    const qs = new URLSearchParams();
    if (params?.certificationId) qs.set("certification_id", params.certificationId);
    if (params?.difficulty) qs.set("difficulty", params.difficulty);
    const s = qs.toString();
    return apiRequest<UnresolvedWrittenItem[]>(`/revision/written-unresolved${s ? `?${s}` : ""}`);
  },
  startRevisionExam: (body: {
    certification_id: string;
    revision_mode: "mode_a_original_errors" | "mode_b_fresh_on_mistakes";
    only_unresolved: boolean;
    topic_id?: string;
    domain_id?: string;
    min_times_wrong: number;
    question_count: number;
    duration_minutes: number;
    question_ids?: string[];
  }) => apiRequest<ActiveExamSession>("/revision/exams/start", { method: "POST", body }),

  // Written Exam Lab
  getWrittenQuestions: (params?: {
    certificationId?: string;
    answerFormat?: string;
    difficulty?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.certificationId) qs.set("certification_id", params.certificationId);
    if (params?.answerFormat) qs.set("answer_format", params.answerFormat);
    if (params?.difficulty) qs.set("difficulty", params.difficulty);
    const s = qs.toString();
    return apiRequest<WrittenQuestionItem[]>(`/written-exam/questions${s ? `?${s}` : ""}`);
  },
  getWrittenSubmissions: (certificationId?: string) =>
    apiRequest<WrittenSubmissionHistoryItem[]>(
      certificationId
        ? `/written-exam/submissions?certification_id=${certificationId}`
        : "/written-exam/submissions",
    ),
  createWrittenQuestion: (body: {
    certification_id: string;
    domain_id?: string;
    topic_id?: string;
    answer_format: string;
    grading_mode: "deterministic" | "hybrid" | "ai_rubric";
    difficulty: Difficulty;
    prompt_text: string;
    expected_answer: string;
    accepted_alternatives: string[];
    command_aliases: string[];
    exact_syntax_required: boolean;
    explanation: string;
    max_marks: number;
    required_concepts?: string[];
  }) => apiRequest("/written-exam/questions", { method: "POST", body }),
  generateWrittenQuestions: (body: {
    certification_id: string;
    count: number;
    difficulty: Difficulty;
    domain_id?: string;
    topic_id?: string;
    answer_formats?: string[];
  }) =>
    apiRequest<{ generated_count: number }>("/written-exam/generate", {
      method: "POST",
      body,
    }),
  submitWrittenAnswer: (body: { written_question_id: string; user_answer: string }) =>
    apiRequest<WrittenEvaluationResponse>("/written-exam/submit", { method: "POST", body }),
};

export type Difficulty = "foundation" | "intermediate" | "advanced" | "expert" | "brutal";

export interface ReadinessResponse {
  readonly status: "ready" | "degraded";
  readonly database: {
    readonly status: "ok" | "unavailable";
    readonly name: string;
    readonly error: string | null;
  };
  readonly ai: {
    readonly provider: string;
    readonly model: string;
    readonly num_ctx: number;
    readonly num_parallel: number;
    readonly reachable: boolean;
    readonly model_available: boolean;
    readonly last_checked_at?: string;
    readonly error: string | null;
  };
}

export interface RunningModelInfo {
  readonly name: string;
  readonly size_gb: number;
  readonly processor: string;
  readonly context_length: number | null;
  readonly runner: string | null;
  readonly expires_at?: string | null;
}

export interface InstalledModelInfo {
  readonly name: string;
  readonly model: string;
  readonly size_bytes: number;
  readonly size_gb: number;
  readonly digest: string | null;
  readonly modified_at: string | null;
  readonly family: string | null;
  readonly parameter_size: string | null;
  readonly quantization_level: string | null;
  readonly is_configured: boolean;
  readonly is_loaded: boolean;
}

export interface AIStatusResponse {
  readonly provider: string;
  readonly base_url: string;
  readonly configured_model: string;
  readonly num_ctx: number;
  readonly num_parallel: number;
  readonly think_enabled: boolean;
  readonly auto_download_enabled: boolean;
  readonly reachable: boolean;
  readonly model_available: boolean;
  readonly installed_models: readonly string[];
  readonly running_models: readonly RunningModelInfo[];
  readonly last_checked_at: string;
  readonly pull_command: string;
  readonly install_url: string;
  readonly error: string | null;
  readonly hardware: {
    readonly os: string;
    readonly cpu_logical_processors?: number;
    readonly ram_gb: number | null;
    readonly disk_free_gb: number;
    readonly ollama_installed: boolean;
    readonly ollama_binary?: string | null;
    readonly recommended_model: string;
    readonly alternative_models: readonly string[];
    readonly rationale: string;
  };
}

export interface AIModelsResponse {
  readonly provider: string;
  readonly base_url: string;
  readonly reachable: boolean;
  readonly configured_model: string;
  readonly configured_model_available: boolean;
  readonly auto_download_enabled: boolean;
  readonly installed_models: readonly InstalledModelInfo[];
  readonly running_models: readonly RunningModelInfo[];
  readonly recommended_model: string;
  readonly alternative_models: readonly string[];
  readonly pull_command: string;
  readonly last_checked_at: string;
  readonly error: string | null;
}

export interface SafeRuntimeConfig {
  readonly app_name: string;
  readonly app_env: string;
  readonly app_version: string;
  readonly log_level: string;
  readonly db_host: string;
  readonly db_port: number;
  readonly db_name: string;
  readonly auto_init_db: boolean;
  readonly auto_seed_catalog: boolean;
  readonly ai_provider: string;
  readonly ollama_base_url: string;
  readonly ollama_model: string;
  readonly ollama_num_ctx: number;
  readonly ollama_num_parallel: number;
  readonly ollama_think: boolean;
  readonly ai_temperature: number;
  readonly ai_max_tokens: number;
  readonly ai_timeout_seconds: number;
  readonly ai_max_retries: number;
  readonly similarity_duplicate_threshold: number;
  readonly auto_download_enabled: boolean;
  readonly cors_allowed_origins: readonly string[];
}

export interface AIModelSelectResponse {
  readonly status: "updated";
  readonly selected_model: string;
  readonly persisted_to_env: boolean;
  readonly installed_models: readonly string[];
}

export type AITaskType =
  | "text"
  | "json"
  | "explain_concept"
  | "summarize_resource"
  | "generate_mcq"
  | "generate_written"
  | "evaluate_answer";

export interface AITestRequest {
  readonly prompt?: string;
  readonly mode?: "structured" | "text";
  readonly model?: string;
  readonly temperature?: number;
  readonly max_tokens?: number;
}

export interface AITestResponse {
  readonly status: "ok";
  readonly mode: "structured" | "text";
  readonly model: string;
  readonly num_ctx: number;
  readonly elapsed_ms: number;
  readonly checked_at: string;
  readonly text_output: string | null;
  readonly validated_output: Record<string, unknown> | null;
  readonly prompt_eval_count: number | null;
  readonly eval_count: number | null;
}

export interface AIGenerateRequest {
  readonly task: AITaskType;
  readonly prompt: string;
  readonly system_prompt?: string;
  readonly certification?: string;
  readonly difficulty?: Difficulty;
  readonly count?: number;
  readonly title?: string;
  readonly expected_answer?: string;
  readonly user_answer?: string;
  readonly max_score?: number;
  readonly model?: string;
  readonly temperature?: number;
  readonly max_tokens?: number;
  readonly stream?: boolean;
}

export interface AIGenerateResponse {
  readonly status: "ok";
  readonly task: AITaskType;
  readonly model: string;
  readonly num_ctx: number;
  readonly elapsed_ms: number;
  readonly generated_at: string;
  readonly output_text: string | null;
  readonly structured_output: Record<string, unknown> | null;
  readonly repair_applied: boolean;
  readonly repair_steps: readonly string[];
  readonly attempts: number;
  readonly prompt_eval_count: number | null;
  readonly eval_count: number | null;
}

export type AIStreamEvent =
  | { readonly type: "token"; readonly content: string; readonly model: string }
  | {
      readonly type: "done";
      readonly model: string;
      readonly num_ctx: number;
      readonly elapsed_ms: number;
      readonly prompt_eval_count: number | null;
      readonly eval_count: number | null;
      readonly done_reason: string | null;
    }
  | { readonly type: "error"; readonly code: string; readonly message: string };

export interface SubtopicRead {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly objective_summary: string;
  readonly sort_order: number;
}

export interface TopicRead {
  readonly id: string;
  readonly domain_id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly sort_order: number;
  readonly subtopics?: readonly SubtopicRead[];
}

export interface DomainRead {
  readonly id: string;
  readonly certification_id: string;
  readonly code: string;
  readonly name: string;
  readonly weight_min_pct: number;
  readonly weight_max_pct: number;
  readonly sort_order: number;
  readonly source_url?: string;
  readonly last_verified_at?: string | null;
  readonly topics: readonly TopicRead[];
}

export interface CertificationRead {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly level: string;
  readonly description: string;
  readonly official_study_guide_url: string;
  readonly objectives_last_verified_at?: string | null;
  readonly retirement_date: string | null;
  readonly successor_notes: string | null;
  readonly domains: readonly DomainRead[];
}

export interface DashboardActivityItem {
  readonly type: "exam" | "note" | "resource" | "revision";
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly timestamp: string;
  readonly href: string;
}

export interface DashboardSummary {
  readonly certifications: readonly {
    readonly id: string;
    readonly code: string;
    readonly title: string;
    readonly level: string;
    readonly description: string;
    readonly official_study_guide_url?: string;
    readonly retirement_date: string | null;
    readonly successor_notes: string | null;
    readonly domain_count: number;
    readonly domains_covered_count: number;
    readonly approved_mcq_count: number;
    readonly written_question_count: number;
    readonly note_count: number;
    readonly understood_note_count: number;
    readonly needs_revision_note_count: number;
    readonly resource_count: number;
    readonly exam_attempts_count: number;
    readonly average_score: number | null;
    readonly unresolved_incorrect_count: number;
  }[];
  readonly total_exams_completed: number;
  readonly average_practice_score: number;
  readonly total_questions_attempted: number;
  readonly incorrect_question_count: number;
  readonly unresolved_incorrect_count: number;
  readonly resolved_incorrect_count: number;
  readonly revision_progress_pct: number;
  readonly notes_needing_revision_count: number;
  readonly topics_needing_revision_count: number;
  readonly recent_exam_history: readonly {
    readonly session_id: string;
    readonly certification_code: string;
    readonly title: string;
    readonly session_type: string;
    readonly status: string;
    readonly started_at: string;
    readonly percentage_score: number | null;
    readonly total_questions: number;
  }[];
  readonly recent_activity: readonly DashboardActivityItem[];
  readonly weak_topics: readonly {
    readonly topic_id: string;
    readonly topic_name: string;
    readonly domain_name?: string;
    readonly certification_code?: string;
    readonly total_attempts: number;
    readonly correct_attempts: number;
    readonly accuracy_pct: number;
  }[];
}

export type GroundingType =
  | "directly_supported"
  | "additional_explanation"
  | "inference"
  | "needs_verification";

export interface ResourceFileRead {
  readonly id: string;
  readonly original_filename: string;
  readonly mime_type: string;
  readonly file_size_bytes: number;
  readonly file_checksum: string;
  readonly page_count: number | null;
  readonly created_at: string;
}

export interface ResourceSourceRead {
  readonly id: string;
  readonly source_title: string;
  readonly source_locator: string;
  readonly source_priority: string;
  readonly version_tag: string;
  readonly last_checked_at: string | null;
}

export interface ResourceJobRead {
  readonly id: string;
  readonly job_type: string;
  readonly status: string;
  readonly chunks_created: number;
  readonly error_message: string | null;
  readonly started_at: string | null;
  readonly completed_at: string | null;
  readonly created_at: string;
}

export interface ResourceChunkRead {
  readonly id: string;
  readonly resource_id: string;
  readonly chunk_index: number;
  readonly page_number: number | null;
  readonly section_heading: string;
  readonly heading_path: string;
  readonly content_text: string;
  readonly token_estimate: number;
  readonly has_code_or_table: boolean;
  readonly chunk_checksum: string;
}

export interface ResourceRead {
  readonly id: string;
  readonly certification_id: string | null;
  readonly domain_id: string | null;
  readonly topic_label: string;
  readonly title: string;
  readonly description: string;
  readonly resource_type: string;
  readonly source_url: string | null;
  readonly source_version: string;
  readonly content_checksum: string;
  readonly extracted_headings: readonly string[];
  readonly processing_status: string;
  readonly error_message: string | null;
  readonly retrieved_at: string | null;
  readonly last_verified_at: string | null;
  readonly source_updated_at?: string | null;
  readonly created_at: string;
  readonly chunk_count: number;
  readonly files?: readonly ResourceFileRead[];
  readonly sources?: readonly ResourceSourceRead[];
  readonly latest_job?: ResourceJobRead | null;
}

export interface ResourceBatchUploadResponse {
  readonly uploaded: readonly ResourceRead[];
  readonly duplicates: readonly { readonly filename: string; readonly reason: string }[];
  readonly failed: readonly {
    readonly filename: string;
    readonly code: string;
    readonly reason: string;
  }[];
}

export interface NoteSourceRead {
  readonly id: string;
  readonly note_section_id: string | null;
  readonly resource_id: string | null;
  readonly chunk_id: string | null;
  readonly source_title: string;
  readonly source_locator: string;
  readonly page_number: number | null;
  readonly section_heading: string;
  readonly excerpt: string;
  readonly support_type: string;
  readonly external_url: string | null;
}

export interface NoteSectionRead {
  readonly id: string;
  readonly section_key: string;
  readonly heading: string;
  readonly content_markdown: string;
  readonly is_source_supported: boolean;
  readonly grounding_type: GroundingType;
  readonly source_notes: string;
  readonly missing_info_notes: string;
  readonly source_references: readonly Record<string, unknown>[];
  readonly sort_order: number;
}

export interface NoteRead {
  readonly id: string;
  readonly certification_id: string;
  readonly domain_id: string | null;
  readonly topic_id: string | null;
  readonly subtopic_id: string | null;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly is_bookmarked: boolean;
  readonly bookmark_note: string;
  readonly revision_status: "not_started" | "needs_revision" | "understood";
  readonly revision_count: number;
  readonly last_reviewed_at: string | null;
  readonly source_references: readonly Record<string, unknown>[];
  readonly note_sources: readonly NoteSourceRead[];
  readonly generated_by_model: string | null;
  readonly sections: readonly NoteSectionRead[];
  readonly created_at: string;
  readonly updated_at: string;
}

export interface CanonicalSectionItem {
  readonly section_key: string;
  readonly heading: string;
}

export interface ExamTemplateRead {
  readonly id: string;
  readonly certification_id: string;
  readonly source_resource_id: string | null;
  readonly name: string;
  readonly description: string;
  readonly default_question_count: number;
  readonly duration_minutes: number;
  readonly default_difficulty: string;
  readonly allowed_formats: readonly string[];
  readonly analysis_profile: Record<string, unknown>;
  readonly created_at: string | null;
}

export interface QuestionBankStats {
  readonly total_approved: number;
  readonly previously_exposed: number;
  readonly fresh_unexposed: number;
  readonly difficulty_distribution: Record<string, number>;
  readonly domain_counts: Record<string, number>;
  readonly topic_counts: Record<string, number>;
}

export interface ExamSessionSummary {
  readonly session_id: string;
  readonly certification_id: string;
  readonly certification_code: string;
  readonly title: string;
  readonly session_type: string;
  readonly status: string;
  readonly duration_seconds: number;
  readonly started_at: string;
  readonly submitted_at: string | null;
  readonly percentage_score: string | null;
  readonly raw_score: string | null;
  readonly max_score: string | null;
  readonly correct_count: number;
  readonly incorrect_count: number;
  readonly answered_count: number;
  readonly total_questions: number;
}

export interface ActiveExamQuestion {
  readonly session_question_id: string;
  readonly display_order: number;
  readonly question_type: string;
  readonly difficulty: Difficulty;
  readonly scenario_text: string | null;
  readonly question_text: string;
  readonly required_selections: number;
  readonly max_marks: string;
  readonly options: readonly {
    readonly option_key: string;
    readonly option_text: string;
    readonly sort_order: number;
  }[];
  readonly selected_option_keys: readonly string[];
  readonly is_flagged: boolean;
}

export interface ActiveExamSession {
  readonly session_id: string;
  readonly certification_id: string;
  readonly title: string;
  readonly session_type: string;
  readonly status: string;
  readonly duration_seconds: number;
  readonly started_at: string;
  readonly expires_at: string;
  readonly remaining_seconds: number;
  readonly questions: readonly ActiveExamQuestion[];
}

export interface ExamReviewResponse {
  readonly session_id: string;
  readonly title: string;
  readonly session_type: string;
  readonly status: string;
  readonly submitted_at: string | null;
  readonly summary: {
    readonly total_questions: number;
    readonly answered_count: number;
    readonly unanswered_count: number;
    readonly correct_count: number;
    readonly incorrect_count: number;
    readonly raw_score: string;
    readonly max_score: string;
    readonly percentage_score: string;
    readonly score_disclaimer: string;
    readonly domain_breakdown: readonly {
      readonly domain_name: string;
      readonly total: number;
      readonly correct: number;
      readonly percentage: number;
    }[];
    readonly topic_breakdown: readonly {
      readonly topic_name: string;
      readonly total: number;
      readonly correct: number;
      readonly percentage: number;
    }[];
    readonly difficulty_breakdown?: readonly {
      readonly difficulty: string;
      readonly total: number;
      readonly correct: number;
      readonly percentage: number;
    }[];
    readonly weak_areas: readonly { readonly topic_name: string; readonly percentage: number }[];
    readonly revision_recommendations: readonly string[];
  };
  readonly questions: readonly {
    readonly session_question_id: string;
    readonly question_id: string;
    readonly display_order: number;
    readonly question_type: string;
    readonly difficulty: string;
    readonly scenario_text: string | null;
    readonly question_text: string;
    readonly selected_option_keys: readonly string[];
    readonly is_correct: boolean;
    readonly marks_awarded: string;
    readonly max_marks: string;
    readonly explanation: string;
    readonly options: readonly {
      readonly option_key: string;
      readonly option_text: string;
      readonly is_correct: boolean;
      readonly distractor_explanation: string;
    }[];
    readonly source_references?: readonly {
      readonly source_title: string;
      readonly source_url_or_path: string;
      readonly is_inferred: boolean;
    }[];
  }[];
}

export interface IncorrectQuestionItem {
  readonly id: string;
  readonly question_id: string;
  readonly certification_id: string;
  readonly certification_code?: string;
  readonly domain_id?: string | null;
  readonly topic_id: string | null;
  readonly topic_name?: string;
  readonly question_text: string;
  readonly scenario_text: string | null;
  readonly difficulty: string;
  readonly last_selected_keys: readonly string[];
  readonly correct_option_keys: readonly string[];
  readonly explanation: string;
  readonly options: readonly {
    readonly option_key: string;
    readonly option_text: string;
    readonly is_correct: boolean;
    readonly distractor_explanation: string;
  }[];
  readonly times_wrong: number;
  readonly times_retried_correctly: number;
  readonly is_resolved: boolean;
  readonly first_wrong_at?: string;
  readonly last_wrong_at: string;
  readonly resolved_at?: string | null;
}

export interface WeakTopicItem {
  readonly topic_id: string;
  readonly topic_name: string;
  readonly domain_id: string;
  readonly domain_code: string;
  readonly domain_name: string;
  readonly certification_id: string;
  readonly certification_code: string;
  readonly total_attempts: number;
  readonly correct_attempts: number;
  readonly incorrect_attempts: number;
  readonly accuracy_pct: number;
  readonly unresolved_incorrect_count: number;
  readonly last_practiced_at: string | null;
}

export interface RevisionSessionHistoryItem {
  readonly id: string;
  readonly exam_session_id: string;
  readonly certification_id: string;
  readonly certification_code: string;
  readonly revision_mode: "mode_a_original_errors" | "mode_b_fresh_on_mistakes";
  readonly title: string;
  readonly status: string;
  readonly source_question_count: number;
  readonly percentage_score: string | null;
  readonly correct_count: number;
  readonly total_questions: number;
  readonly created_at: string;
}

export interface UnresolvedWrittenItem {
  readonly submission_id: string;
  readonly written_question_id: string;
  readonly certification_id: string;
  readonly certification_code: string;
  readonly answer_format: string;
  readonly difficulty: string;
  readonly prompt_text: string;
  readonly user_answer: string;
  readonly expected_answer: string;
  readonly marks_awarded: string;
  readonly max_marks: string;
  readonly percentage_score: string;
  readonly evaluation_method: string;
  readonly missing_points: readonly string[];
  readonly explanation: string;
  readonly submitted_at: string;
}

export interface WrittenQuestionItem {
  readonly id: string;
  readonly certification_id: string;
  readonly domain_id?: string | null;
  readonly topic_id?: string | null;
  readonly answer_format: string;
  readonly grading_mode: string;
  readonly difficulty: Difficulty;
  readonly prompt_text: string;
  readonly exact_syntax_required: boolean;
  readonly max_marks: string;
  readonly required_concepts_count: number;
}

export interface WrittenEvaluationResponse {
  readonly submission_id: string;
  readonly written_question_id: string;
  readonly prompt_text: string;
  readonly user_answer: string;
  readonly expected_answer: string;
  readonly accepted_alternatives: readonly string[];
  readonly command_aliases: readonly string[];
  readonly evaluation_method: string;
  readonly is_correct: boolean;
  readonly marks_awarded: string;
  readonly max_marks: string;
  readonly percentage_score: string;
  readonly matched_rule: string;
  readonly explanation: string;
  readonly missing_points: readonly string[];
  readonly incorrect_statements: readonly string[];
  readonly improvement_suggestions: readonly string[];
  readonly rubric_breakdown: readonly {
    readonly criterion: string;
    readonly marks_awarded: number;
    readonly max_marks: number;
    readonly notes?: string;
  }[];
}

export interface WrittenSubmissionHistoryItem {
  readonly submission_id: string;
  readonly written_question_id: string;
  readonly certification_id: string | null;
  readonly certification_code: string;
  readonly answer_format: string;
  readonly difficulty: string;
  readonly prompt_text: string;
  readonly user_answer: string;
  readonly expected_answer: string;
  readonly accepted_alternatives: readonly string[];
  readonly is_correct: boolean;
  readonly marks_awarded: string;
  readonly max_marks: string;
  readonly percentage_score: string;
  readonly evaluation_method: string;
  readonly explanation: string;
  readonly missing_points: readonly string[];
  readonly incorrect_statements: readonly string[];
  readonly improvement_suggestions: readonly string[];
  readonly created_at: string;
}

export type GlobalSearchScope =
  | "all"
  | "notes"
  | "topics"
  | "resources"
  | "templates"
  | "questions";

export interface GlobalSearchHit {
  readonly type: "note" | "topic" | "resource" | "template" | "question";
  readonly id: string;
  readonly title: string;
  readonly snippet: string;
  readonly certification_id: string | null;
  readonly certification_code: string;
  readonly badge: string;
  readonly href: string;
  readonly updated_at: string;
}

export interface GlobalSearchResponse {
  readonly query: string;
  readonly scope: GlobalSearchScope;
  readonly total: number;
  readonly counts: {
    readonly notes: number;
    readonly topics: number;
    readonly resources: number;
    readonly templates: number;
    readonly questions: number;
  };
  readonly results: readonly GlobalSearchHit[];
}

-- CrackLab PostgreSQL Reference Schema (33 tables, generated from SQLAlchemy ORM)

CREATE TABLE certifications (
	code VARCHAR(16) NOT NULL, 
	title VARCHAR(200) NOT NULL, 
	level VARCHAR(24) NOT NULL, 
	description TEXT NOT NULL, 
	official_study_guide_url TEXT NOT NULL, 
	objectives_last_verified_at TIMESTAMP WITH TIME ZONE, 
	retirement_date DATE, 
	successor_notes TEXT, 
	is_active BOOLEAN NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_certifications PRIMARY KEY (id), 
	CONSTRAINT ck_certifications_cert_level_valid CHECK (level IN ('fundamentals', 'associate', 'expert', 'specialty'))
);
CREATE UNIQUE INDEX ix_certifications_code ON certifications (code);

CREATE TABLE exam_domains (
	certification_id UUID NOT NULL, 
	code VARCHAR(32) NOT NULL, 
	name VARCHAR(220) NOT NULL, 
	weight_min_pct SMALLINT NOT NULL, 
	weight_max_pct SMALLINT NOT NULL, 
	sort_order SMALLINT NOT NULL, 
	source_url TEXT NOT NULL, 
	last_verified_at TIMESTAMP WITH TIME ZONE, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_exam_domains PRIMARY KEY (id), 
	CONSTRAINT uq_exam_domains_cert_code UNIQUE (certification_id, code), 
	CONSTRAINT ck_exam_domains_exam_domain_weights_valid CHECK (weight_min_pct >= 0 AND weight_max_pct >= weight_min_pct AND weight_max_pct <= 100), 
	CONSTRAINT fk_exam_domains_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT
);
CREATE INDEX ix_exam_domains_cert_order ON exam_domains (certification_id, sort_order);

CREATE TABLE exam_topics (
	domain_id UUID NOT NULL, 
	slug VARCHAR(120) NOT NULL, 
	name VARCHAR(240) NOT NULL, 
	description TEXT NOT NULL, 
	sort_order SMALLINT NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_exam_topics PRIMARY KEY (id), 
	CONSTRAINT uq_exam_topics_domain_slug UNIQUE (domain_id, slug), 
	CONSTRAINT fk_exam_topics_domain_id_exam_domains FOREIGN KEY(domain_id) REFERENCES exam_domains (id) ON DELETE RESTRICT
);
CREATE INDEX ix_exam_topics_domain_order ON exam_topics (domain_id, sort_order);

CREATE TABLE resources (
	certification_id UUID, 
	domain_id UUID, 
	topic_label VARCHAR(200) NOT NULL, 
	title VARCHAR(260) NOT NULL, 
	description TEXT NOT NULL, 
	resource_type VARCHAR(32) NOT NULL, 
	source_url TEXT, 
	source_version VARCHAR(64) NOT NULL, 
	content_checksum VARCHAR(64) NOT NULL, 
	raw_text TEXT NOT NULL, 
	extracted_headings JSON NOT NULL, 
	processing_status VARCHAR(24) NOT NULL, 
	error_message TEXT, 
	retrieved_at TIMESTAMP WITH TIME ZONE, 
	last_verified_at TIMESTAMP WITH TIME ZONE, 
	source_updated_at TIMESTAMP WITH TIME ZONE, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_resources PRIMARY KEY (id), 
	CONSTRAINT ck_resources_resource_type_valid CHECK (resource_type IN ('pdf', 'docx', 'text', 'markdown', 'url', 'exam_template', 'microsoft_learn')), 
	CONSTRAINT ck_resources_resource_status_valid CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed')), 
	CONSTRAINT fk_resources_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE SET NULL, 
	CONSTRAINT fk_resources_domain_id_exam_domains FOREIGN KEY(domain_id) REFERENCES exam_domains (id) ON DELETE SET NULL, 
	CONSTRAINT uq_resources_content_checksum UNIQUE (content_checksum)
);
CREATE INDEX ix_resources_checksum ON resources (content_checksum);
CREATE INDEX ix_resources_cert_domain ON resources (certification_id, domain_id);

CREATE TABLE exam_subtopics (
	topic_id UUID NOT NULL, 
	slug VARCHAR(120) NOT NULL, 
	name VARCHAR(240) NOT NULL, 
	objective_summary TEXT NOT NULL, 
	sort_order SMALLINT NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_exam_subtopics PRIMARY KEY (id), 
	CONSTRAINT uq_exam_subtopics_topic_slug UNIQUE (topic_id, slug), 
	CONSTRAINT fk_exam_subtopics_topic_id_exam_topics FOREIGN KEY(topic_id) REFERENCES exam_topics (id) ON DELETE RESTRICT
);
CREATE INDEX ix_exam_subtopics_topic_order ON exam_subtopics (topic_id, sort_order);

CREATE TABLE exam_templates (
	certification_id UUID NOT NULL, 
	name VARCHAR(180) NOT NULL, 
	description TEXT NOT NULL, 
	source_resource_id UUID, 
	default_question_count SMALLINT NOT NULL, 
	duration_minutes SMALLINT NOT NULL, 
	default_difficulty VARCHAR(20) NOT NULL, 
	allowed_formats JSON NOT NULL, 
	analysis_profile JSON NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_exam_templates PRIMARY KEY (id), 
	CONSTRAINT fk_exam_templates_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_exam_templates_source_resource_id_resources FOREIGN KEY(source_resource_id) REFERENCES resources (id) ON DELETE SET NULL
);
CREATE INDEX ix_exam_templates_certification_id ON exam_templates (certification_id);

CREATE TABLE resource_chunks (
	resource_id UUID NOT NULL, 
	chunk_index INTEGER NOT NULL, 
	page_number INTEGER, 
	section_heading VARCHAR(260) NOT NULL, 
	heading_path VARCHAR(400) NOT NULL, 
	content_text TEXT NOT NULL, 
	token_estimate INTEGER NOT NULL, 
	has_code_or_table BOOLEAN NOT NULL, 
	chunk_checksum VARCHAR(64) NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_resource_chunks PRIMARY KEY (id), 
	CONSTRAINT uq_resource_chunks_idx UNIQUE (resource_id, chunk_index), 
	CONSTRAINT fk_resource_chunks_resource_id_resources FOREIGN KEY(resource_id) REFERENCES resources (id) ON DELETE CASCADE
);
CREATE INDEX ix_resource_chunks_resource_idx ON resource_chunks (resource_id, chunk_index);

CREATE TABLE resource_files (
	resource_id UUID NOT NULL, 
	original_filename VARCHAR(260) NOT NULL, 
	stored_path TEXT NOT NULL, 
	mime_type VARCHAR(120) NOT NULL, 
	file_size_bytes INTEGER NOT NULL, 
	file_checksum VARCHAR(64) NOT NULL, 
	page_count INTEGER, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_resource_files PRIMARY KEY (id), 
	CONSTRAINT fk_resource_files_resource_id_resources FOREIGN KEY(resource_id) REFERENCES resources (id) ON DELETE CASCADE
);
CREATE INDEX ix_resource_files_checksum ON resource_files (file_checksum);
CREATE INDEX ix_resource_files_resource_id ON resource_files (resource_id);

CREATE TABLE resource_processing_jobs (
	resource_id UUID NOT NULL, 
	job_type VARCHAR(40) NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	chunks_created INTEGER NOT NULL, 
	error_message TEXT, 
	started_at TIMESTAMP WITH TIME ZONE, 
	completed_at TIMESTAMP WITH TIME ZONE, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_resource_processing_jobs PRIMARY KEY (id), 
	CONSTRAINT ck_resource_processing_jobs_job_status_valid CHECK (status IN ('queued', 'running', 'completed', 'failed')), 
	CONSTRAINT fk_resource_processing_jobs_resource_id_resources FOREIGN KEY(resource_id) REFERENCES resources (id) ON DELETE CASCADE
);
CREATE INDEX ix_resource_processing_jobs_resource_id ON resource_processing_jobs (resource_id);

CREATE TABLE resource_sources (
	resource_id UUID NOT NULL, 
	source_title VARCHAR(260) NOT NULL, 
	source_locator TEXT NOT NULL, 
	source_priority VARCHAR(32) NOT NULL, 
	version_tag VARCHAR(64) NOT NULL, 
	last_checked_at TIMESTAMP WITH TIME ZONE, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_resource_sources PRIMARY KEY (id), 
	CONSTRAINT ck_resource_sources_resource_source_priority_valid CHECK (source_priority IN ('user_provided', 'microsoft_learn', 'official_skills_outline', 'azure_docs')), 
	CONSTRAINT fk_resource_sources_resource_id_resources FOREIGN KEY(resource_id) REFERENCES resources (id) ON DELETE CASCADE
);
CREATE INDEX ix_resource_sources_resource_id ON resource_sources (resource_id);

CREATE TABLE topic_performance (
	topic_id UUID NOT NULL, 
	total_attempts INTEGER NOT NULL, 
	correct_attempts INTEGER NOT NULL, 
	accuracy_pct NUMERIC(5, 2) NOT NULL, 
	last_practiced_at TIMESTAMP WITH TIME ZONE, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_topic_performance PRIMARY KEY (id), 
	CONSTRAINT uq_topic_performance_topic UNIQUE (topic_id), 
	CONSTRAINT fk_topic_performance_topic_id_exam_topics FOREIGN KEY(topic_id) REFERENCES exam_topics (id) ON DELETE CASCADE
);

CREATE TABLE written_questions (
	certification_id UUID NOT NULL, 
	domain_id UUID, 
	topic_id UUID, 
	answer_format VARCHAR(32) NOT NULL, 
	grading_mode VARCHAR(24) NOT NULL, 
	difficulty VARCHAR(20) NOT NULL, 
	prompt_text TEXT NOT NULL, 
	expected_answer TEXT NOT NULL, 
	accepted_alternatives JSON NOT NULL, 
	command_aliases JSON NOT NULL, 
	exact_syntax_required BOOLEAN NOT NULL, 
	explanation TEXT NOT NULL, 
	source_references JSON NOT NULL, 
	max_marks NUMERIC(6, 2) NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_written_questions PRIMARY KEY (id), 
	CONSTRAINT ck_written_questions_written_answer_format_valid CHECK (answer_format IN ('one_word', 'short_answer', 'command', 'command_purpose', 'command_output', 'definition', 'comparison', 'configuration', 'troubleshooting', 'scenario_explanation')), 
	CONSTRAINT ck_written_questions_written_grading_mode_valid CHECK (grading_mode IN ('deterministic', 'hybrid', 'ai_rubric')), 
	CONSTRAINT ck_written_questions_written_difficulty_valid CHECK (difficulty IN ('foundation', 'intermediate', 'advanced', 'expert', 'brutal')), 
	CONSTRAINT ck_written_questions_written_max_marks_positive CHECK (max_marks > 0), 
	CONSTRAINT fk_written_questions_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_written_questions_domain_id_exam_domains FOREIGN KEY(domain_id) REFERENCES exam_domains (id) ON DELETE SET NULL, 
	CONSTRAINT fk_written_questions_topic_id_exam_topics FOREIGN KEY(topic_id) REFERENCES exam_topics (id) ON DELETE SET NULL
);
CREATE INDEX ix_written_questions_cert_domain ON written_questions (certification_id, domain_id);

CREATE TABLE exam_sessions (
	certification_id UUID NOT NULL, 
	template_id UUID, 
	title VARCHAR(200) NOT NULL, 
	session_type VARCHAR(24) NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	duration_seconds INTEGER NOT NULL, 
	started_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	submitted_at TIMESTAMP WITH TIME ZONE, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_exam_sessions PRIMARY KEY (id), 
	CONSTRAINT ck_exam_sessions_exam_session_type_valid CHECK (session_type IN ('regular', 'revision_original', 'revision_fresh')), 
	CONSTRAINT ck_exam_sessions_exam_session_status_valid CHECK (status IN ('in_progress', 'submitted', 'timed_out', 'abandoned')), 
	CONSTRAINT fk_exam_sessions_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_exam_sessions_template_id_exam_templates FOREIGN KEY(template_id) REFERENCES exam_templates (id) ON DELETE SET NULL
);
CREATE INDEX ix_exam_sessions_cert_status ON exam_sessions (certification_id, status, started_at);

CREATE TABLE notes (
	certification_id UUID NOT NULL, 
	domain_id UUID, 
	topic_id UUID, 
	subtopic_id UUID, 
	slug VARCHAR(160) NOT NULL, 
	title VARCHAR(260) NOT NULL, 
	summary TEXT NOT NULL, 
	is_bookmarked BOOLEAN NOT NULL, 
	revision_status VARCHAR(24) NOT NULL, 
	source_references JSON NOT NULL, 
	generated_by_model VARCHAR(100), 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_notes PRIMARY KEY (id), 
	CONSTRAINT ck_notes_note_revision_status_valid CHECK (revision_status IN ('not_started', 'needs_revision', 'understood')), 
	CONSTRAINT fk_notes_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_notes_domain_id_exam_domains FOREIGN KEY(domain_id) REFERENCES exam_domains (id) ON DELETE SET NULL, 
	CONSTRAINT fk_notes_topic_id_exam_topics FOREIGN KEY(topic_id) REFERENCES exam_topics (id) ON DELETE SET NULL, 
	CONSTRAINT fk_notes_subtopic_id_exam_subtopics FOREIGN KEY(subtopic_id) REFERENCES exam_subtopics (id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX ix_notes_slug ON notes (slug);
CREATE INDEX ix_notes_cert_domain_topic ON notes (certification_id, domain_id, topic_id);

CREATE TABLE question_generation_batches (
	certification_id UUID NOT NULL, 
	domain_id UUID, 
	template_id UUID, 
	model_name VARCHAR(100) NOT NULL, 
	requested_count INTEGER NOT NULL, 
	approved_count INTEGER NOT NULL, 
	rejected_count INTEGER NOT NULL, 
	duplicate_rejected_count INTEGER NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	qc_summary JSON NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_question_generation_batches PRIMARY KEY (id), 
	CONSTRAINT ck_question_generation_batches_batch_status_valid CHECK (status IN ('running', 'completed', 'partial', 'failed')), 
	CONSTRAINT fk_question_generation_batches_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_question_generation_batches_domain_id_exam_domains FOREIGN KEY(domain_id) REFERENCES exam_domains (id) ON DELETE SET NULL, 
	CONSTRAINT fk_question_generation_batches_template_id_exam_templates FOREIGN KEY(template_id) REFERENCES exam_templates (id) ON DELETE SET NULL
);
CREATE INDEX ix_question_generation_batches_certification_id ON question_generation_batches (certification_id);

CREATE TABLE written_answer_rubrics (
	written_question_id UUID NOT NULL, 
	required_concepts JSON NOT NULL, 
	criteria JSON NOT NULL, 
	scoring_notes TEXT NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_written_answer_rubrics PRIMARY KEY (id), 
	CONSTRAINT uq_written_answer_rubrics_written_question_id UNIQUE (written_question_id), 
	CONSTRAINT fk_written_answer_rubrics_written_question_id_written_questions FOREIGN KEY(written_question_id) REFERENCES written_questions (id) ON DELETE CASCADE
);

CREATE TABLE written_submissions (
	written_question_id UUID NOT NULL, 
	user_answer TEXT NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_written_submissions PRIMARY KEY (id), 
	CONSTRAINT ck_written_submissions_written_sub_status_valid CHECK (status IN ('submitted', 'evaluated')), 
	CONSTRAINT fk_written_submissions_written_question_id_written_questions FOREIGN KEY(written_question_id) REFERENCES written_questions (id) ON DELETE RESTRICT
);
CREATE INDEX ix_written_submissions_written_question_id ON written_submissions (written_question_id);

CREATE TABLE exam_attempts (
	exam_session_id UUID NOT NULL, 
	attempt_number SMALLINT NOT NULL, 
	started_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	completed_at TIMESTAMP WITH TIME ZONE, 
	time_taken_seconds INTEGER NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_exam_attempts PRIMARY KEY (id), 
	CONSTRAINT fk_exam_attempts_exam_session_id_exam_sessions FOREIGN KEY(exam_session_id) REFERENCES exam_sessions (id) ON DELETE CASCADE
);
CREATE INDEX ix_exam_attempts_exam_session_id ON exam_attempts (exam_session_id);

CREATE TABLE exam_results (
	exam_session_id UUID NOT NULL, 
	total_questions INTEGER NOT NULL, 
	answered_count INTEGER NOT NULL, 
	unanswered_count INTEGER NOT NULL, 
	correct_count INTEGER NOT NULL, 
	incorrect_count INTEGER NOT NULL, 
	raw_score NUMERIC(8, 2) NOT NULL, 
	max_score NUMERIC(8, 2) NOT NULL, 
	percentage_score NUMERIC(5, 2) NOT NULL, 
	score_disclaimer VARCHAR(240) NOT NULL, 
	domain_breakdown JSON NOT NULL, 
	topic_breakdown JSON NOT NULL, 
	weak_areas JSON NOT NULL, 
	revision_recommendations JSON NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_exam_results PRIMARY KEY (id), 
	CONSTRAINT uq_exam_results_exam_session_id UNIQUE (exam_session_id), 
	CONSTRAINT fk_exam_results_exam_session_id_exam_sessions FOREIGN KEY(exam_session_id) REFERENCES exam_sessions (id) ON DELETE CASCADE
);

CREATE TABLE note_bookmarks (
	note_id UUID NOT NULL, 
	bookmark_note TEXT NOT NULL, 
	bookmarked_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_note_bookmarks PRIMARY KEY (id), 
	CONSTRAINT uq_note_bookmarks_note_id UNIQUE (note_id), 
	CONSTRAINT fk_note_bookmarks_note_id_notes FOREIGN KEY(note_id) REFERENCES notes (id) ON DELETE CASCADE
);
CREATE INDEX ix_note_bookmarks_note_id ON note_bookmarks (note_id);

CREATE TABLE note_revision_status (
	note_id UUID NOT NULL, 
	status VARCHAR(24) NOT NULL, 
	revision_count INTEGER NOT NULL, 
	last_reviewed_at TIMESTAMP WITH TIME ZONE, 
	notes_memo TEXT NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_note_revision_status PRIMARY KEY (id), 
	CONSTRAINT uq_note_revision_status_note_id UNIQUE (note_id), 
	CONSTRAINT ck_note_revision_status_note_revision_record_status_valid CHECK (status IN ('not_started', 'needs_revision', 'understood')), 
	CONSTRAINT fk_note_revision_status_note_id_notes FOREIGN KEY(note_id) REFERENCES notes (id) ON DELETE CASCADE
);
CREATE INDEX ix_note_revision_status_note_id ON note_revision_status (note_id);

CREATE TABLE note_sections (
	note_id UUID NOT NULL, 
	section_key VARCHAR(64) NOT NULL, 
	heading VARCHAR(180) NOT NULL, 
	content_markdown TEXT NOT NULL, 
	is_source_supported BOOLEAN NOT NULL, 
	grounding_type VARCHAR(32) NOT NULL, 
	source_notes TEXT NOT NULL, 
	missing_info_notes TEXT NOT NULL, 
	source_references JSON NOT NULL, 
	sort_order SMALLINT NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_note_sections PRIMARY KEY (id), 
	CONSTRAINT uq_note_sections_note_key UNIQUE (note_id, section_key), 
	CONSTRAINT ck_note_sections_note_section_grounding_valid CHECK (grounding_type IN ('directly_supported', 'additional_explanation', 'inference', 'needs_verification')), 
	CONSTRAINT fk_note_sections_note_id_notes FOREIGN KEY(note_id) REFERENCES notes (id) ON DELETE CASCADE
);
CREATE INDEX ix_note_sections_note_order ON note_sections (note_id, sort_order);

CREATE TABLE questions (
	certification_id UUID NOT NULL, 
	domain_id UUID, 
	topic_id UUID, 
	subtopic_id UUID, 
	generation_batch_id UUID, 
	question_type VARCHAR(32) NOT NULL, 
	difficulty VARCHAR(20) NOT NULL, 
	validation_status VARCHAR(24) NOT NULL, 
	scenario_text TEXT, 
	question_text TEXT NOT NULL, 
	normalized_text TEXT NOT NULL, 
	content_hash VARCHAR(64) NOT NULL, 
	token_fingerprint JSON NOT NULL, 
	explanation TEXT NOT NULL, 
	required_selections SMALLINT NOT NULL, 
	max_marks NUMERIC(6, 2) NOT NULL, 
	interaction_metadata JSON NOT NULL, 
	revision_number SMALLINT NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_questions PRIMARY KEY (id), 
	CONSTRAINT ck_questions_question_type_valid CHECK (question_type IN ('single_choice', 'multiple_choice', 'scenario', 'case_study', 'matching', 'ordering', 'build_list')), 
	CONSTRAINT ck_questions_question_difficulty_valid CHECK (difficulty IN ('foundation', 'intermediate', 'advanced', 'expert', 'brutal')), 
	CONSTRAINT ck_questions_question_validation_status_valid CHECK (validation_status IN ('draft', 'approved', 'rejected', 'needs_review')), 
	CONSTRAINT ck_questions_question_max_marks_positive CHECK (max_marks > 0), 
	CONSTRAINT fk_questions_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_questions_domain_id_exam_domains FOREIGN KEY(domain_id) REFERENCES exam_domains (id) ON DELETE SET NULL, 
	CONSTRAINT fk_questions_topic_id_exam_topics FOREIGN KEY(topic_id) REFERENCES exam_topics (id) ON DELETE SET NULL, 
	CONSTRAINT fk_questions_subtopic_id_exam_subtopics FOREIGN KEY(subtopic_id) REFERENCES exam_subtopics (id) ON DELETE SET NULL, 
	CONSTRAINT fk_questions_generation_batch_id_question_generation_batches FOREIGN KEY(generation_batch_id) REFERENCES question_generation_batches (id) ON DELETE SET NULL
);
CREATE INDEX ix_questions_content_hash ON questions (content_hash);
CREATE INDEX ix_questions_cert_domain_status ON questions (certification_id, domain_id, validation_status);

CREATE TABLE revision_exam_sessions (
	exam_session_id UUID NOT NULL, 
	certification_id UUID NOT NULL, 
	revision_mode VARCHAR(32) NOT NULL, 
	selection_criteria JSON NOT NULL, 
	source_incorrect_question_ids JSON NOT NULL, 
	previous_accuracy_pct NUMERIC(5, 2), 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_revision_exam_sessions PRIMARY KEY (id), 
	CONSTRAINT ck_revision_exam_sessions_revision_mode_valid CHECK (revision_mode IN ('mode_a_original_errors', 'mode_b_fresh_on_mistakes')), 
	CONSTRAINT uq_revision_exam_sessions_exam_session_id UNIQUE (exam_session_id), 
	CONSTRAINT fk_revision_exam_sessions_exam_session_id_exam_sessions FOREIGN KEY(exam_session_id) REFERENCES exam_sessions (id) ON DELETE CASCADE, 
	CONSTRAINT fk_revision_exam_sessions_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT
);
CREATE INDEX ix_revision_exam_sessions_certification_id ON revision_exam_sessions (certification_id);

CREATE TABLE written_evaluations (
	submission_id UUID NOT NULL, 
	evaluation_method VARCHAR(24) NOT NULL, 
	is_correct BOOLEAN NOT NULL, 
	marks_awarded NUMERIC(6, 2) NOT NULL, 
	max_marks NUMERIC(6, 2) NOT NULL, 
	percentage_score NUMERIC(5, 2) NOT NULL, 
	matched_rule VARCHAR(120) NOT NULL, 
	explanation TEXT NOT NULL, 
	missing_points JSON NOT NULL, 
	incorrect_statements JSON NOT NULL, 
	improvement_suggestions JSON NOT NULL, 
	rubric_breakdown JSON NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_written_evaluations PRIMARY KEY (id), 
	CONSTRAINT ck_written_evaluations_written_eval_method_valid CHECK (evaluation_method IN ('deterministic', 'ai_rubric')), 
	CONSTRAINT uq_written_evaluations_submission_id UNIQUE (submission_id), 
	CONSTRAINT fk_written_evaluations_submission_id_written_submissions FOREIGN KEY(submission_id) REFERENCES written_submissions (id) ON DELETE CASCADE
);

CREATE TABLE exam_session_questions (
	exam_session_id UUID NOT NULL, 
	question_id UUID NOT NULL, 
	display_order SMALLINT NOT NULL, 
	max_marks NUMERIC(6, 2) NOT NULL, 
	question_snapshot JSON NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_exam_session_questions PRIMARY KEY (id), 
	CONSTRAINT uq_session_q_order UNIQUE (exam_session_id, display_order), 
	CONSTRAINT uq_session_q_item UNIQUE (exam_session_id, question_id), 
	CONSTRAINT fk_exam_session_questions_exam_session_id_exam_sessions FOREIGN KEY(exam_session_id) REFERENCES exam_sessions (id) ON DELETE CASCADE, 
	CONSTRAINT fk_exam_session_questions_question_id_questions FOREIGN KEY(question_id) REFERENCES questions (id) ON DELETE RESTRICT
);
CREATE INDEX ix_exam_session_questions_question_id ON exam_session_questions (question_id);
CREATE INDEX ix_exam_session_questions_exam_session_id ON exam_session_questions (exam_session_id);

CREATE TABLE incorrect_question_records (
	question_id UUID NOT NULL, 
	certification_id UUID NOT NULL, 
	topic_id UUID, 
	last_selected_keys JSON NOT NULL, 
	correct_option_keys JSON NOT NULL, 
	times_wrong INTEGER NOT NULL, 
	times_retried_correctly INTEGER NOT NULL, 
	is_resolved BOOLEAN NOT NULL, 
	first_wrong_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	last_wrong_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	resolved_at TIMESTAMP WITH TIME ZONE, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_incorrect_question_records PRIMARY KEY (id), 
	CONSTRAINT uq_incorrect_record_question UNIQUE (question_id), 
	CONSTRAINT fk_incorrect_question_records_question_id_questions FOREIGN KEY(question_id) REFERENCES questions (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_incorrect_question_records_certification_id_certifications FOREIGN KEY(certification_id) REFERENCES certifications (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_incorrect_question_records_topic_id_exam_topics FOREIGN KEY(topic_id) REFERENCES exam_topics (id) ON DELETE SET NULL
);
CREATE INDEX ix_incorrect_question_records_certification_id ON incorrect_question_records (certification_id);
CREATE INDEX ix_incorrect_question_records_topic_id ON incorrect_question_records (topic_id);
CREATE INDEX ix_incorrect_records_resolved_wrong ON incorrect_question_records (is_resolved, times_wrong);

CREATE TABLE note_sources (
	note_id UUID NOT NULL, 
	note_section_id UUID, 
	resource_id UUID, 
	chunk_id UUID, 
	source_title VARCHAR(260) NOT NULL, 
	source_locator TEXT NOT NULL, 
	page_number INTEGER, 
	section_heading VARCHAR(260) NOT NULL, 
	excerpt TEXT NOT NULL, 
	support_type VARCHAR(32) NOT NULL, 
	external_url TEXT, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_note_sources PRIMARY KEY (id), 
	CONSTRAINT ck_note_sources_note_source_support_type_valid CHECK (support_type IN ('directly_supported', 'additional_explanation', 'inference', 'needs_verification', 'external_official_doc')), 
	CONSTRAINT fk_note_sources_note_id_notes FOREIGN KEY(note_id) REFERENCES notes (id) ON DELETE CASCADE, 
	CONSTRAINT fk_note_sources_note_section_id_note_sections FOREIGN KEY(note_section_id) REFERENCES note_sections (id) ON DELETE SET NULL, 
	CONSTRAINT fk_note_sources_resource_id_resources FOREIGN KEY(resource_id) REFERENCES resources (id) ON DELETE SET NULL, 
	CONSTRAINT fk_note_sources_chunk_id_resource_chunks FOREIGN KEY(chunk_id) REFERENCES resource_chunks (id) ON DELETE SET NULL
);
CREATE INDEX ix_note_sources_note_id ON note_sources (note_id);
CREATE INDEX ix_note_sources_resource_id ON note_sources (resource_id);

CREATE TABLE question_exposure_history (
	question_id UUID NOT NULL, 
	exam_session_id UUID NOT NULL, 
	exposed_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	was_correct BOOLEAN, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_question_exposure_history PRIMARY KEY (id), 
	CONSTRAINT uq_exposure_q_session UNIQUE (question_id, exam_session_id), 
	CONSTRAINT fk_question_exposure_history_question_id_questions FOREIGN KEY(question_id) REFERENCES questions (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_question_exposure_history_exam_session_id_exam_sessions FOREIGN KEY(exam_session_id) REFERENCES exam_sessions (id) ON DELETE CASCADE
);
CREATE INDEX ix_exposure_question_time ON question_exposure_history (question_id, exposed_at);

CREATE TABLE question_options (
	question_id UUID NOT NULL, 
	option_key VARCHAR(8) NOT NULL, 
	option_text TEXT NOT NULL, 
	is_correct BOOLEAN NOT NULL, 
	distractor_explanation TEXT NOT NULL, 
	sort_order SMALLINT NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_question_options PRIMARY KEY (id), 
	CONSTRAINT uq_question_options_q_key UNIQUE (question_id, option_key), 
	CONSTRAINT fk_question_options_question_id_questions FOREIGN KEY(question_id) REFERENCES questions (id) ON DELETE CASCADE
);
CREATE INDEX ix_question_options_q_order ON question_options (question_id, sort_order);

CREATE TABLE question_sources (
	question_id UUID NOT NULL, 
	resource_id UUID, 
	chunk_id UUID, 
	source_title VARCHAR(260) NOT NULL, 
	source_url_or_path TEXT NOT NULL, 
	source_quote TEXT NOT NULL, 
	is_inferred BOOLEAN NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_question_sources PRIMARY KEY (id), 
	CONSTRAINT fk_question_sources_question_id_questions FOREIGN KEY(question_id) REFERENCES questions (id) ON DELETE CASCADE, 
	CONSTRAINT fk_question_sources_resource_id_resources FOREIGN KEY(resource_id) REFERENCES resources (id) ON DELETE SET NULL, 
	CONSTRAINT fk_question_sources_chunk_id_resource_chunks FOREIGN KEY(chunk_id) REFERENCES resource_chunks (id) ON DELETE SET NULL
);
CREATE INDEX ix_question_sources_question_id ON question_sources (question_id);
CREATE INDEX ix_question_sources_resource_id ON question_sources (resource_id);

CREATE TABLE question_tags (
	question_id UUID NOT NULL, 
	tag VARCHAR(64) NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_question_tags PRIMARY KEY (id), 
	CONSTRAINT uq_question_tags_q_tag UNIQUE (question_id, tag), 
	CONSTRAINT fk_question_tags_question_id_questions FOREIGN KEY(question_id) REFERENCES questions (id) ON DELETE CASCADE
);
CREATE INDEX ix_question_tags_question_id ON question_tags (question_id);
CREATE INDEX ix_question_tags_tag ON question_tags (tag);

CREATE TABLE answer_attempts (
	exam_attempt_id UUID NOT NULL, 
	session_question_id UUID NOT NULL, 
	selected_option_keys JSON NOT NULL, 
	is_answered BOOLEAN NOT NULL, 
	is_flagged BOOLEAN NOT NULL, 
	is_correct BOOLEAN, 
	marks_awarded NUMERIC(6, 2), 
	time_spent_seconds INTEGER NOT NULL, 
	id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	CONSTRAINT pk_answer_attempts PRIMARY KEY (id), 
	CONSTRAINT uq_answer_attempt_q UNIQUE (exam_attempt_id, session_question_id), 
	CONSTRAINT fk_answer_attempts_exam_attempt_id_exam_attempts FOREIGN KEY(exam_attempt_id) REFERENCES exam_attempts (id) ON DELETE CASCADE, 
	CONSTRAINT fk_answer_attempts_session_question_id_exam_session_questions FOREIGN KEY(session_question_id) REFERENCES exam_session_questions (id) ON DELETE CASCADE
);
CREATE INDEX ix_answer_attempts_session_question_id ON answer_attempts (session_question_id);
CREATE INDEX ix_answer_attempts_exam_attempt_id ON answer_attempts (exam_attempt_id);

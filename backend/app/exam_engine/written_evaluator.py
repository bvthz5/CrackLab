"""Written Exam Lab: AI generation + deterministic short/command evaluator + AI rubric grader."""

from __future__ import annotations

import re
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.ollama_client import OllamaClient
from app.ai.prompts import WRITTEN_GENERATION_SYSTEM_PROMPT, WRITTEN_GRADING_SYSTEM_PROMPT
from app.core.exceptions import NotFoundError
from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.resources import Resource, ResourceChunk
from app.models.written import (
    WrittenAnswerRubric,
    WrittenEvaluation,
    WrittenQuestion,
    WrittenSubmission,
)


def normalize_short_answer(text: str, *, preserve_command_syntax: bool = False) -> str:
    """Normalize capitalization, whitespace, and harmless wrapping punctuation/backticks."""
    cleaned = text.strip().strip("`").strip()
    if preserve_command_syntax:
        return re.sub(r"\s+", " ", cleaned)
    cleaned = cleaned.lower()
    cleaned = re.sub(r"[.,;:!?]+$", "", cleaned).strip()
    cleaned = re.sub(r"[-_/]+", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned)


def evaluate_deterministic(
    question: WrittenQuestion,
    user_answer: str,
) -> dict[str, object] | None:
    """Evaluate one-word, short-answer, definition, and command responses deterministically.

    Returns an evaluation dictionary when deterministic grading resolves the answer,
    or None if the question requires AI rubric grading.
    """
    raw = user_answer.strip()
    preserve_syntax = question.exact_syntax_required

    norm_user = normalize_short_answer(raw, preserve_command_syntax=preserve_syntax)
    norm_expected = normalize_short_answer(
        question.expected_answer, preserve_command_syntax=preserve_syntax
    )
    norm_alts = [
        normalize_short_answer(a, preserve_command_syntax=preserve_syntax)
        for a in (question.accepted_alternatives or [])
        if a.strip()
    ]
    norm_aliases = [
        normalize_short_answer(a, preserve_command_syntax=preserve_syntax)
        for a in (question.command_aliases or [])
        if a.strip()
    ]

    if not norm_user:
        return {
            "evaluation_method": "deterministic",
            "is_correct": False,
            "marks_awarded": Decimal("0.00"),
            "max_marks": question.max_marks,
            "percentage_score": Decimal("0.00"),
            "matched_rule": "empty_answer",
            "explanation": question.explanation or f"Expected answer: {question.expected_answer}",
            "missing_points": [f"Expected: {question.expected_answer}"],
            "incorrect_statements": ["No answer submitted."],
            "improvement_suggestions": [
                "Provide a concise answer matching the expected concept or command."
            ],
            "rubric_breakdown": [],
        }

    matched_rule: str | None = None
    if norm_user == norm_expected:
        matched_rule = "exact_expected_match"
    elif norm_user in norm_alts:
        matched_rule = "accepted_alternative_match"
    elif norm_user in norm_aliases:
        matched_rule = "command_alias_match"
    elif (
        question.answer_format == "command"
        and not preserve_syntax
        and norm_user.split(" ")[0] == norm_expected
        and len(norm_expected.split(" ")) == 1
    ):
        # e.g., user typed `ss -tulnp` when expected base command was `ss`
        matched_rule = "command_with_flags_match"

    if matched_rule is not None:
        return {
            "evaluation_method": "deterministic",
            "is_correct": True,
            "marks_awarded": question.max_marks,
            "max_marks": question.max_marks,
            "percentage_score": Decimal("100.00"),
            "matched_rule": matched_rule,
            "explanation": question.explanation or f"Correct! Expected: {question.expected_answer}",
            "missing_points": [],
            "incorrect_statements": [],
            "improvement_suggestions": [],
            "rubric_breakdown": [
                {
                    "criterion": "Exact / Normalized Technical Accuracy",
                    "marks_awarded": float(question.max_marks),
                    "max_marks": float(question.max_marks),
                    "notes": f"Matched rule: {matched_rule}",
                }
            ],
        }

    # For strictly deterministic questions, return clear mismatch immediately without calling LLM
    if question.grading_mode == "deterministic":
        return {
            "evaluation_method": "deterministic",
            "is_correct": False,
            "marks_awarded": Decimal("0.00"),
            "max_marks": question.max_marks,
            "percentage_score": Decimal("0.00"),
            "matched_rule": "mismatch",
            "explanation": question.explanation or f"Expected answer: {question.expected_answer}",
            "missing_points": [f"Expected answer: {question.expected_answer}"],
            "incorrect_statements": [
                f"Submitted '{raw}' did not match expected answer or accepted aliases."
            ],
            "improvement_suggestions": [
                f"Review exact syntax/terminology: '{question.expected_answer}'."
            ],
            "rubric_breakdown": [
                {
                    "criterion": "Exact / Normalized Technical Accuracy",
                    "marks_awarded": 0.0,
                    "max_marks": float(question.max_marks),
                    "notes": "Did not match expected answer, accepted alternatives, or command aliases.",
                }
            ],
        }

    # Hybrid / ai_rubric non-exact descriptive response falls through to AI rubric grader
    return None


class AIRubricCriterionScore(BaseModel):
    criterion: str
    marks_awarded: float = Field(ge=0)
    max_marks: float = Field(gt=0)
    notes: str = ""


class AIWrittenGradePayload(BaseModel):
    is_correct: bool
    marks_awarded: float = Field(ge=0)
    explanation: str
    missing_points: list[str] = Field(default_factory=list)
    incorrect_statements: list[str] = Field(default_factory=list)
    improvement_suggestions: list[str] = Field(default_factory=list)
    rubric_breakdown: list[AIRubricCriterionScore] = Field(default_factory=list)


def submit_and_evaluate_written_answer(
    db: Session,
    *,
    written_question_id: UUID,
    user_answer: str,
    ai_client: OllamaClient | None = None,
) -> tuple[WrittenSubmission, WrittenEvaluation]:
    """Persist written submission and evaluate via deterministic engine or local Ollama rubric."""
    question = db.get(WrittenQuestion, written_question_id)
    if question is None:
        raise NotFoundError(
            code="WRITTEN_QUESTION_NOT_FOUND", message="Written question not found."
        )

    submission = WrittenSubmission(
        written_question_id=question.id,
        user_answer=user_answer,
        status="submitted",
    )
    db.add(submission)
    db.flush()

    det = evaluate_deterministic(question, user_answer)
    if det is not None:
        evaluation = WrittenEvaluation(
            submission_id=submission.id,
            evaluation_method="deterministic",
            is_correct=bool(det["is_correct"]),
            marks_awarded=det["marks_awarded"],  # type: ignore[arg-type]
            max_marks=question.max_marks,
            percentage_score=det["percentage_score"],  # type: ignore[arg-type]
            matched_rule=str(det["matched_rule"]),
            explanation=str(det["explanation"]),
            missing_points=list(det["missing_points"]),  # type: ignore[arg-type]
            incorrect_statements=list(det["incorrect_statements"]),  # type: ignore[arg-type]
            improvement_suggestions=list(det["improvement_suggestions"]),  # type: ignore[arg-type]
            rubric_breakdown=list(det["rubric_breakdown"]),  # type: ignore[arg-type]
        )
    else:
        rubric = question.rubric
        client = ai_client or OllamaClient()
        prompt = f"""Grade this written technical exam answer strictly against the rubric.

QUESTION ({question.answer_format}, max_marks={question.max_marks}):
{question.prompt_text}

EXPECTED ANSWER:
{question.expected_answer}

ACCEPTED ALTERNATIVES: {question.accepted_alternatives}
REQUIRED CONCEPTS: {rubric.required_concepts if rubric else []}
RUBRIC CRITERIA: {rubric.criteria if rubric else []}
SCORING NOTES: {rubric.scoring_notes if rubric else ""}

USER ANSWER:
{user_answer}

Award marks between 0 and {float(question.max_marks)}."""

        graded = client.generate_structured(
            system_prompt=WRITTEN_GRADING_SYSTEM_PROMPT,
            user_prompt=prompt,
            response_model=AIWrittenGradePayload,
            temperature=0.1,
        )
        awarded = min(
            question.max_marks,
            max(Decimal("0.00"), Decimal(str(round(graded.marks_awarded, 2)))),
        )
        pct = (
            ((awarded / question.max_marks) * Decimal("100")).quantize(Decimal("0.01"))
            if question.max_marks > 0
            else Decimal("0.00")
        )
        evaluation = WrittenEvaluation(
            submission_id=submission.id,
            evaluation_method="ai_rubric",
            is_correct=graded.is_correct or pct >= Decimal("70.00"),
            marks_awarded=awarded,
            max_marks=question.max_marks,
            percentage_score=pct,
            matched_rule=f"ai_rubric:{client.model}",
            explanation=graded.explanation,
            missing_points=graded.missing_points,
            incorrect_statements=graded.incorrect_statements,
            improvement_suggestions=graded.improvement_suggestions,
            rubric_breakdown=[c.model_dump() for c in graded.rubric_breakdown],
        )

    submission.status = "evaluated"
    db.add(evaluation)
    db.commit()
    db.refresh(submission)
    db.refresh(evaluation)
    return submission, evaluation


class GeneratedWrittenQuestionItem(BaseModel):
    answer_format: str = "short_answer"
    grading_mode: str = "deterministic"
    difficulty: str = "expert"
    prompt_text: str = Field(min_length=10)
    expected_answer: str = Field(min_length=1)
    accepted_alternatives: list[str] = Field(default_factory=list)
    command_aliases: list[str] = Field(default_factory=list)
    exact_syntax_required: bool = False
    explanation: str = Field(min_length=15)
    max_marks: float = Field(default=2.0, gt=0)
    required_concepts: list[str] = Field(default_factory=list)
    scoring_notes: str = ""


class GeneratedWrittenBatch(BaseModel):
    questions: list[GeneratedWrittenQuestionItem] = Field(min_length=1)


def generate_written_questions(
    db: Session,
    *,
    certification_id: UUID,
    count: int = 5,
    difficulty: str = "expert",
    domain_id: UUID | None = None,
    topic_id: UUID | None = None,
    answer_formats: list[str] | None = None,
    ai_client: OllamaClient | None = None,
) -> list[WrittenQuestion]:
    """Generate source-grounded written technical questions using local Ollama."""
    cert = db.get(Certification, certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")
    domain = db.get(ExamDomain, domain_id) if domain_id else None
    topic = db.get(ExamTopic, topic_id) if topic_id else None

    chunk_rows = list(
        db.execute(
            select(ResourceChunk, Resource)
            .join(Resource, ResourceChunk.resource_id == Resource.id)
            .where(
                Resource.certification_id == certification_id,
                Resource.processing_status == "completed",
            )
            .limit(8)
        ).all()
    )
    context_text = "\n\n".join(
        f"[SOURCE: {res.title} | {chunk.heading_path}]\n{chunk.content_text}"
        for chunk, res in chunk_rows
    )
    source_refs = [
        {"title": res.title, "locator": res.source_url or res.title} for _, res in chunk_rows[:4]
    ]

    formats = answer_formats or [
        "one_word",
        "short_answer",
        "command",
        "definition",
        "troubleshooting",
        "scenario_explanation",
    ]
    prompt = f"""Generate {count} original technical written questions for {cert.code} ({cert.title}).
Domain: {domain.name if domain else "General"}
Topic: {topic.name if topic else "Core Azure administration/architecture"}
Difficulty: {difficulty}
Allowed answer_format values: {", ".join(formats)}
Use grading_mode='deterministic' for one_word, short_answer, command, and definition questions (with clear accepted_alternatives and command_aliases).
Use grading_mode='ai_rubric' or 'hybrid' for troubleshooting, comparison, configuration, and scenario_explanation questions (with required_concepts).

STUDY SOURCES:
{context_text or "Use verified official Microsoft Learn objectives for this certification."}"""

    client = ai_client or OllamaClient()
    payload = client.generate_structured(
        system_prompt=WRITTEN_GENERATION_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_model=GeneratedWrittenBatch,
    )

    valid_formats = {
        "one_word",
        "short_answer",
        "command",
        "command_purpose",
        "command_output",
        "definition",
        "comparison",
        "configuration",
        "troubleshooting",
        "scenario_explanation",
    }
    valid_modes = {"deterministic", "hybrid", "ai_rubric"}
    valid_diffs = {"foundation", "intermediate", "advanced", "expert", "brutal"}

    created: list[WrittenQuestion] = []
    for item in payload.questions:
        wq = WrittenQuestion(
            certification_id=certification_id,
            domain_id=domain_id,
            topic_id=topic_id,
            answer_format=item.answer_format
            if item.answer_format in valid_formats
            else "short_answer",
            grading_mode=item.grading_mode if item.grading_mode in valid_modes else "deterministic",
            difficulty=item.difficulty if item.difficulty in valid_diffs else difficulty,
            prompt_text=item.prompt_text.strip(),
            expected_answer=item.expected_answer.strip(),
            accepted_alternatives=[a.strip() for a in item.accepted_alternatives if a.strip()],
            command_aliases=[a.strip() for a in item.command_aliases if a.strip()],
            exact_syntax_required=item.exact_syntax_required,
            explanation=item.explanation.strip(),
            source_references=source_refs,
            max_marks=Decimal(str(round(item.max_marks, 2))),
        )
        wq.rubric = WrittenAnswerRubric(
            required_concepts=item.required_concepts,
            criteria=[
                {
                    "dimension": "technical_correctness",
                    "max_marks": round(item.max_marks * 0.5, 2),
                },
                {
                    "dimension": "completeness_and_concepts",
                    "max_marks": round(item.max_marks * 0.5, 2),
                },
            ],
            scoring_notes=item.scoring_notes,
        )
        db.add(wq)
        created.append(wq)

    db.commit()
    for q in created:
        db.refresh(q)
    return created

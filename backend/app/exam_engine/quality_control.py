"""Internal Quality Control gate run before any MCQ is approved for examinations."""

from __future__ import annotations

import re
from typing import Any

VALID_QUESTION_TYPES = frozenset(
    {
        "single_choice",
        "multiple_choice",
        "scenario",
        "case_study",
        "matching",
        "ordering",
        "build_list",
    }
)
VALID_DIFFICULTIES = frozenset({"foundation", "intermediate", "advanced", "expert", "brutal"})


def _norm_opt(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())


def validate_mcq_candidate(
    candidate: dict[str, Any],
    *,
    allowed_formats: list[str] | None = None,
) -> tuple[bool, list[str]]:
    """Validate structural integrity, unambiguous answer counts, options, and explanations."""
    errors: list[str] = []

    q_type = str(candidate.get("question_type", ""))
    difficulty = str(candidate.get("difficulty", ""))
    question_text = str(candidate.get("question_text", "")).strip()
    explanation = str(candidate.get("explanation", "")).strip()
    options = candidate.get("options") or []
    required_selections = int(candidate.get("required_selections", 1) or 1)

    if q_type not in VALID_QUESTION_TYPES:
        errors.append(f"Unsupported question_type '{q_type}'.")
    if allowed_formats and q_type not in allowed_formats:
        errors.append(f"question_type '{q_type}' is not enabled on the selected exam template.")
    if difficulty not in VALID_DIFFICULTIES:
        errors.append(f"Invalid difficulty '{difficulty}'.")
    if len(question_text) < 15:
        errors.append("question_text is too short to form a valid exam question.")
    if len(explanation) < 20:
        errors.append("explanation must provide a substantive technical justification.")
    if not isinstance(options, list) or len(options) < 3:
        errors.append("At least 3 distinct options are required.")
        return False, errors

    seen_keys: set[str] = set()
    seen_texts: set[str] = set()
    correct_count = 0

    for opt in options:
        key = str(opt.get("option_key", "")).strip().upper()
        text = str(opt.get("option_text", "")).strip()
        rationale = str(opt.get("distractor_explanation", "")).strip()
        is_correct = bool(opt.get("is_correct", False))

        if not key or key in seen_keys:
            errors.append(f"Missing or duplicate option_key '{key}'.")
        seen_keys.add(key)

        norm_text = _norm_opt(text)
        if not norm_text:
            errors.append(f"Option '{key}' has empty option_text.")
        elif norm_text in seen_texts:
            errors.append(f"Duplicate option text detected at option '{key}'.")
        seen_texts.add(norm_text)

        if len(rationale) < 8:
            errors.append(f"Option '{key}' must include a distractor_explanation.")

        if is_correct:
            correct_count += 1

    if q_type in ("single_choice", "scenario", "case_study"):
        if correct_count != 1:
            errors.append(
                f"Single-answer format '{q_type}' requires exactly 1 correct option, found {correct_count}."
            )
    elif q_type == "multiple_choice":
        if correct_count < 2:
            errors.append(
                f"multiple_choice requires at least 2 correct options, found {correct_count}."
            )
        if required_selections != correct_count:
            errors.append(
                f"required_selections ({required_selections}) must match correct option count ({correct_count})."
            )
    elif correct_count < 1:
        errors.append(f"Format '{q_type}' requires at least 1 marked correct answer/sequence.")

    return len(errors) == 0, errors

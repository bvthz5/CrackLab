"""Structured JSON extraction, controlled syntax repair, and Pydantic validation.

Guarantees:
- Never invents missing answers or fabricates content.
- Strips Qwen3 <think> blocks and markdown code fences safely.
- Performs only controlled syntactic repair (trailing commas, smart quotes, balanced slice).
- Logs every validation failure and rejects malformed payloads so invalid questions are never saved.
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel, ValidationError

logger = logging.getLogger("cracklab.ai.validator")

THINK_TAG_RE = re.compile(r"<think>.*?</think>", flags=re.DOTALL | re.IGNORECASE)
UNCLOSED_THINK_RE = re.compile(r"<think>.*$", flags=re.DOTALL | re.IGNORECASE)
JSON_FENCE_RE = re.compile(r"```(?:json)?\s*([\s\S]*?)\s*```", flags=re.IGNORECASE)
TRAILING_COMMA_RE = re.compile(r",(\s*[}\]])")
CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


class AIValidationError(ValueError):
    """Raised when an AI output fails JSON parsing or Pydantic schema validation."""

    def __init__(
        self,
        message: str,
        *,
        raw_preview: str = "",
        validation_errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.raw_preview = raw_preview[:500]
        self.validation_errors = validation_errors or []


@dataclass(slots=True)
class ValidationOutcome[T: BaseModel]:
    """Validated Pydantic model plus telemetry about whether syntactic repair was needed."""

    data: T
    repair_applied: bool = False
    repair_steps: list[str] = field(default_factory=list)
    raw_json_text: str = ""


def strip_thinking_blocks(raw_content: str) -> str:
    """Remove Qwen3 <think>...</think> reasoning tags without modifying JSON body text."""
    cleaned = THINK_TAG_RE.sub("", raw_content)
    if "<think>" in cleaned.lower():
        cleaned = UNCLOSED_THINK_RE.sub("", cleaned)
    return cleaned.strip()


def _extract_balanced_json_slice(text: str) -> str | None:
    """Extract the first balanced top-level JSON object or array, respecting string escaping."""
    start_idx = -1
    open_char = ""
    for idx, ch in enumerate(text):
        if ch in ("{", "["):
            start_idx = idx
            open_char = ch
            break
    if start_idx == -1:
        return None

    close_char = "}" if open_char == "{" else "]"
    depth = 0
    in_string = False
    escaped = False

    for idx in range(start_idx, len(text)):
        ch = text[idx]
        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
            continue

        if ch == '"':
            in_string = True
        elif ch == open_char:
            depth += 1
        elif ch == close_char:
            depth -= 1
            if depth == 0:
                return text[start_idx : idx + 1]

    return text[start_idx:]


def extract_json_text(raw_content: str) -> str:
    """Extract the cleanest JSON candidate string from raw model output."""
    cleaned = strip_thinking_blocks(raw_content)

    fence_matches = JSON_FENCE_RE.findall(cleaned)
    for block in fence_matches:
        candidate = block.strip()
        if candidate.startswith(("{", "[")):
            return candidate

    balanced = _extract_balanced_json_slice(cleaned)
    if balanced is not None:
        return balanced.strip()

    first_brace = cleaned.find("{")
    last_brace = cleaned.rfind("}")
    if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
        return cleaned[first_brace : last_brace + 1]
    return cleaned


def repair_json_text(candidate: str) -> tuple[str, list[str]]:
    """Apply strictly bounded, non-destructive syntax repairs to near-valid JSON."""
    steps: list[str] = []
    repaired = candidate.lstrip("\ufeff").strip()

    # 1. Strip non-printable ASCII control characters
    no_ctrl = CONTROL_CHAR_RE.sub("", repaired)
    if no_ctrl != repaired:
        repaired = no_ctrl
        steps.append("removed_control_characters")

    # 2. Normalize curly/smart double quotes if standard JSON failed
    if any(q in repaired for q in ("\u201c", "\u201d")):
        repaired = repaired.replace("\u201c", '"').replace("\u201d", '"')
        steps.append("normalized_smart_quotes")

    # 3. Remove trailing commas before closing braces or brackets
    no_trailing = TRAILING_COMMA_RE.sub(r"\1", repaired)
    if no_trailing != repaired:
        repaired = no_trailing
        steps.append("removed_trailing_commas")

    # 4. Extract balanced slice if trailing commentary remained
    balanced = _extract_balanced_json_slice(repaired)
    if balanced and balanced != repaired:
        repaired = balanced
        steps.append("trimmed_surrounding_prose")

    # 5. Close missing outer closing braces/brackets ONLY if unbalanced at the end and not mid-string
    stack: list[str] = []
    in_string = False
    escaped = False
    for ch in repaired:
        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch == "{":
            stack.append("}")
        elif ch == "[":
            stack.append("]")
        elif ch in ("}", "]") and stack and stack[-1] == ch:
            stack.pop()

    if stack and not in_string:
        trimmed = repaired.rstrip()
        if trimmed.endswith(","):
            trimmed = trimmed[:-1]
        repaired = trimmed + "".join(reversed(stack))
        steps.append("closed_unbalanced_delimiters")

    return repaired, steps


def parse_json_payload(raw_content: str) -> tuple[Any, bool, list[str], str]:
    """Parse raw model output into Python JSON objects using extraction + controlled repair."""
    if not raw_content or not raw_content.strip():
        raise AIValidationError("Ollama returned an empty response body.")

    candidate = extract_json_text(raw_content)
    try:
        return json.loads(candidate), False, [], candidate
    except json.JSONDecodeError as initial_err:
        repaired, steps = repair_json_text(candidate)
        if steps:
            try:
                parsed = json.loads(repaired)
                logger.info(
                    "Repaired malformed JSON from local model",
                    extra={"extra_fields": {"repair_steps": steps}},
                )
                return parsed, True, steps, repaired
            except json.JSONDecodeError as repair_err:
                logger.error(
                    "Controlled JSON repair failed",
                    extra={
                        "extra_fields": {
                            "initial_error": str(initial_err),
                            "repair_error": str(repair_err),
                            "repair_steps": steps,
                        }
                    },
                )
                raise AIValidationError(
                    f"Model returned invalid JSON that could not be repaired: {repair_err}",
                    raw_preview=raw_content,
                ) from repair_err

        logger.error(
            "Model returned unparseable JSON",
            extra={"extra_fields": {"error": str(initial_err)}},
        )
        raise AIValidationError(
            f"Model returned invalid JSON: {initial_err}",
            raw_preview=raw_content,
        ) from initial_err


def validate_json_object(
    raw_content: str,
    *,
    required_keys: list[str] | None = None,
) -> tuple[dict[str, Any], bool, list[str]]:
    """Validate that raw model output decodes into a JSON object (optionally checking required keys)."""
    parsed, repair_applied, repair_steps, _ = parse_json_payload(raw_content)
    if not isinstance(parsed, dict):
        raise AIValidationError(
            f"Expected a JSON object, but model returned {type(parsed).__name__}.",
            raw_preview=raw_content,
        )
    if required_keys:
        missing = [k for k in required_keys if k not in parsed]
        if missing:
            raise AIValidationError(
                f"JSON object missing required keys: {', '.join(missing)}",
                raw_preview=raw_content,
                validation_errors=[
                    {"field": key, "issue": "missing required key"} for key in missing
                ],
            )
    return parsed, repair_applied, repair_steps


def parse_and_validate_json[T: BaseModel](
    raw_content: str,
    response_model: type[T],
) -> ValidationOutcome[T]:
    """Extract, optionally repair, and strictly validate AI output against a Pydantic model."""
    parsed, repair_applied, repair_steps, json_text = parse_json_payload(raw_content)
    try:
        validated = response_model.model_validate(parsed)
    except ValidationError as exc:
        err_details = [
            {"field": ".".join(str(loc) for loc in err["loc"]), "issue": err["msg"]}
            for err in exc.errors()
        ]
        logger.error(
            "AI JSON failed Pydantic schema validation",
            extra={
                "extra_fields": {
                    "schema": response_model.__name__,
                    "error_count": len(err_details),
                    "errors": err_details[:5],
                }
            },
        )
        raise AIValidationError(
            f"AI response failed {response_model.__name__} schema validation: {exc.errors()[0]['msg']}",
            raw_preview=raw_content,
            validation_errors=err_details,
        ) from exc

    return ValidationOutcome(
        data=validated,
        repair_applied=repair_applied,
        repair_steps=repair_steps,
        raw_json_text=json_text,
    )

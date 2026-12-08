"""Canonical 20-section taxonomy, Pydantic schemas, and grounding validation for Notes generation."""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

GroundingType = Literal[
    "directly_supported",
    "additional_explanation",
    "inference",
    "needs_verification",
]

CANONICAL_NOTE_SECTIONS: list[tuple[str, str]] = [
    ("introduction", "Introduction"),
    ("definition", "Definition"),
    ("purpose", "Purpose"),
    ("why_needed", "Why It Is Needed"),
    ("how_it_works", "How It Works"),
    ("architecture", "Architecture"),
    ("components", "Components"),
    ("important_features", "Important Features"),
    ("step_by_step_workflow", "Step-by-Step Workflow"),
    ("practical_examples", "Practical Examples"),
    ("azure_cli_commands", "Azure CLI Commands"),
    ("powershell_commands", "PowerShell Commands"),
    ("configuration_examples", "Configuration Examples"),
    ("advantages_and_limitations", "Advantages and Limitations"),
    ("differences_from_related_services", "Differences from Related Services"),
    ("common_mistakes", "Common Mistakes"),
    ("troubleshooting", "Troubleshooting"),
    ("security_considerations", "Security Considerations"),
    ("exam_key_points", "Exam-Focused Important Points"),
    ("quick_revision_summary", "Quick Revision Summary"),
]

CANONICAL_SECTION_MAP: dict[str, str] = dict(CANONICAL_NOTE_SECTIONS)
CANONICAL_ORDER_INDEX: dict[str, int] = {
    key: idx for idx, (key, _) in enumerate(CANONICAL_NOTE_SECTIONS, start=1)
}

SHALLOW_PLACEHOLDERS = frozenset(
    {
        "n/a",
        "none",
        "none provided",
        "not applicable",
        "not mentioned",
        "not available",
        "no information",
        "no information provided",
        "tbd",
        "todo",
    }
)


def normalize_section_key(raw_key: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", raw_key.strip().lower()).strip("_")
    aliases = {
        "concept_explanation": "introduction",
        "why_used": "why_needed",
        "why_it_is_used": "why_needed",
        "why_it_is_needed": "why_needed",
        "step_by_step_workflows": "step_by_step_workflow",
        "important_differences": "differences_from_related_services",
        "related_concepts": "differences_from_related_services",
        "exam_focused_important_points": "exam_key_points",
        "exam_focused_key_points": "exam_key_points",
    }
    return aliases.get(cleaned, cleaned)[:64] or "introduction"


def is_shallow_or_empty_content(markdown_text: str) -> bool:
    """Detect empty or placeholder filler sections that should be skipped instead of saved."""
    cleaned = re.sub(r"[#*_`>-]+", " ", markdown_text).strip().lower()
    cleaned = re.sub(r"\s+", " ", cleaned)
    if len(cleaned) < 25:
        return True
    if cleaned in SHALLOW_PLACEHOLDERS:
        return True
    return bool(
        cleaned.startswith(("not mentioned in the source", "no information in the provided"))
    )


class SourceAnalysisPayload(BaseModel):
    """Step 1 AI analysis output deciding title, summary, supported sections, and gaps."""

    title: str = Field(min_length=3, max_length=240)
    summary: str = Field(min_length=20, max_length=1500)
    key_concepts: list[str] = Field(min_length=1, max_length=15)
    supported_section_keys: list[str] = Field(min_length=3, max_length=20)
    missing_information: list[str] = Field(default_factory=list)

    @field_validator("supported_section_keys")
    @classmethod
    def normalize_keys(cls, keys: list[str]) -> list[str]:
        normalized: list[str] = []
        seen: set[str] = set()
        for key in keys:
            k = normalize_section_key(key)
            if k in CANONICAL_SECTION_MAP and k not in seen:
                seen.add(k)
                normalized.append(k)
        # Always include core baseline sections if model returned non-standard keys
        if len(normalized) < 3:
            for fallback in (
                "introduction",
                "how_it_works",
                "exam_key_points",
                "quick_revision_summary",
            ):
                if fallback not in seen:
                    seen.add(fallback)
                    normalized.append(fallback)
        return normalized


class GeneratedNoteSectionDraft(BaseModel):
    """Validated AI-generated note section with strict grounding classification and source citations."""

    section_key: str = Field(min_length=2, max_length=64)
    heading: str = Field(min_length=2, max_length=180)
    content_markdown: str = Field(min_length=20)
    grounding_type: GroundingType = "directly_supported"
    is_source_supported: bool = True
    cited_chunk_refs: list[str] = Field(default_factory=list)
    source_notes: str = ""
    missing_info_notes: str = ""

    @field_validator("section_key")
    @classmethod
    def clean_key(cls, value: str) -> str:
        return normalize_section_key(value)


class GeneratedSectionBatchPayload(BaseModel):
    """Validated batch of 1–6 sections returned by one local Ollama call."""

    sections: list[GeneratedNoteSectionDraft] = Field(min_length=1)


# Backward-compatible schemas used by existing tests
class GeneratedNoteSection(BaseModel):
    section_key: str
    heading: str
    content_markdown: str = Field(min_length=20)
    is_source_supported: bool = True
    grounding_type: GroundingType = "directly_supported"
    source_notes: str = ""
    missing_info_notes: str = ""
    cited_chunk_refs: list[str] = Field(default_factory=list)


class GeneratedNotePayload(BaseModel):
    title: str = Field(min_length=4)
    summary: str = Field(min_length=20)
    sections: list[GeneratedNoteSection] = Field(min_length=3)


def validate_and_filter_generated_sections(
    sections: list[GeneratedNoteSectionDraft],
    *,
    has_user_sources: bool,
) -> list[GeneratedNoteSectionDraft]:
    """Filter out shallow/placeholder sections and enforce strict grounding consistency."""
    valid: list[GeneratedNoteSectionDraft] = []
    seen_keys: set[str] = set()

    for sec in sections:
        if is_shallow_or_empty_content(sec.content_markdown):
            continue
        key = normalize_section_key(sec.section_key)
        if key in seen_keys:
            continue
        seen_keys.add(key)

        grounding = sec.grounding_type
        is_supported = sec.is_source_supported
        if not has_user_sources:
            is_supported = False
            if grounding == "directly_supported":
                grounding = "needs_verification"
        elif grounding != "directly_supported":
            is_supported = False
        else:
            is_supported = True

        heading = sec.heading.strip() or CANONICAL_SECTION_MAP.get(
            key, key.replace("_", " ").title()
        )
        valid.append(
            GeneratedNoteSectionDraft(
                section_key=key,
                heading=heading[:180],
                content_markdown=sec.content_markdown.strip(),
                grounding_type=grounding,
                is_source_supported=is_supported,
                cited_chunk_refs=sec.cited_chunk_refs,
                source_notes=sec.source_notes.strip(),
                missing_info_notes=sec.missing_info_notes.strip(),
            )
        )

    valid.sort(key=lambda s: CANONICAL_ORDER_INDEX.get(s.section_key, 999))
    return valid

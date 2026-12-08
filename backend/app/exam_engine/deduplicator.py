"""Question non-repetition, exact/normalized hashing, cosine similarity, and exposure tracking."""

from __future__ import annotations

import hashlib
import math
import re
from collections import Counter
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.mcq import Question
from app.models.performance import QuestionExposureHistory

STOPWORDS = frozenset(
    {
        "the",
        "and",
        "for",
        "that",
        "this",
        "with",
        "from",
        "your",
        "have",
        "will",
        "must",
        "need",
        "should",
        "which",
        "what",
        "when",
        "where",
        "into",
        "using",
        "used",
        "configure",
        "configured",
        "azure",
        "company",
        "organization",
        "you",
        "are",
        "has",
        "been",
        "not",
        "only",
        "can",
        "all",
        "any",
        "each",
        "more",
    }
)
NUMBER_OR_IDENT_RE = re.compile(r"\b(?!az[-_]?\d)[a-z]{2,16}[-_]?\d+\b|\b\d+\b")
TOKEN_RE = re.compile(r"[a-z0-9][a-z0-9_-]{1,}")


def normalize_question_text(scenario_text: str | None, question_text: str) -> str:
    """Normalize text and abstract trivial renamed IDs/numbers (e.g. VM1 -> <id>)."""
    combined = f"{scenario_text or ''} {question_text}".lower()
    combined = NUMBER_OR_IDENT_RE.sub("<id>", combined)
    combined = re.sub(r"[^a-z0-9<>\s]", " ", combined)
    return re.sub(r"\s+", " ", combined).strip()


def compute_content_hash(normalized_text: str) -> str:
    return hashlib.sha256(normalized_text.encode("utf-8")).hexdigest()


def build_token_fingerprint(normalized_text: str) -> dict[str, float]:
    """Build normalized unigram + bigram frequency vector for fast cosine similarity checks."""
    tokens = [t for t in TOKEN_RE.findall(normalized_text) if t not in STOPWORDS and t != "<id>"]
    if not tokens:
        return {}
    features = list(tokens)
    features.extend(f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1))
    counts = Counter(features)
    norm = math.sqrt(sum(v * v for v in counts.values()))
    if norm == 0:
        return {}
    return {k: round(v / norm, 6) for k, v in counts.items()}


def cosine_similarity(vec_a: dict[str, float], vec_b: dict[str, float]) -> float:
    """Compute cosine similarity between two unit-normalized sparse token vectors."""
    if not vec_a or not vec_b:
        return 0.0
    if len(vec_a) > len(vec_b):
        vec_a, vec_b = vec_b, vec_a
    dot = sum(val * vec_b.get(key, 0.0) for key, val in vec_a.items())
    return max(0.0, min(1.0, dot))


def find_duplicate_question(
    db: Session,
    *,
    certification_id: UUID,
    scenario_text: str | None,
    question_text: str,
    similarity_threshold: float = 0.72,
    extra_fingerprints: list[tuple[str, str, dict[str, float]]] | None = None,
) -> tuple[bool, str | None, float]:
    """Check exact hash, normalized match, and semantic cosine similarity against existing questions.

    Returns (is_duplicate, reason, highest_similarity).
    """
    normalized = normalize_question_text(scenario_text, question_text)
    content_hash = compute_content_hash(normalized)
    candidate_fp = build_token_fingerprint(normalized)

    existing_rows = list(
        db.scalars(
            select(Question).where(
                Question.certification_id == certification_id,
                Question.validation_status != "rejected",
            )
        ).all()
    )

    best_sim = 0.0
    for q in existing_rows:
        if q.content_hash == content_hash or q.normalized_text == normalized:
            return True, f"Exact/normalized match with existing question {q.id}", 1.0
        fp = q.token_fingerprint or build_token_fingerprint(q.normalized_text)
        sim = cosine_similarity(candidate_fp, fp)
        best_sim = max(best_sim, sim)
        if sim >= similarity_threshold:
            return (
                True,
                f"High similarity ({sim:.2f} >= {similarity_threshold:.2f}) with question {q.id}",
                sim,
            )

    for label, ext_hash, ext_fp in extra_fingerprints or []:
        if ext_hash == content_hash:
            return True, f"Duplicate within generation batch ({label})", 1.0
        sim = cosine_similarity(candidate_fp, ext_fp)
        best_sim = max(best_sim, sim)
        if sim >= similarity_threshold:
            return True, f"Similar ({sim:.2f}) to another candidate in batch ({label})", sim

    return False, None, best_sim


def get_exposed_question_ids(db: Session, certification_id: UUID) -> set[UUID]:
    """Return all question IDs previously exposed in any exam session for a certification."""
    stmt = (
        select(QuestionExposureHistory.question_id)
        .join(Question, QuestionExposureHistory.question_id == Question.id)
        .where(Question.certification_id == certification_id)
    )
    return set(db.scalars(stmt).all())

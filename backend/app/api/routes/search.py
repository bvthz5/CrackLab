"""Global Search route querying real PostgreSQL records across Notes, Topics, Resources, Templates, and MCQs.

Security invariant:
- Question search results NEVER include answer keys, `is_correct`, explanations, or distractor hints.
"""

from __future__ import annotations

from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import exists, select
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.exam import ExamTemplate
from app.models.mcq import Question
from app.models.resources import Note, NoteSection, Resource

router = APIRouter(prefix="/search", tags=["Global Search"])

SearchScope = Literal["all", "notes", "topics", "resources", "templates", "questions"]


@router.get("")
def global_search(
    q: str = Query(default="", max_length=200),
    scope: SearchScope = Query(default="all"),
    certification_id: UUID | None = Query(default=None),
    limit: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Search across persisted CrackLab notes, topics, resources, templates, and approved questions."""
    term = q.strip()
    if not term:
        return {
            "query": "",
            "scope": scope,
            "total": 0,
            "counts": {
                "notes": 0,
                "topics": 0,
                "resources": 0,
                "templates": 0,
                "questions": 0,
            },
            "results": [],
        }

    pattern = f"%{term}%"
    cert_map = {
        c.id: c.code for c in db.scalars(select(Certification)).all()
    }
    results: list[dict[str, Any]] = []
    counts = {
        "notes": 0,
        "topics": 0,
        "resources": 0,
        "templates": 0,
        "questions": 0,
    }

    # 1. Notes (title, summary, or section heading/markdown)
    if scope in ("all", "notes"):
        section_match = exists(
            select(NoteSection.id).where(
                NoteSection.note_id == Note.id,
                NoteSection.heading.ilike(pattern) | NoteSection.content_markdown.ilike(pattern),
            )
        )
        note_stmt = (
            select(Note)
            .where(Note.title.ilike(pattern) | Note.summary.ilike(pattern) | section_match)
            .order_by(Note.updated_at.desc())
            .limit(limit)
        )
        if certification_id is not None:
            note_stmt = note_stmt.where(Note.certification_id == certification_id)
        notes = list(db.scalars(note_stmt).all())
        counts["notes"] = len(notes)
        for n in notes:
            results.append(
                {
                    "type": "note",
                    "id": str(n.id),
                    "title": n.title,
                    "snippet": (n.summary or "")[:180],
                    "certification_id": str(n.certification_id),
                    "certification_code": cert_map.get(n.certification_id, ""),
                    "badge": n.revision_status.replace("_", " "),
                    "href": f"/notes?noteId={n.id}&certId={n.certification_id}",
                    "updated_at": n.updated_at.isoformat(),
                }
            )

    # 2. Exam Topics & Domains
    if scope in ("all", "topics"):
        topic_stmt = (
            select(ExamTopic)
            .join(ExamDomain, ExamTopic.domain_id == ExamDomain.id)
            .options(selectinload(ExamTopic.domain))
            .where(
                ExamTopic.name.ilike(pattern)
                | ExamTopic.description.ilike(pattern)
                | ExamDomain.name.ilike(pattern)
                | ExamDomain.code.ilike(pattern)
            )
            .order_by(ExamTopic.sort_order.asc())
            .limit(limit)
        )
        if certification_id is not None:
            topic_stmt = topic_stmt.where(ExamDomain.certification_id == certification_id)
        topics = list(db.scalars(topic_stmt).all())
        counts["topics"] = len(topics)
        for t in topics:
            dom = t.domain
            cid = dom.certification_id if dom else None
            results.append(
                {
                    "type": "topic",
                    "id": str(t.id),
                    "title": t.name,
                    "snippet": f"{dom.code} — {dom.name}" if dom else t.description[:160],
                    "certification_id": str(cid) if cid else None,
                    "certification_code": cert_map.get(cid, "") if cid else "",
                    "badge": dom.code if dom else "Topic",
                    "href": (
                        f"/notes?certId={cid}&domainId={dom.id}&topicId={t.id}"
                        if cid and dom
                        else "/notes"
                    ),
                    "updated_at": t.updated_at.isoformat(),
                }
            )

    # 3. Learning Resources
    if scope in ("all", "resources"):
        res_stmt = (
            select(Resource)
            .where(
                Resource.title.ilike(pattern)
                | Resource.description.ilike(pattern)
                | Resource.topic_label.ilike(pattern)
            )
            .order_by(Resource.created_at.desc())
            .limit(limit)
        )
        if certification_id is not None:
            res_stmt = res_stmt.where(Resource.certification_id == certification_id)
        resources = list(db.scalars(res_stmt).all())
        counts["resources"] = len(resources)
        for r in resources:
            results.append(
                {
                    "type": "resource",
                    "id": str(r.id),
                    "title": r.title,
                    "snippet": (r.description or r.source_url or r.topic_label or "")[:180],
                    "certification_id": str(r.certification_id) if r.certification_id else None,
                    "certification_code": cert_map.get(r.certification_id, "")
                    if r.certification_id
                    else "",
                    "badge": f"{r.resource_type} · {r.processing_status}",
                    "href": f"/resources?resourceId={r.id}",
                    "updated_at": r.created_at.isoformat(),
                }
            )

    # 4. Exam Templates
    if scope in ("all", "templates"):
        tpl_stmt = (
            select(ExamTemplate)
            .where(ExamTemplate.name.ilike(pattern) | ExamTemplate.description.ilike(pattern))
            .order_by(ExamTemplate.created_at.desc())
            .limit(limit)
        )
        if certification_id is not None:
            tpl_stmt = tpl_stmt.where(ExamTemplate.certification_id == certification_id)
        templates = list(db.scalars(tpl_stmt).all())
        counts["templates"] = len(templates)
        for tpl in templates:
            results.append(
                {
                    "type": "template",
                    "id": str(tpl.id),
                    "title": tpl.name,
                    "snippet": (tpl.description or "")[:180],
                    "certification_id": str(tpl.certification_id),
                    "certification_code": cert_map.get(tpl.certification_id, ""),
                    "badge": f"{tpl.default_difficulty} · {tpl.default_question_count}Q",
                    "href": f"/exam-templates?templateId={tpl.id}",
                    "updated_at": tpl.created_at.isoformat(),
                }
            )

    # 5. Approved Question Bank (answer-key stripped)
    if scope in ("all", "questions"):
        q_stmt = (
            select(Question)
            .where(
                Question.validation_status == "approved",
                Question.question_text.ilike(pattern) | Question.scenario_text.ilike(pattern),
            )
            .order_by(Question.created_at.desc())
            .limit(limit)
        )
        if certification_id is not None:
            q_stmt = q_stmt.where(Question.certification_id == certification_id)
        questions = list(db.scalars(q_stmt).all())
        counts["questions"] = len(questions)
        for item in questions:
            results.append(
                {
                    "type": "question",
                    "id": str(item.id),
                    "title": item.question_text[:140]
                    + ("..." if len(item.question_text) > 140 else ""),
                    "snippet": (item.scenario_text or "")[:180],
                    "certification_id": str(item.certification_id),
                    "certification_code": cert_map.get(item.certification_id, ""),
                    "badge": f"{item.difficulty} · {item.question_type.replace('_', ' ')}",
                    "href": f"/mcq-lab?certId={item.certification_id}",
                    "updated_at": item.created_at.isoformat(),
                }
            )

    return {
        "query": term,
        "scope": scope,
        "total": sum(counts.values()),
        "counts": counts,
        "results": results,
    }

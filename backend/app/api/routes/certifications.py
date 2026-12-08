"""Certifications, exam domains, topics, and subtopics mapping routes (mutable as skills evolve)."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import ConflictError, NotFoundError
from app.db.session import get_db
from app.models.certifications import Certification, ExamDomain, ExamSubtopic, ExamTopic
from app.schemas.api import (
    CertificationRead,
    DomainCreateRequest,
    DomainRead,
    DomainUpdateRequest,
    SubtopicCreateRequest,
    SubtopicRead,
    TopicCreateRequest,
    TopicRead,
    TopicUpdateRequest,
)

router = APIRouter(prefix="/certifications", tags=["Certifications"])


@router.get("", response_model=list[CertificationRead])
def list_certifications(db: Session = Depends(get_db)) -> list[Certification]:
    stmt = (
        select(Certification)
        .options(
            selectinload(Certification.domains)
            .selectinload(ExamDomain.topics)
            .selectinload(ExamTopic.subtopics)
        )
        .order_by(Certification.code)
    )
    return list(db.scalars(stmt).all())


@router.get("/{code}", response_model=CertificationRead)
def get_certification(code: str, db: Session = Depends(get_db)) -> Certification:
    stmt = (
        select(Certification)
        .where(Certification.code == code.upper())
        .options(
            selectinload(Certification.domains)
            .selectinload(ExamDomain.topics)
            .selectinload(ExamTopic.subtopics)
        )
    )
    cert = db.scalars(stmt).first()
    if cert is None:
        raise NotFoundError(
            code="CERTIFICATION_NOT_FOUND", message=f"Certification {code} not found."
        )
    return cert


@router.post("/{code}/domains", response_model=DomainRead, status_code=status.HTTP_201_CREATED)
def create_domain(
    code: str,
    payload: DomainCreateRequest,
    db: Session = Depends(get_db),
) -> ExamDomain:
    cert = db.scalars(select(Certification).where(Certification.code == code.upper())).first()
    if cert is None:
        raise NotFoundError(
            code="CERTIFICATION_NOT_FOUND", message=f"Certification {code} not found."
        )
    exists = db.scalars(
        select(ExamDomain).where(
            ExamDomain.certification_id == cert.id, ExamDomain.code == payload.code
        )
    ).first()
    if exists is not None:
        raise ConflictError(
            code="DOMAIN_EXISTS", message=f"Domain code '{payload.code}' already exists."
        )
    now = datetime.now(UTC)
    domain = ExamDomain(
        certification_id=cert.id,
        code=payload.code,
        name=payload.name,
        weight_min_pct=payload.weight_min_pct,
        weight_max_pct=payload.weight_max_pct,
        sort_order=payload.sort_order,
        source_url=payload.source_url or cert.official_study_guide_url,
        last_verified_at=now,
    )
    cert.objectives_last_verified_at = now
    db.add(domain)
    db.commit()
    loaded = db.scalars(
        select(ExamDomain)
        .where(ExamDomain.id == domain.id)
        .options(selectinload(ExamDomain.topics).selectinload(ExamTopic.subtopics))
    ).first()
    assert loaded is not None
    return loaded


@router.patch("/domains/{domain_id}", response_model=DomainRead)
def update_domain(
    domain_id: UUID,
    payload: DomainUpdateRequest,
    db: Session = Depends(get_db),
) -> ExamDomain:
    domain = db.scalars(
        select(ExamDomain)
        .where(ExamDomain.id == domain_id)
        .options(selectinload(ExamDomain.topics).selectinload(ExamTopic.subtopics))
    ).first()
    if domain is None:
        raise NotFoundError(code="DOMAIN_NOT_FOUND", message="Exam domain not found.")

    if payload.name is not None:
        domain.name = payload.name
    if payload.weight_min_pct is not None:
        domain.weight_min_pct = payload.weight_min_pct
    if payload.weight_max_pct is not None:
        domain.weight_max_pct = payload.weight_max_pct
    if payload.sort_order is not None:
        domain.sort_order = payload.sort_order
    if payload.source_url is not None:
        domain.source_url = payload.source_url
    if payload.mark_verified:
        now = datetime.now(UTC)
        domain.last_verified_at = now
        cert = db.get(Certification, domain.certification_id)
        if cert is not None:
            cert.objectives_last_verified_at = now
    db.commit()
    db.refresh(domain)
    return domain


@router.post("/topics", response_model=TopicRead, status_code=status.HTTP_201_CREATED)
def create_topic(payload: TopicCreateRequest, db: Session = Depends(get_db)) -> ExamTopic:
    if db.get(ExamDomain, payload.domain_id) is None:
        raise NotFoundError(code="DOMAIN_NOT_FOUND", message="Exam domain not found.")
    exists = db.scalars(
        select(ExamTopic).where(
            ExamTopic.domain_id == payload.domain_id, ExamTopic.slug == payload.slug
        )
    ).first()
    if exists is not None:
        raise ConflictError(code="TOPIC_EXISTS", message="Topic slug already exists in domain.")
    topic = ExamTopic(
        domain_id=payload.domain_id,
        slug=payload.slug,
        name=payload.name,
        description=payload.description,
        sort_order=payload.sort_order,
    )
    db.add(topic)
    db.commit()
    loaded = db.scalars(
        select(ExamTopic).where(ExamTopic.id == topic.id).options(selectinload(ExamTopic.subtopics))
    ).first()
    assert loaded is not None
    return loaded


@router.patch("/topics/{topic_id}", response_model=TopicRead)
def update_topic(
    topic_id: UUID,
    payload: TopicUpdateRequest,
    db: Session = Depends(get_db),
) -> ExamTopic:
    topic = db.scalars(
        select(ExamTopic).where(ExamTopic.id == topic_id).options(selectinload(ExamTopic.subtopics))
    ).first()
    if topic is None:
        raise NotFoundError(code="TOPIC_NOT_FOUND", message="Exam topic not found.")
    if payload.name is not None:
        topic.name = payload.name
    if payload.description is not None:
        topic.description = payload.description
    if payload.sort_order is not None:
        topic.sort_order = payload.sort_order
    db.commit()
    db.refresh(topic)
    return topic


@router.post("/subtopics", response_model=SubtopicRead, status_code=status.HTTP_201_CREATED)
def create_subtopic(payload: SubtopicCreateRequest, db: Session = Depends(get_db)) -> ExamSubtopic:
    if db.get(ExamTopic, payload.topic_id) is None:
        raise NotFoundError(code="TOPIC_NOT_FOUND", message="Exam topic not found.")
    exists = db.scalars(
        select(ExamSubtopic).where(
            ExamSubtopic.topic_id == payload.topic_id, ExamSubtopic.slug == payload.slug
        )
    ).first()
    if exists is not None:
        raise ConflictError(
            code="SUBTOPIC_EXISTS", message="Subtopic slug already exists in topic."
        )
    sub = ExamSubtopic(
        topic_id=payload.topic_id,
        slug=payload.slug,
        name=payload.name,
        objective_summary=payload.objective_summary,
        sort_order=payload.sort_order,
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return sub

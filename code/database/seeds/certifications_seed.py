"""Idempotent seed for AZ-900, AZ-104, and AZ-400 certifications, domains, topics, and templates.

Never deletes or overwrites user data, notes, questions, or exam history.
"""

from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any, TypedDict

from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.exam import ExamTemplate
from sqlalchemy import select
from sqlalchemy.orm import Session

DomainSpec = tuple[str, str, int, int, list[tuple[str, str]]]


class CertificationCatalogItem(TypedDict):
    code: str
    title: str
    level: str
    description: str
    official_study_guide_url: str
    retirement_date: date | None
    successor_notes: str | None
    default_duration_minutes: int
    allowed_formats: list[str]
    analysis_profile: dict[str, Any]
    domains: list[DomainSpec]


CERTIFICATION_CATALOG: list[CertificationCatalogItem] = [
    {
        "code": "AZ-900",
        "title": "Azure Fundamentals",
        "level": "fundamentals",
        "description": "Foundational knowledge of cloud concepts, core Azure architecture, services, governance, and cost management.",
        "official_study_guide_url": "https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-900",
        "retirement_date": None,
        "successor_notes": None,
        "default_duration_minutes": 45,
        "allowed_formats": ["single_choice", "multiple_choice", "scenario", "matching"],
        "analysis_profile": {
            "passing_score": 700,
            "question_count_range": "40-60",
            "exam_duration_minutes": 45,
            "seat_duration_minutes": 65,
            "open_book_ms_learn": False,
            "options_per_question": 4,
            "single_vs_multi_ratio": "65% single_choice, 20% multiple_choice, 15% matching/hot_area",
            "scenario_depth": "foundational_conceptual",
            "distractor_style": "plausible_azure_misconceptions",
            "single_and_multi_select": True,
            "navigation_rules": "Closed-book; no case studies or live labs; review flagged items before submitting.",
            "high_frequency_traps": [
                "CapEx vs OpEx and consumption-based cloud economics",
                "Shared responsibility boundaries across IaaS, PaaS, and SaaS",
                "Scalability vs elasticity vs high availability vs disaster recovery",
                "Availability Zones vs Region Pairs vs Resource Groups",
                "Azure RBAC vs Azure Policy vs Resource Locks",
                "Pricing Calculator vs TCO Calculator vs Cost Management",
                "Azure Advisor vs Azure Monitor vs Azure Service Health",
            ],
        },
        "domains": [
            (
                "AZ900-D1",
                "Describe cloud concepts",
                25,
                30,
                [
                    ("cloud-computing-benefits", "Cloud computing & shared responsibility"),
                    ("cloud-service-models", "IaaS, PaaS, SaaS & deployment models"),
                ],
            ),
            (
                "AZ900-D2",
                "Describe Azure architecture and services",
                35,
                40,
                [
                    ("azure-core-architecture", "Regions, Availability Zones & subscriptions"),
                    ("compute-networking-storage", "Compute, networking & storage services"),
                    ("identity-access-security", "Microsoft Entra ID, RBAC & Defender for Cloud"),
                ],
            ),
            (
                "AZ900-D3",
                "Describe Azure management and governance",
                30,
                35,
                [
                    ("cost-management-governance", "Cost Management, Azure Policy & locks"),
                    ("deployment-monitoring-tools", "CLI, PowerShell, Bicep, Arc & Azure Monitor"),
                ],
            ),
        ],
    },
    {
        "code": "AZ-104",
        "title": "Azure Administrator Associate",
        "level": "associate",
        "description": "Hands-on administration of Azure identities, governance, storage, compute, virtual networking, and monitoring.",
        "official_study_guide_url": "https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-104",
        "retirement_date": None,
        "successor_notes": None,
        "default_duration_minutes": 100,
        "allowed_formats": [
            "single_choice",
            "multiple_choice",
            "scenario",
            "case_study",
            "matching",
            "ordering",
            "build_list",
        ],
        "analysis_profile": {
            "passing_score": 700,
            "question_count_range": "40-60",
            "exam_duration_minutes": 100,
            "seat_duration_minutes": 120,
            "open_book_ms_learn": True,
            "options_per_question": 4,
            "single_vs_multi_ratio": "55% single_choice/scenario, 20% multiple_choice, 15% case_study/yes_no, 10% hot_area/build_list",
            "scenario_depth": "hands_on_admin_troubleshooting",
            "distractor_style": "plausible_azure_misconceptions",
            "single_and_multi_select": True,
            "navigation_rules": "Open-book Microsoft Learn available (no extra clock time); Case Studies and Yes/No problem-solution series are locked once submitted.",
            "high_frequency_traps": [
                "Control-plane vs data-plane RBAC roles and Resource Locks overriding Owner",
                "Storage SAS vs access keys vs Entra auth, and LRS/ZRS/GRS/GZRS redundancy limits",
                "App Service deployment slot SKU minimums and VM Availability Set vs Zone limits",
                "VNet peering non-transitivity, overlapping CIDRs, and gateway transit",
                "Dual NSG evaluation order (Subnet + NIC) and UDR next-hop routing",
                "Private Endpoints with Private DNS Zones vs Service Endpoints",
                "Recovery Services Vault region placement for Azure Backup vs Site Recovery",
            ],
        },
        "domains": [
            (
                "AZ104-D1",
                "Manage Azure identities and governance",
                20,
                25,
                [
                    ("entra-users-groups", "Microsoft Entra users, groups & devices"),
                    ("rbac-policies-locks", "Azure RBAC, Azure Policy & resource locks"),
                ],
            ),
            (
                "AZ104-D2",
                "Implement and manage storage",
                15,
                20,
                [
                    ("storage-security-access", "Storage accounts, SAS, access keys & Entra auth"),
                    ("blobs-files-redundancy", "Azure Files, Blob lifecycle & redundancy"),
                ],
            ),
            (
                "AZ104-D3",
                "Deploy and manage Azure compute resources",
                20,
                25,
                [
                    ("vms-vmss-availability", "Virtual Machines, VMSS, disks & availability"),
                    ("containers-app-service", "ACI, Azure Container Apps & App Service"),
                ],
            ),
            (
                "AZ104-D4",
                "Implement and manage virtual networking",
                15,
                20,
                [
                    ("vnets-peering-routing", "VNets, peering, UDRs, NSGs & Azure DNS"),
                    ("load-balancing-private-access", "Load Balancer, App Gateway & Private Endpoints"),
                ],
            ),
            (
                "AZ104-D5",
                "Monitor and maintain Azure resources",
                10,
                15,
                [
                    ("monitor-alerts-logs", "Azure Monitor, Log Analytics & alerts"),
                    ("backup-site-recovery", "Azure Backup & Site Recovery"),
                ],
            ),
        ],
    },
    {
        "code": "AZ-400",
        "title": "Azure DevOps Engineer Expert",
        "level": "expert",
        "description": "Designing and implementing DevOps processes, source control, CI/CD pipelines, DevSecOps compliance, and observability.",
        "official_study_guide_url": "https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-400",
        "retirement_date": date(2027, 2, 1),
        "successor_notes": "Retiring February 1, 2027; successor path is Exam AZ-401 (Agentic DevOps Engineer Expert).",
        "default_duration_minutes": 120,
        "allowed_formats": [
            "single_choice",
            "multiple_choice",
            "scenario",
            "case_study",
            "matching",
            "ordering",
            "build_list",
        ],
        "analysis_profile": {
            "passing_score": 700,
            "question_count_range": "40-60",
            "exam_duration_minutes": 120,
            "seat_duration_minutes": 140,
            "open_book_ms_learn": True,
            "options_per_question": 4,
            "single_vs_multi_ratio": "55% single_choice/scenario, 20% multiple_choice, 15% case_study/yes_no, 10% hot_area/build_list",
            "scenario_depth": "multi_step_enterprise_devops",
            "distractor_style": "plausible_azure_misconceptions",
            "single_and_multi_select": True,
            "navigation_rules": "Open-book Microsoft Learn available; Case Studies and Yes/No series are locked once submitted; AZ-400 retires Feb 1, 2027 (successor AZ-401).",
            "high_frequency_traps": [
                "Domain 3 (Build and release pipelines) accounts for 50-55% of exam weight",
                "Azure Pipelines YAML templates (extends vs includes) vs Environment Approvals & Checks",
                "GitHub Actions OIDC federated identity (id-token: write) vs stored secrets",
                "Git merge strategies (squash vs rebase vs semi-linear) and git history secret purging",
                "Azure Artifacts feed views (@Local/@Prerelease/@Release), upstream sources, SemVer/CalVer",
                "Blue-Green vs Canary vs Rolling deployments and Azure App Configuration feature flags",
                "GitHub Advanced Security / Defender for DevOps (CodeQL, Dependabot, secret scanning) & Key Vault",
            ],
        },
        "domains": [
            (
                "AZ400-D1",
                "Design and implement processes and communications",
                10,
                15,
                [
                    ("traceability-boards-metrics", "Work traceability, flow metrics & collaboration"),
                ],
            ),
            (
                "AZ400-D2",
                "Design and implement a source control strategy",
                10,
                15,
                [
                    ("git-branching-pr-governance", "Git branching, PR policies & repository security"),
                ],
            ),
            (
                "AZ400-D3",
                "Design and implement build and release pipelines",
                50,
                55,
                [
                    ("yaml-pipelines-github-actions", "Azure Pipelines YAML & GitHub Actions workflows"),
                    ("iac-deployment-patterns", "Bicep, Terraform, blue-green & canary deployments"),
                    ("package-artifact-management", "Azure Artifacts, GitHub Packages & versioning"),
                ],
            ),
            (
                "AZ400-D4",
                "Develop a security and compliance plan",
                10,
                15,
                [
                    ("devsecops-secrets-scanning", "Key Vault, OIDC federated identity, SAST/DAST & Defender"),
                ],
            ),
            (
                "AZ400-D5",
                "Implement an instrumentation strategy",
                5,
                10,
                [
                    ("telemetry-app-insights-sre", "Application Insights, OpenTelemetry & alerting"),
                ],
            ),
        ],
    },
]


def seed_certifications(session: Session) -> int:
    """Insert missing certifications, domains, topics, and default exam templates safely."""
    inserted = 0
    verified_now = datetime.now(UTC)
    for item in CERTIFICATION_CATALOG:
        cert = session.scalars(
            select(Certification).where(Certification.code == item["code"])
        ).first()
        if cert is not None:
            # Non-destructively backfill official outline verification metadata when unset
            if cert.objectives_last_verified_at is None:
                cert.objectives_last_verified_at = verified_now
            for dom in cert.domains:
                if not dom.source_url:
                    dom.source_url = item["official_study_guide_url"]
                if dom.last_verified_at is None:
                    dom.last_verified_at = verified_now
            default_tpl = session.scalars(
                select(ExamTemplate).where(
                    ExamTemplate.certification_id == cert.id,
                    ExamTemplate.source_resource_id.is_(None),
                    ExamTemplate.name == f"{cert.code} Brutal Simulation Template",
                )
            ).first()
            if default_tpl is not None and "passing_score" not in (default_tpl.analysis_profile or {}):
                default_tpl.analysis_profile = dict(item["analysis_profile"])
            continue

        cert = Certification(
            code=item["code"],
            title=item["title"],
            level=item["level"],
            description=item["description"],
            official_study_guide_url=item["official_study_guide_url"],
            objectives_last_verified_at=verified_now,
            retirement_date=item["retirement_date"],
            successor_notes=item["successor_notes"],
        )
        session.add(cert)
        session.flush()

        for d_idx, (d_code, d_name, w_min, w_max, topics) in enumerate(item["domains"], start=1):
            domain = ExamDomain(
                certification_id=cert.id,
                code=d_code,
                name=d_name,
                weight_min_pct=w_min,
                weight_max_pct=w_max,
                sort_order=d_idx,
                source_url=item["official_study_guide_url"],
                last_verified_at=verified_now,
            )
            session.add(domain)
            session.flush()

            for t_idx, (t_slug, t_name) in enumerate(topics, start=1):
                session.add(
                    ExamTopic(
                        domain_id=domain.id,
                        slug=t_slug,
                        name=t_name,
                        sort_order=t_idx,
                    )
                )

        session.add(
            ExamTemplate(
                certification_id=cert.id,
                name=f"{cert.code} Brutal Simulation Template",
                description=f"Default expert/brutal examination profile aligned with official {cert.code} domain weights.",
                default_question_count=20,
                duration_minutes=item["default_duration_minutes"],
                default_difficulty="brutal",
                allowed_formats=item["allowed_formats"],
                analysis_profile=dict(item["analysis_profile"]),
            )
        )
        inserted += 1

    session.commit()
    return inserted

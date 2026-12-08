"""Idempotent seed for AZ-900, AZ-104, and AZ-400 certifications, domains, topics, and templates.

Never deletes or overwrites user data, notes, questions, or exam history.
"""

from __future__ import annotations

from datetime import UTC, date, datetime
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.exam import ExamTemplate

CERTIFICATION_CATALOG = [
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
                analysis_profile={
                    "options_per_question": 4,
                    "scenario_depth": "multi_step_enterprise",
                    "distractor_style": "plausible_azure_misconceptions",
                    "single_and_multi_select": True,
                },
            )
        )
        inserted += 1

    session.commit()
    return inserted

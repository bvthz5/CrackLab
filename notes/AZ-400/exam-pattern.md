# AZ-400 Exam Question Pattern Blueprint

> **Use with CrackLab:** This document captures the official Microsoft AZ-400 exam structure and can also be uploaded into CrackLab's **Resources / Exam Templates** to calibrate AI question generation.

---

## 1. Exam Specifications

| Attribute | Official AZ-400 Profile |
| :--- | :--- |
| **Exam Code & Name** | AZ-400: Designing and Implementing Microsoft DevOps Solutions |
| **Difficulty Tier** | Expert (Enterprise CI/CD, GitOps, IaC, DevSecOps & SRE) |
| **Prerequisite** | Active **AZ-104** or **AZ-204** certification |
| **Exam Time / Seat Time** | **100–120 min** exam / **120–140 min** seat |
| **Question Count** | **40–60 questions** |
| **Passing Score** | **700 / 1000** (scaled) |
| **Open-Book MS Learn** | **Yes** (Built-in Microsoft Learn tab; restricted to `learn.microsoft.com`) |
| **Case Studies & Yes/No Series** | **Yes** — Case Studies & Yes/No series are **locked after submission** |
| **Retirement Notice** | Retiring **February 1, 2027** → Successor: **AZ-401 (Agentic DevOps Engineer Expert)** |
| **Target Pace** | **~90–100 sec per standalone question**, reserving **20 min per Case Study** |

---

## 2. Official Domain Weights

| Code | Domain | Weight |
| :--- | :--- | :---: |
| `AZ400-D1` | Design and implement processes and communications | **10–15%** |
| `AZ400-D2` | Design and implement a source control strategy | **10–15%** |
| `AZ400-D3` | Design and implement build and release pipelines | **50–55%** *(More than half the exam)* |
| `AZ400-D4` | Develop a security and compliance plan | **10–15%** |
| `AZ400-D5` | Implement an instrumentation strategy | **5–10%** |

---

## 3. Question Format Distribution & Style

- **Case Studies (1–2 per exam, ~8–12 questions total):** Complex enterprise migration/DevOps scenarios (`Multiple teams`, `On-prem + Azure`, `Compliance requirements`, `Current Repos/Pipelines`, `Target Architecture`). **Irreversible once submitted.**
- **Single Choice / Enterprise Scenario (~45–50%):** Choosing the exact Azure Pipelines, GitHub Actions, Artifacts, Key Vault, or deployment strategy that satisfies compliance, zero-downtime, and minimal maintenance constraints.
- **Hot Area — YAML / Actions / IaC Code Completion (~20%):**
  - Azure Pipelines YAML (`trigger`, `pr`, `pool`, `stages`, `jobs`, `deployment`, `environment`, `strategy: canary/runOnce`, `dependsOn`, `condition`, `template`)
  - GitHub Actions YAML (`on`, `permissions: id-token: write`, `needs`, `concurrency`, `environment`, reusable workflows `workflow_call`)
  - Bicep / Terraform / CLI commands.
- **Yes/No Problem-Solution Series (~10–15%):** Evaluate whether a proposed YAML snippet, branch policy, or secret-handling design meets the requirement. **Irreversible per item.**
- **Build List / Ordering (~10%):** Order end-to-end steps (e.g., Workload Identity Federation / OIDC setup, Azure Artifacts upstream feed configuration, Blue-Green traffic switch, Git history cleanup).
- **Multiple Select & Drag-and-Drop (~10–15%):** Matching pipeline tasks, artifact versioning schemes, merge types (`Squash`, `Rebase`, `Merge no-FF`), and security scanning tools.

---

## 4. High-Frequency AZ-400 DevOps Traps & Distractors

1. **Domain 3 Dominance (50–55%):** Over half the exam tests **Azure Pipelines YAML**, **GitHub Actions**, **Azure Artifacts**, **IaC (Bicep/Terraform)**, **release gates/approvals**, and **deployment patterns**. Know YAML schema structure cold.
2. **Azure Pipelines Templates vs. Stages vs. Environments:**
   - **Approvals & Checks** (manual approval, Invoke Azure Function, Query Azure Monitor alerts, Exclusive Lock) live on **Environments / Service Connections / Agent Pools**, **NOT** inside raw YAML step syntax.
   - `extends` templates enforce mandatory security/compliance stages across pipelines, whereas `template` includes reuse steps/jobs.
3. **GitHub Actions OIDC vs. Long-Lived Secrets:**
   - Federated credentials (OIDC) require `permissions: id-token: write` and `contents: read` in the workflow plus federated identity credentials on the Microsoft Entra App/Managed Identity — **no client secret stored in GitHub Secrets**.
4. **Git Merge Strategies & Branch Policies:**
   - **Squash merge** = clean single commit on `main` (loses individual feature commit history).
   - **Rebase and fast-forward** = linear history preserving commits.
   - **Semi-linear merge** = rebase then merge commit (`--no-ff`).
   - **Git history secrets:** Removing a secret in a new commit does **not** purge it from history — must rewrite history (`git filter-repo` / BFG) **and rotate the credential**.
5. **Azure Artifacts & Package Versioning:**
   - **Feeds & Views:** `@Local`, `@Prerelease`, `@Release` views promote tested packages without re-publishing.
   - **Upstream sources** proxy public registries (npm, NuGet, PyPI, Maven) and cache packages inside your Azure Artifacts feed for supply-chain reliability.
   - **SemVer (`MAJOR.MINOR.PATCH`)** vs **CalVer (`YYYY.MM.DD`)** vs Immutable versions (cannot overwrite an already-published version number in a feed).
6. **Deployment Strategies:**
   - **Blue-Green:** Two identical prod environments; instant router/slot swap & instant rollback (higher cost).
   - **Canary:** Route small % of live traffic (e.g., 5% → 25% → 100%) to validate telemetry before full rollout.
   - **Rolling:** Replace instances in batches (zero extra infra, slower rollback).
   - **Feature Flags (Azure App Configuration):** Decouple **code deployment** from **feature release** (dark launching / ring-based rollout).
7. **Security & Compliance (DevSecOps):**
   - **GitHub Advanced Security / Defender for DevOps:** Secret scanning (+ push protection), Dependabot alerts/security updates (SCA for dependencies), CodeQL (SAST).
   - **Azure Key Vault in Pipelines:** Link via **Variable Groups** (with RBAC/access policies) or `AzureKeyVault@2` task; never echo secrets in logs.
8. **Instrumentation & SRE Feedback:**
   - **Application Insights** (APM, Availability tests, Smart Detection, live metrics, distributed tracing via **OpenTelemetry**) vs **Log Analytics** (centralized KQL logs, Azure Monitor alerts feeding back into pipeline release gates).

---

## 5. Study & Pacing Priority

- Allocate **~50% of total prep time** to **Domain 3 (`03-build-and-release-pipelines/`)**.
- Use the built-in **Microsoft Learn** pane during the exam strictly to verify exact YAML keys (`strategy`, `environment`, `uses`, `permissions`) or Azure CLI flags in ≤ 60 seconds.

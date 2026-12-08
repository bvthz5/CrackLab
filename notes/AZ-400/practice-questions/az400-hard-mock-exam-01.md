# AZ-400 Brutal Exam-Pattern Mock Bank 01 (35 Questions)

- **Certification:** AZ-400 — Designing and Implementing Microsoft DevOps Solutions *(Retiring Feb 1, 2027; successor AZ-401)*
- **Difficulty:** Brutal / Expert Enterprise CI/CD, GitOps, IaC & DevSecOps
- **Domain Distribution (35 Questions Total):**
  - **D1 — Processes & communications (10–15%):** 4 questions
  - **D2 — Source control strategy (10–15%):** 5 questions
  - **D3 — Build & release pipelines (50–55%):** 18 questions *(Core weight)*
  - **D4 — Security & compliance plan (10–15%):** 5 questions
  - **D5 — Instrumentation strategy (5–10%):** 3 questions
- **Exam Rules Simulation:** **120-minute** target pace, **Open-book (Microsoft Learn only — ≤ 60s per YAML/CLI check)**, **700/1000** passing score, irreversible **Case Study** & **Yes/No Series**.

---

## Section A: Enterprise Case Study — Fabrikam Global Retail DevOps Modernization (Q1–Q6)

> **Navigation Lock Notice:** In the live AZ-400 exam, once you submit a Case Study section, you **cannot return** to review or edit those answers. Cross-check every requirement against the Existing Environment tables.

### Case Study Tabs

#### Overview
Fabrikam Global Retail is consolidating 14 engineering squads onto **GitHub Enterprise Cloud** (for source control and GitHub Actions) and **Azure Pipelines** (for legacy enterprise deployment orchestration into multi-region Azure App Service, AKS, and Bicep-provisioned infrastructure). SOC2 compliance requires zero stored long-lived cloud secrets, immutable release traceability, progressive production rollouts, and automated telemetry rollback gates.

#### Existing Environment

| Component | Current State | Issues / Constraints |
| :--- | :--- | :--- |
| **Work Tracking** | Azure Boards (`Process: Agile`) | Commits and PRs are not linked to Work Items; leadership lacks Lead Time & Change Failure Rate visibility. |
| **Source Control** | GitHub Enterprise repositories (`main`, `release/*`, `feature/*`) | One 4.2 GB legacy repo contains 300 MB compiled SDK `.dll`/`.zip` binaries committed directly into Git; developers occasionally merge PRs with stale branch builds. |
| **CI/CD & Secrets** | Classic Azure Release Pipelines using Service Principals with 2-year client secrets | Manual secret rotation breaks pipelines; production deployments lack exclusive concurrency locks and overwrite active slots simultaneously. |
| **Packages** | Private NuGet packages rebuilt inside every repo | External `nuget.org` outages break CI builds; QA needs a way to test pre-release builds from the same feed before promoting to prod. |
| **Release & Monitoring** | Production App Service (`Standard S2`) + Application Insights | Broken releases are only noticed after customer complaints; no automated pre-swap smoke tests or post-deploy alert gates exist. |

#### Technical Requirements
1. **Processes & Traceability (D1):** Every production deployment in Azure Pipelines must trace directly back to the linked Azure Boards Work Items and GitHub commits.
2. **Source Control Hygiene (D2):** Remove large binaries from Git without breaking versioned references, and ensure `main` always maintains a **clean, single-commit-per-PR history** that passes build checks *after* merging target changes.
3. **Zero-Secret CI/CD Auth (D4):** Eliminate all client secrets from Service Connections and GitHub Actions workflows authenticating to Azure.
4. **Package Supply Chain (D3):** Shield builds from public `nuget.org` outages and promote vetted NuGet packages through QA to Production without changing version numbers or re-compiling.
5. **Release Gates & Concurrency (D3):** Prevent two concurrent pipeline runs from deploying to `prod` at the same time, and halt promotion automatically if active Azure Monitor Sev-1 alerts exist.
6. **Observability Feedback (D5):** Automatically detect response-time or failure anomalies post-deployment and support instant rollback via deployment rings/slots.

---

### Question 1 — Case Study (D1: Processes & Traceability)
To meet **Requirement 1** (end-to-end traceability from Azure Boards Work Items to GitHub commits, PRs, and Azure Pipelines deployments), which integration setup should you implement?

- A. Export Azure Boards work items to CSV nightly and store them in an Azure Blob container.
- B. Install and connect the **Azure Boards app in GitHub**, require `AB#<ID>` references in PR/commit messages (or branch links), and enable **Automatically link new work in this run** in the Azure Pipelines YAML pipeline settings.
- C. Migrate all GitHub repositories into Azure Repos and disable pull requests.
- D. Add `echo $(Build.BuildId)` inside a bash script task.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Connecting the **Azure Boards GitHub App** links commits/PRs using `AB#<work-item-id>` syntax, and enabling **Report deployment status / Automatically link new work** in Azure Pipelines tracks which Work Items were deployed to each Environment.
- **Why Distractors Fail:**
  - *A:* CSV exports create zero commit/PR/pipeline traceability.
  - *C:* Migrating away from GitHub violates the existing GitHub Enterprise environment unnecessarily; Azure Boards integrates natively with GitHub.
  - *D:* Echoing a build ID in stdout does not link Azure Boards Work Items.

</details>

---

### Question 2 — Case Study (D2: Source Control)
To meet **Requirement 2** for the 4.2 GB repository (removing 300 MB SDK binaries from Git bloat while keeping `main` as one clean commit per PR validated against latest `main`), which **two** actions should you configure? (Choose two.)

- A. Move the 300 MB SDK binaries out of Git into **Azure Artifacts (Universal Packages / NuGet)** or track required large assets via **Git LFS** + clean history (`git filter-repo`).
- B. Set the `main` branch protection / PR merge policy to **Squash merge** and require **Require branches to be up to date before merging** (status checks).
- C. Enable **Merge commit (`--no-ff`)** and disable status checks on `main`.
- D. Increase Git HTTP postBuffer size to 5 GB.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Compiled SDK binaries belong in a package feed (**Azure Artifacts**) or **Git LFS** after purging old blobs via `git filter-repo` (**A**). **Squash merge** collapses noisy feature commits into **one single commit on `main` per PR**, and requiring up-to-date branches forces CI validation against the latest `main` before merge (**B**).
- **Why Distractors Fail:**
  - *C:* `--no-ff` preserves every granular feature commit on `main` rather than a single commit per PR, and disabling status checks risks broken builds.
  - *D:* Increasing `postBuffer` does not fix repo bloat or merge strategy.

</details>

---

### Question 3 — Case Study (D4: Zero-Secret Azure Authentication)
To meet **Requirement 3** across **both** Azure Pipelines and GitHub Actions (zero client secrets or certificates stored anywhere), which authentication architecture should you configure?

- A. Store Service Principal client secrets inside Azure Key Vault and rotate them weekly via a cron pipeline.
- B. Configure **Workload Identity Federation (OIDC)** — using Federated Identity Credentials on a Microsoft Entra App / User-Assigned Managed Identity for both the Azure Pipelines **Workload Identity Federation Service Connection** and GitHub Actions (`azure/login@v2` with `permissions: id-token: write`).
- C. Enable **Personal Access Tokens (PATs)** with Full Access scope in GitHub Organization Secrets.
- D. Use Managed Service Identity (`MSI`) only on Microsoft-hosted public GitHub runners.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Workload Identity Federation (OIDC)** uses short-lived cryptographic OIDC tokens exchanged directly with Microsoft Entra ID—**zero client secrets exist** to store, leak, or rotate, and it works natively in both Azure Pipelines Service Connections and GitHub Actions (`id-token: write`).
- **Why Distractors Fail:**
  - *A:* Still uses Service Principal client secrets (violates "eliminate all client secrets").
  - *C:* PATs authenticate to Azure DevOps/GitHub APIs—not Azure ARM resource deployments—and are long-lived secrets.
  - *D:* Microsoft-hosted public runners are ephemeral VMs outside your Azure tenant and do **not** have a tenant Managed Identity attached.

</details>

---

### Question 4 — Case Study (D3: Package Supply Chain & Promotion)
To meet **Requirement 4** (protecting builds from `nuget.org` outages and promoting vetted packages from QA to Prod without changing version numbers or recompiling), which Azure Artifacts configuration is required?

- A. Enable **`nuget.org` as an Upstream Source** on your Azure Artifacts feed, and promote tested packages from the **`@Prerelease`** view to the **`@Release`** view.
- B. Create three separate feeds (`dev-feed`, `qa-feed`, `prod-feed`) and force CI to recompile with `-Release` suffix for each feed.
- C. Disable retention policies and delete packages manually after every sprint.
- D. Commit the `.nupkg` files directly into a `packages/` folder in Git.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Upstream Sources** automatically proxy and **cache** public `nuget.org` packages inside your Azure Artifacts feed (protecting you if `nuget.org` goes down). **Feed Views** (`@Local`, `@Prerelease`, `@Release`) let you promote the exact immutable package version across QA → Prod without recompiling!
- **Why Distractors Fail:**
  - *B:* Recompiling with new version strings violates "without changing version numbers or re-compiling."
  - *C, D:* Retention policies don't cache upstream packages, and committing binaries to Git repeats Requirement 2's bloat mistake.

</details>

---

### Question 5 — Case Study (D3: Release Gates & Exclusive Concurrency)
To meet **Requirement 5** in an Azure Pipelines YAML pipeline targeting `environment: prod` (prevent concurrent `prod` deploys AND block deploy if active Sev-1 Azure Monitor alerts exist), where must both controls be configured?

- A. Inside the YAML `steps:` block using bash `sleep` and `az monitor` CLI loops.
- B. On the **`prod` Azure Pipelines Environment → Approvals and checks**: add an **Exclusive Lock** check and a **Query Azure Monitor alerts** check.
- C. Inside `trigger: batch: false` in `azure-pipelines.yml`.
- D. Inside the `pool:` VM image selector.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** In Azure Pipelines YAML, deployment **Checks & Gates** (including **Exclusive Lock** to serialize deployments to `prod` and **Query Azure Monitor alerts** to block unhealthy rollouts) are configured on the **Environment resource** (`prod`), *not* hardcoded as fragile script steps.
- **Why Distractors Fail:**
  - *A:* Custom bash sleeps waste hosted agent minutes and aren't cross-pipeline exclusive locks.
  - *C:* `trigger: batch: false` only affects CI queueing per branch—it does not lock an Environment across multiple pipelines or PRs, nor check Azure Monitor alerts.
  - *D:* `pool:` selects the build agent OS/VM, not deployment gates.

</details>

---

### Question 6 — Case Study (D5: Instrumentation & Telemetry-Driven Rollback)
To meet **Requirement 6** (detect response-time/failure anomalies automatically after deployment and roll back instantly), which combination should you implement?

- A. Deploy to a **`staging` App Service slot**, run automated smoke tests + **Application Insights** availability/telemetry validation, swap to `production` (keeping `staging` warm for instant swap-back), and configure **Smart Detection / Alert rules** to trigger rollback on failure rate spikes.
- B. Deploy directly over `production`, disable Application Insights sampling, and inspect IIS `.log` files via FTP every Friday.
- C. Use `Rolling` updates on a single App Service instance with zero slots.
- D. Turn off health check probes so the load balancer keeps routing traffic during restarts.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** App Service **Blue-Green Slot Swap** pre-warms the `staging` slot, allows pre-swap smoke validation, swaps VIPs instantaneously, keeps the prior build warm in `staging` for **instant rollback** (`swap` back), while **Application Insights** detects live latency/exception anomalies immediately.
- **Why Distractors Fail:**
  - *B, C, D:* Overwriting production directly causes downtime/slow rollbacks, FTP manual log checks are reactive, and disabling health probes routes users to unhealthy workers.

</details>

---

## Section B: Irreversible Yes/No Problem-Solution Series (Q7–Q12)

### Series 1 (Q7–Q9): Enforcing Mandatory Compliance Stages in Azure Pipelines (D3 + D4)
> **Navigation Lock:** You **cannot** return to Q7, Q8, or Q9 once answered.

**Scenario:** An enterprise security team maintains a hardened compliance template `security-gates.yml` in a central `sec-templates` repository. They must guarantee that **150 application teams** using Azure Pipelines **cannot bypass or delete** the SAST/secret-scanning stage when deploying to production via their `azure-pipelines.yml` files.

---

### Question 7 — Yes/No Series (1 of 3)
**Proposed Solution:** You instruct all 150 teams to reference `- template: security-steps.yml@sec-templates` under `steps:` in their `azure-pipelines.yml`.

Does this meet the goal of **preventing teams from bypassing** the security stage?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** An `include` (`- template: ...`) inside `steps:` is **voluntary**—any developer with repo write access can simply delete that line from `azure-pipelines.yml` and still deploy to production!

</details>

---

### Question 8 — Yes/No Series (2 of 3)
**Proposed Solution:** You rewrite `security-gates.yml` as an **`extends` template**, configure the **production Service Connection / Environment** with a **Required Template Check** pointing to `sec-templates/security-gates.yml`, and require all app pipelines to use `extends: template: security-gates.yml@sec-templates`.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** **`extends` templates** control the outer pipeline structure (wrapping the app team's `stages`/`jobs` inside mandatory security stages), and pairing it with the **Required Template Check** on the production **Environment / Service Connection** enforces at runtime that Azure Pipelines **refuses to run** any deployment unless it extended that exact hardened template!

</details>

---

### Question 9 — Yes/No Series (3 of 3)
**Proposed Solution:** You put `security-gates.yml` in a public wiki and add a manual reviewer who visually checks `azure-pipelines.yml` once a quarter.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Quarterly manual reviews do not prevent a team from bypassing security checks on daily production deployments.

</details>

---

### Series 2 (Q10–Q12): Purging Leaked Secrets from Git History (D2 + D4)
> **Navigation Lock:** You **cannot** return to Q10, Q11, or Q12 once answered.

**Scenario:** A developer accidentally committed a production Azure Storage connection string and API secret in `config/settings.json` three commits ago on branch `main` and pushed it to GitHub. You must ensure **the secret can never be retrieved from Git history** and **cannot be abused**.

---

### Question 10 — Yes/No Series (1 of 3)
**Proposed Solution:** The developer deletes the secret from `config/settings.json`, runs `git commit -m "Remove secret"`, and pushes to `main`.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Deleting a line in a *new* commit leaves the plaintext secret intact in the earlier Git commit history (`git log -p`), AND the already-exposed credential remains valid!

</details>

---

### Question 11 — Yes/No Series (2 of 3)
**Proposed Solution:** You rewrite repository history using **`git filter-repo`** (removing the sensitive content across all commits and refs), force-push the rewritten history to GitHub, **AND immediately rotate/revoke** the exposed Azure Storage key and API secret.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** Both halves are mandatory in DevSecOps: (1) rewrite all Git refs (`git filter-repo` + force-push + GitHub cache purge/re-clone notice) so it's gone from repo history, **AND** (2) **rotate/revoke the leaked credential immediately** (assume anyone who pulled or scraped GitHub during exposure already has it).

</details>

---

### Question 12 — Yes/No Series (3 of 3)
**Proposed Solution:** You run `git revert HEAD~3` on `main` and push the revert commit, without rotating the Storage key.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** `git revert` creates a *new* inverse commit—the original commit with the secret remains in Git history, and failing to rotate the leaked key leaves production exposed.

</details>

---

## Section C: Standalone Brutal Questions (Q13–Q35)

### Question 13 — Drag-and-Drop Matching (D2: Source Control — Git Merge Strategies)
Match each Azure Repos / GitHub pull request merge strategy to its exact Git commit-graph behavior.

**Options:** `Merge (no fast-forward)` | `Squash commit` | `Rebase and fast-forward` | `Semi-linear merge`

| Commit Graph Behavior | Correct Match |
| :--- | :--- |
| 1. Condenses all commits from the topic branch into **one new single commit** on `main` (drops individual feature commits). | *(Match)* |
| 2. Replays each feature commit cleanly on top of the latest `main` **without** creating any merge commit (strictly linear history). | *(Match)* |
| 3. Replays feature commits onto latest `main` first, then creates a two-parent `--no-ff` merge commit tying the PR together. | *(Match)* |
| 4. Preserves all original feature commit timestamps/ancestry and creates a two-parent merge commit even if `main` hasn't diverged. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Squash commit**
  2. **Rebase and fast-forward**
  3. **Semi-linear merge**
  4. **Merge (no fast-forward)**

</details>

---

### Question 14 — Single Choice (D1: Processes — DORA Metrics)
An engineering director wants to measure two specific DevOps metrics from Azure Boards, GitHub, and Azure Pipelines:
1. How quickly a committed code fix reaches production
2. What percentage of production deployments trigger an immediate incident or hotfix rollback

Which **two DORA metrics** correspond to these measurements?

- A. Cycle Time and Velocity
- B. **Lead Time for Changes** and **Change Failure Rate**
- C. Deployment Frequency and Mean Time to Recovery (MTTR)
- D. Work In Progress (WIP) and Burndown Rate

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Lead Time for Changes and Change Failure Rate**
- **Why Correct:** The 4 DORA metrics are: (1) Deployment Frequency, (2) **Lead Time for Changes** (commit → prod), (3) **Change Failure Rate** (% of prod deploys causing failure/rollback), and (4) Mean Time to Restore (MTTR).
- **Why Distractors Fail:**
  - *A, D:* Velocity, WIP, and Burndown are Agile sprint/flow metrics, not the two requested DORA metrics.
  - *C:* Deployment Frequency measures cadence; MTTR measures recovery duration, not failure percentage.

</details>

---

### Question 15 — Single Choice (D2: Source Control — Branching Strategy & Git LFS)
A 20-person team releases to production multiple times per day using feature flags, deploys directly from `main`, and rarely maintains multiple historical release versions in parallel. Meanwhile, their game-asset team needs to version 400 MB `.png` and `.fbx` textures cleanly in the same Git repo. Which combination should you recommend?

- A. **GitFlow** (`develop`, `release/*`, `hotfix/*`) + standard Git commits
- B. **Trunk-Based Development (or GitHub Flow)** + **Git LFS** for `.png`/`.fbx` binaries
- C. TFVC centralized locks + Git submodules
- D. Release Flow with 6-month long-lived feature branches

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Trunk-Based Development (or GitHub Flow) + Git LFS**
- **Why Correct:** High-frequency CI/CD with feature flags aligns with **Trunk-Based Development / GitHub Flow** (short-lived feature branches merging directly into `main`). **Git LFS** replaces 400 MB binary blobs in Git history with lightweight text pointers.
- **Why Distractors Fail:**
  - *A, D:* GitFlow and long-lived branches introduce merge conflicts and release delays incompatible with multiple daily feature-flagged deploys.
  - *C:* TFVC is legacy centralized VCS; Git submodules don't solve binary blob bloat in Git history.

</details>

---

### Question 16 — Hotspot: Azure Pipelines Multi-Stage YAML & Canary Strategy (D3: Build & Release)
Complete the Azure Pipelines YAML so that:
- CI runs **only** on `main` when files under `src/api/` change (ignoring `docs/`)
- Stage `DeployProd` runs **only** if `Build` succeeded **AND** the branch is `refs/heads/main`
- `DeployProd` targets Environment `prod-aks` using a **Canary** deployment strategy routing `10%` then `50%` traffic

```yaml
trigger:
  branches:
    include:
      - main
  paths:
    include:
      - [ Dropdown 1 ]
    exclude:
      - docs/*

stages:
  - stage: Build
    jobs:
      - job: BuildApi
        steps:
          - script: dotnet test

  - stage: DeployProd
    dependsOn: Build
    condition: [ Dropdown 2 ]
    jobs:
      - [ Dropdown 3 ]: DeployCanary
        environment: prod-aks
        strategy:
          [ Dropdown 4 ]:
            increments: [10, 50]
            deploy:
              steps:
                - script: echo "Deploying canary..."
```

- **Dropdown 1:** `src/api/*` | `*` | `refs/heads/main`
- **Dropdown 2:** `and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))` | `always()` | `eq(variables['Build.Reason'], 'PullRequest')`
- **Dropdown 3:** `job` | `deployment` | `template`
- **Dropdown 4:** `runOnce` | `rolling` | `canary`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `src/api/*`
  - **Dropdown 2:** `and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))`
  - **Dropdown 3:** `deployment` (only a `deployment` job supports `environment:` and `strategy:`!)
  - **Dropdown 4:** `canary` (`increments: [10, 50]` is specific to the `canary` strategy!)

</details>

---

### Question 17 — Hotspot: GitHub Actions Reusable Workflow & OIDC Completion (D3: Build & Release)
Complete this GitHub Actions caller workflow and OIDC Azure login so only **one** run per branch runs at a time (canceling superseded PR runs) and OIDC mints an Azure Entra token:

```yaml
name: API CI-CD
on:
  pull_request:
    branches: [main]

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: [ Dropdown 1 ]

permissions:
  [ Dropdown 2 ]: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
  call-shared-scan:
    [ Dropdown 3 ]: org/sec-repo/.github/workflows/reusable-scan.yml@v2
```

- **Dropdown 1:** `true` | `false`
- **Dropdown 2:** `id-token` | `packages` | `security-events`
- **Dropdown 3:** `steps` | `uses` | `extends`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `true` (`cancel-in-progress: true` cancels older redundant PR runs when new commits push)
  - **Dropdown 2:** `id-token` (`permissions: id-token: write` is **mandatory** for GitHub OIDC JWT generation for `azure/login@v2`!)
  - **Dropdown 3:** `uses` (a job calling a reusable workflow uses `jobs.<job_id>.uses:` at the job level, without `steps:`).

</details>

---

### Question 18 — Build List / Sequence Ordering (D3 + D4: Workload Identity Federation / OIDC Setup)
Place the **4 exact steps** in chronological order to configure **Azure Pipelines Workload Identity Federation (OIDC)** with Microsoft Entra ID:

**Pool:**
1. Create a User-Assigned Managed Identity (or Microsoft Entra ID App Registration) and assign it `Contributor` RBAC on the target Azure Resource Group.
2. In Azure DevOps Project Settings → Service Connections → New Azure Resource Manager connection, select **Workload Identity federation (manual or automatic)** to obtain/bind the **Issuer URL** and **Subject Identifier**.
3. Configure the **Federated Credential** on the Managed Identity / Entra App matching the Azure DevOps **Issuer** and **Subject Identifier** (`sc://<org>/<project>/<connection>`).
4. Reference the Service Connection name in `AzureCLI@2` (`azureSubscription: 'sc-prod-oidc'`) inside `azure-pipelines.yml`.
5. *(Distractor)* Paste the Managed Identity client secret into an Azure DevOps secret pipeline variable.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4** (or automatic mode creates the app + federated credential + RBAC during connection creation, followed by step 4; in manual mode, `1 → 2 → 3 → 4` is the exact order).
- **Why Distractor Fails:** Managed Identities and Workload Identity Federation have **no client secret**.

</details>

---

### Question 19 — Build List / Sequence Ordering (D3: Packaging & Promotion)
Your organization publishes an internal logging library (`Contoso.Logger`) consumed by 30 microservices. Place the **4 steps** in order to implement versioned CI packaging and safe promotion:

**Pool:**
1. Configure CI (`dotnet pack`) using **Semantic Versioning (`Major.Minor.Patch`)** so each build generates an immutable version (e.g., `2.4.0-ci-108` or `2.4.0`).
2. Push the `.nupkg` artifact to the **`MyOrgFeed`** Azure Artifacts feed using `NuGetCommand@2` / `DotNetCoreCLI@2` (lands in `@Local` view).
3. After automated integration tests pass, promote the exact package version to the **`@Prerelease`** view via REST API / pipeline task for QA sign-off.
4. Upon release approval, promote the same package to the **`@Release`** view for production microservice builds.
5. *(Distractor)* Overwrite existing version `2.4.0` in the feed with the newly compiled prod binary.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Distractor Fails:** Azure Artifacts feeds enforce **package immutability**—you **cannot overwrite** an already-published version number in a feed!

</details>

---

### Question 20 — Build List / Sequence Ordering (D3: Blue-Green App Service Slot Swap + Rollback)
Place the **5 steps** in order to perform a zero-downtime Blue-Green deployment on Azure App Service with automated smoke verification:

**Pool:**
1. Deploy the new build artifact to the **`staging`** deployment slot (`AzureWebApp@1` with `deployToSlotOrAppService: true`).
2. Run automated HTTP/health smoke tests against the `staging` slot URL (`https://<app>-staging.azurewebsites.net/health`).
3. Ensure slot-specific `ConnectionStrings` / `AppSettings` (sticky slot settings) are marked **Deployment slot setting** on both `staging` and `production` so secrets stay bound to their environment.
4. Execute **Slot Swap** (`staging` → `production`) using `AzureAppServiceManage@0` (`Action: Swap Slots`).
5. Monitor Application Insights; if error rate spikes, immediately **Swap Slots** again (`staging` still holds the previous production build) to roll back.
6. *(Distractor)* Delete the `production` slot first to avoid port collisions.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **3 → 1 → 2 → 4 → 5** (or `1 → 3 → 2 → 4 → 5`; critically sticky slot settings must be set **before** Step 4 Swap, smoke tests run on `staging` **before** Swap, and rollback swaps back immediately without re-deploying).

</details>

---

### Question 21 — Single Choice (D3: Build & Release — Agent Pools & Ephemeral Security)
A compliance rule requires that every build job for a PCI-DSS payment API runs inside an **isolated single-use VM inside your private Azure Virtual Network** so the agent can reach an internal NuGet server (`10.4.0.20`) and is **destroyed immediately after each job finishes** (never retaining workspace caches between builds). Which agent architecture meets this requirement?

- A. Microsoft-hosted `ubuntu-latest` public agents
- B. **Azure Virtual Machine Scale Set (VMSS) self-hosted agent pool** (or **Managed DevOps Pools**) inside the VNet configured with single-use / stateless VM recycling
- C. A single persistent Windows Server VM running 4 parallel self-hosted agent processes
- D. Deployment groups installed on production web servers

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **VMSS Agent Pools / Managed DevOps Pools** run inside your private VNet (reaching `10.4.0.20`), scale dynamically, and support **ephemeral/fresh-image re-imaging after every single job** (eliminating cross-build workspace contamination).
- **Why Distractors Fail:**
  - *A:* Microsoft-hosted public agents sit outside your private VNet and cannot reach `10.4.0.20`.
  - *C:* A persistent VM retains filesystem state/caches across jobs (and sharing 1 VM across 4 agents leaks build artifacts).
  - *D:* Deployment groups are legacy Classic release targets on app servers, not isolated build pools.

</details>

---

### Question 22 — Hotspot: Terraform Remote State & Locking in CI/CD (D3: IaC)
Your team runs `terraform apply` from both Azure Pipelines and GitHub Actions against Azure. To prevent two concurrent runs from corrupting Terraform state, configure the `azurerm` remote backend in `backend.tf`:

```hcl
terraform {
  backend "[ Dropdown 1 ]" {
    resource_group_name  = "rg-tfstate"
    storage_account_name = "stfabtfstate01"
    container_name       = "tfstate"
    key                  = "prod.terraform.tfstate"
    use_oidc             = [ Dropdown 2 ]
  }
}
```

1. **Dropdown 1:** `local` | `azurerm` | `s3`
2. **Dropdown 2:** `true` | `false`
3. How does the `azurerm` backend prevent simultaneous `terraform apply` runs from corrupting `prod.terraform.tfstate`?
   `[ Azure Blob Lease (automatic state locking) | Azure Table Storage manual rows | Azure Key Vault secret lock | Git branch lock ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`azurerm`**
  2. **`true`** (enables OIDC authentication without storage account keys!)
  3. **Azure Blob Lease (automatic state locking)** — Azure Storage Blobs natively support atomic **Blob Leases**, which Terraform's `azurerm` backend acquires automatically during `plan`/`apply`.

</details>

---

### Question 23 — Single Choice (D3: Build & Release — Pipeline Caching vs Artifacts)
A Node.js monorepo takes **9 minutes** per PR build because `npm ci` downloads 1.2 GB of `node_modules` every run. The build output (`dist/`) must later be consumed by the `Deploy` stage. Which pair of Azure Pipelines tasks solves both needs?

- A. Use **`Cache@2`** (keyed on `package-lock.json`) to speed up `npm ci`, and **`PublishPipelineArtifact@1`** / **`DownloadPipelineArtifact@2`** to pass `dist/` to the `Deploy` stage.
- B. Use `PublishBuildArtifacts@1` to store `node_modules` across PR runs, and `Cache@2` to pass `dist/` to `Deploy`.
- C. Store `node_modules` inside Git LFS and push it on every PR.
- D. Use `AzureFileCopy@5` to copy `node_modules` to Blob Storage on every `npm` run.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **`Cache@2`** caches immutable dependency folders across **different pipeline runs** (`npm` / `NuGet` / `pip`, keyed on lockfile hash), whereas **Pipeline Artifacts** (`PublishPipelineArtifact@1`) pass build outputs (`dist/`) between **stages/jobs within the same run**.
- **Why Distractors Fail:**
  - *B:* Inverted! Artifacts do not survive as a cross-run dependency cache for PR builds, and `Cache@2` is not guaranteed (cache miss is allowed)—never rely on `Cache@2` to pass required deploy artifacts between stages!
  - *C, D:* Slow and anti-pattern.

</details>

---

### Question 24 — Multiple Select (D3: Build & Release — Deployment Strategies)
Compare modern progressive deployment patterns in Azure. Which **two** statements are **true**? (Choose two.)

- A. **Feature Flags (Azure App Configuration)** decouple **code deployment** from **feature activation**, allowing incomplete features to ship dark to production and turn on for 5% of beta users without redeploying.
- B. **Rolling deployment** requires provisioning 200% duplicate production infrastructure permanently.
- C. **Canary deployment** routes a small percentage of live production traffic to the new version to observe error/latency metrics before expanding to 100%.
- D. **Blue-Green deployment** updates instances in-place one by one, making instant rollback impossible.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, C**
- **Why Correct:** Feature flags (**A**) separate deployment from release; Canary (**C**) validates a small live traffic slice before full rollout.
- **Why Distractors Fail:**
  - *B:* **Blue-Green** (not Rolling) doubles infrastructure during cutover; Rolling updates existing instances in batches.
  - *D:* **Blue-Green** enables **instant rollback** by switching the router/slot back to the idle Blue environment; it is Rolling that updates in-place.

</details>

---

### Question 25 — Single Choice (D3: Build & Release — Variable Groups & Precedence)
In an Azure Pipelines YAML file, a variable `ApiTimeout` is defined in **three** places:
1. Pipeline UI Variable (`ApiTimeout = 30`)
2. YAML root `variables:` block (`ApiTimeout: 60`)
3. Stage-level `variables:` block inside `DeployProd` (`ApiTimeout: 90`)

During a job inside `DeployProd`, if no queue-time override was entered, what value does `$(ApiTimeout)` resolve to?

- A. `30`
- B. `60`
- C. **`90`**
- D. Pipeline validation fails with a duplicate variable error.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. `90`**
- **Why Correct:** Azure Pipelines variable precedence narrows from **most specific → least specific** (Job-level > Stage-level > Pipeline-root YAML > Variable Groups/UI Variables — except queue-time settable UI overrides). Here, Stage-level (`90`) overrides YAML root (`60`) and UI (`30`).

</details>

---

### Question 26 — Hotspot: Azure Pipelines Key Vault & Variable Group Integration (D3 + D4)
You link an Azure Key Vault (`kv-prod-secrets`) to an Azure Pipelines **Variable Group** (`vg-prod-kv`) so `DbConnString` is pulled dynamically during deployment. Complete the YAML & security statements:

1. Can an inline YAML `variables:` block reference both a Variable Group and regular key-value variables in the same `variables:` section?
   `[ Yes — using '- group: vg-prod-kv' and '- name: ... / value: ...' list syntax | No — YAML syntax forbids mixing them ]`
2. Which permission must the Pipeline's Service Connection identity hold on `kv-prod-kv` (when RBAC permission model is enabled) to read secrets with **least privilege**?
   `[ Key Vault Administrator | Key Vault Secrets User | Key Vault Contributor | Owner ]`
3. By default, are Key Vault secrets retrieved via a Variable Group automatically masked (`***`) in pipeline stdout logs?
   `[ Yes — automatically masked as secret variables | No — plaintext unless manually masked ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Yes — using `- group: vg-prod-kv` and `- name: ... / value: ...` list syntax** (mapping syntax `key: val` cannot mix with `- group:`, you must switch to list syntax!).
  2. **`Key Vault Secrets User`** (RBAC data-plane read-only for secrets; *Administrator* grants full key/cert/secret write/delete, and *Contributor* only manages Vault control-plane properties, NOT reading secret values!).
  3. **Yes — automatically masked as secret variables** (though note: secret values are *not* mapped to environment variables automatically unless explicitly mapped via `env:`!).

</details>

---

### Question 27 — Multiple Select (D3: Build & Release — Container Jobs & Matrix Strategy)
A cross-platform C++ / Python SDK must be tested on **Python 3.11 and 3.12** across **Ubuntu 22.04 and Windows 2022** in parallel within a single Azure Pipelines YAML job definition, AND one specific job must execute inside a pinned `mcr.microsoft.com/dotnet/sdk:8.0` Docker container. Which **two** YAML keywords accomplish these requirements? (Choose two.)

- A. `strategy: matrix:` (defining OS/Python combinations across parallel job instances)
- B. `container:` (specifying `mcr.microsoft.com/dotnet/sdk:8.0` on the job)
- C. `strategy: parallel: 4` (slices one identical task list without variable combinations)
- D. `uses: docker://...` inside `trigger:`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** **`strategy: matrix:`** expands a job into parallel permutations of OS/runtime variables (**A**), and **`container:`** runs job steps inside a specified Docker image (**B**).
- **Why Distractors Fail:**
  - *C:* `parallel` is for test slicing (`System.TotalJobsInPhase`), not heterogeneous OS/version matrices.
  - *D:* `trigger:` has no `uses: docker://` property.

</details>

---

### Question 28 — Single Choice (D3: Build & Release — Condition Expressions)
In a multi-stage YAML pipeline:
- Stage `Build`
- Stage `Test` (`dependsOn: Build`)
- Stage `NotifyFailure` (`dependsOn: [Build, Test]`)

You want `NotifyFailure` to execute **only if either `Build` or `Test` fails (or was canceled)**, **never** when both succeed. Which `condition:` must you set on `NotifyFailure`?

- A. `always()`
- B. `failed()`
- C. **`or(failed(), canceled())`** (or `failed('Build', 'Test')` for failure only; **`not(succeeded())`** if neither canceled nor skipped should pass)
- D. `succeededOrFailed()`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. `or(failed(), canceled())`**
- **Why Correct:** `failed()` returns true only if a direct dependency *failed* (it returns false if a dependency was *canceled*). `or(failed(), canceled())` triggers strictly when `Build` or `Test` failed or was canceled, and **never** when both succeeded!
- **Why Distractors Fail:**
  - *A, D:* `always()` and `succeededOrFailed()` both run even when `Build` and `Test` **succeeded**!
  - *B:* `failed()` alone misses the *"or was canceled"* requirement.

</details>

---

### Question 29 — Single Choice (D3: Build & Release — Bicep What-If & Deployment Modes)
A pipeline deploys infrastructure using `az deployment group create` against an existing Resource Group `rg-prod` that already contains a manually created Recovery Services Vault `rsv-manual` not defined in `main.bicep`. The pipeline must preview destructive changes before deploying and **must NOT delete `rsv-manual`**. Which combination of CLI command and mode is safe?

- A. Run `az deployment group create --mode Complete`
- B. Run **`az deployment group what-if --mode Incremental`** before **`az deployment group create --mode Incremental`**
- C. Run `az deployment group what-if --mode Complete` and then `create --mode Complete`
- D. Delete `rg-prod` and recreate it on every pipeline run

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **`what-if`** previews adds/modifies/deletes without mutating Azure, and **`Incremental` mode** (the default) updates/creates resources in `main.bicep` while leaving unreferenced existing resources (`rsv-manual`) untouched!
- **Why Distractors Fail:**
  - *A, C:* **`Complete` mode** **DELETES** any resource in `rg-prod` that is not declared in `main.bicep`—wiping out `rsv-manual`!
  - *D:* Destroying `rg-prod` causes total outage and data loss.

</details>

---

### Question 30 — Drag-and-Drop Matching (D4: DevSecOps & Scanning Tools)
Match each security/compliance capability to the exact Microsoft / GitHub tool.

**Options:** `CodeQL (Code Scanning)` | `Dependabot` | `Secret Scanning with Push Protection` | `Microsoft Defender for DevOps` | `SBOM (SPDX)`

| Security Requirement | Correct Match |
| :--- | :--- |
| 1. Static Application Security Testing (SAST) analyzing source code ASTs for SQL injection, XSS, and path traversal vulnerabilities. | *(Match)* |
| 2. Software Composition Analysis (SCA) detecting vulnerable third-party npm/NuGet/PyPI packages and opening automated upgrade PRs. | *(Match)* |
| 3. Blocks a developer's `git push` in real time *before* an API token or connection string ever reaches the remote repository. | *(Match)* |
| 4. Central multi-pipeline posture console inside Defender for Cloud aggregating security findings across Azure DevOps, GitHub, and AWS/Azure environments. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **CodeQL (Code Scanning)** (SAST)
  2. **Dependabot** (SCA + automated version/security update PRs)
  3. **Secret Scanning with Push Protection** (pre-receive push block)
  4. **Microsoft Defender for DevOps** (unified DevSecOps posture dashboard)

</details>

---

### Question 31 — Single Choice (D4: Security — Self-Hosted Runner & Supply-Chain Hardening)
An open-source repository accepts Pull Requests from **public external forks** on GitHub Actions. A workflow triggered on **`pull_request_target`** currently checks out the fork's PR head (`actions/checkout` with `ref: ${{ github.event.pull_request.head.sha }}`) and runs `npm test` with access to repository `secrets.AZURE_CREDENTIALS`. Why is this a **critical security vulnerability** and how must it be fixed?

- A. It is safe because GitHub masks secrets in logs.
- B. **`pull_request_target` runs in the base repo's privileged context with secrets access**; checking out untrusted fork code lets an attacker exfiltrate `secrets` via `npm test`. Switch to **`pull_request`** (which denies secrets to forks) and never execute untrusted fork code under `pull_request_target`.
- C. Add `permissions: contents: write` to fix it.
- D. Move the workflow to `schedule:` cron only.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Classic GitHub Actions DevSecOps trap! `pull_request` isolates fork PRs with read-only `GITHUB_TOKEN` and **no repo secrets**. By contrast, **`pull_request_target`** runs with **write permissions and secret access**—checking out and executing untrusted fork code (`head.sha`) inside `pull_request_target` allows arbitrary secret theft ("pwn request").
- **Why Distractors Fail:**
  - *A:* Attackers can exfiltrate secrets over HTTPS/base64 without printing them raw to logs.
  - *C:* `contents: write` makes the blast radius *worse*.
  - *D:* Disabling PR checks altogether breaks CI validation.

</details>

---

### Question 32 — Multiple Select (D4: Security — Container & Pipeline Artifact Trust)
A regulated healthcare DevOps team builds container images in Azure Pipelines, pushes them to **Azure Container Registry (ACR)**, and deploys to AKS. They must ensure:
1. Known CVEs inside base OS layers are flagged before deployment
2. AKS refuses to run any image whose cryptographic signature wasn't signed by the CI pipeline

Which **two** capabilities satisfy these requirements? (Choose two.)

- A. Enable **Microsoft Defender for Containers** (or Trivy/ACR vulnerability scanning) in the pipeline / registry.
- B. Sign images with **Notation / Ratify + Azure Key Vault** (or Azure Policy for AKS signed-image enforcement / ACR Content Trust).
- C. Use `:latest` image tags without digests (`@sha256:...`).
- D. Grant `AcrPull` to `Anonymous`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Container vulnerability scanning (**A**) catches OS/package CVEs, and cryptographic image signing + admission verification (**B**, e.g., Notation + Ratify/Azure Policy on AKS) guarantees only pipeline-signed images run in production.
- **Why Distractors Fail:**
  - *C:* Mutable `:latest` tags violate immutability and provenance (always pin immutable tags/SHA256 digests).
  - *D:* Anonymous pull exposes proprietary images publicly.

</details>

---

### Question 33 — Single Choice (D5: Instrumentation — Application Insights & OpenTelemetry)
A distributed microservices platform runs across Azure Functions, AKS (Node.js & Python), and Azure App Service (.NET). The SRE team wants end-to-end **distributed transaction correlation** (`Application Map`), vendor-neutral telemetry SDKs, and synthetic URL pings every 5 minutes from 5 global locations to detect outages before customers notice. What should they implement?

- A. Instrument services with **OpenTelemetry** exporting to **Application Insights** (Log Analytics workspace-based) + configure Application Insights **Standard Availability Tests**.
- B. Enable VM Boot Diagnostics on AKS nodes only.
- C. Rely exclusively on Azure Activity Logs.
- D. Run `kubectl logs` manually in an Azure Pipeline once per day.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **OpenTelemetry** provides vendor-neutral distributed tracing (`traceparent`) across .NET/Node.js/Python feeding **Application Insights Application Map**, and **Standard Availability Tests** probe endpoints globally every 5 minutes.
- **Why Distractors Fail:**
  - *B, C, D:* Boot Diagnostics captures serial console/screenshots; Activity Log tracks ARM control-plane calls only; manual `kubectl logs` provides zero distributed correlation or proactive synthetic probing.

</details>

---

### Question 34 — Single Choice (D5: Instrumentation — SRE Error Budgets & Release Gates)
An SRE team defines an API Service Level Objective (SLO) of **99.9% monthly availability** (`43.2` minutes allowed error budget per 30-day month). By day 12, an unstable release consumes **100% of the monthly error budget**. According to SRE best practices on AZ-400, what automated policy should apply to CI/CD releases until the budget recovers?

- A. Disable all Application Insights alerts so the error budget resets to 100%.
- B. Freeze non-essential feature deployments via pipeline release gates, prioritizing **reliability, bug-fix, and rollback/observability** work until error budget returns.
- C. Force `AlwaysOn = false` on App Service to reduce requests.
- D. Increase alert thresholds from `1%` errors to `50%` errors.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** In SRE methodology, **Error Budgets** govern release velocity vs. stability: when the error budget is exhausted, feature releases freeze (enforced via release gates) and engineering focuses strictly on reliability improvements.
- **Why Distractors Fail:**
  - *A, D:* Hiding alerts fakes metrics instead of fixing reliability.
  - *C:* Turning off `AlwaysOn` causes cold starts and worsens availability.

</details>

---

### Question 35 — Single Choice (D1: Processes — Value Stream Mapping & Flow Metrics)
An Azure Boards Kanban team notices features sit finished in `Code Complete` for **9 days** waiting on a manual QA environment before moving to `Testing`. They want a single chart in Azure Boards to visualize **bottleneck queue buildup across columns over time**, plus the exact metric measuring time from when work *starts* (`Active`) to `Closed`. Which pair should they use?

- A. **Cumulative Flow Diagram (CFD)** and **Cycle Time**
- B. Burndown Chart and Deployment Frequency
- C. Lead Time and Change Failure Rate
- D. Code Coverage Widget and Test Plans Progress

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Cumulative Flow Diagram (CFD) and Cycle Time**
- **Why Correct:** A **Cumulative Flow Diagram (CFD)** highlights widening bands where WIP bottlenecks accumulate (`Code Complete` queue), and **Cycle Time** measures elapsed time from when a team **actively starts work** (`Active`) until completion (`Closed`), whereas *Lead Time* starts at work item *creation* (`New`).
- **Why Distractors Fail:**
  - *B, D:* Burndown tracks remaining sprint work, not per-column WIP bottlenecks; Code Coverage doesn't track Kanban column queues.
  - *C:* Lead Time starts at item creation (`New`), not when active work starts (`Active`).

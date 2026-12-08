# AZ-400 Domain 4 Brutal MCQs: Develop a Security and Compliance Plan (25 Questions)

- **Exam:** AZ-400 — Designing and Implementing Microsoft DevOps Solutions (`AZ400-D4`, 10–15% Weight)
- **Difficulty:** Brutal / OIDC, GHAS, Key Vault Secret Masking, Supply-Chain Attacks & Defender for DevOps (No duplicates from `az400-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Multiple Select, Irreversible Yes/No Series, Hot Area, Build List, Drag-and-Drop

---

### Question 1 — Single Choice (Azure Key Vault Secret Passing & Masked Environment Variable Trap)
An Azure Pipelines YAML job retrieves secret `ApiToken` from Key Vault using `AzureKeyVault@2` (or a linked Variable Group). You pass it to a downstream `bash:` script step like this:

```yaml
- task: AzureKeyVault@2
  inputs:
    azureSubscription: 'sc-oidc'
    KeyVaultName: 'kv-prod'
    SecretsFilter: 'ApiToken'
- bash: |
    echo "Checking env..."
    curl -H "Authorization: Bearer $APITOKEN" https://api.contoso.com
```

The `curl` command **fails with 401 Unauthorized** because `$APITOKEN` is **empty**! Why, and how do you fix it securely?

- A. **Secret variables are NEVER automatically mapped to OS environment variables** (unlike non-secret variables) to prevent accidental leakage via `env` dumps; you must **explicitly map it** under `env:`:
  ```yaml
  env:
    APITOKEN: $(ApiToken)
  ```
- B. `AzureKeyVault@2` only works on Windows PowerShell, never Bash.
- C. You must print `echo $(ApiToken)` first to initialize it.
- D. Set `isSecret=false` in Key Vault.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-400 secret-variable trap! For security, Azure Pipelines **excludes secret variables from automatic OS environment variable injection**! Non-secret `$(Var)` becomes `$VAR`, **secret `$(ApiToken)` does NOT become `$APITOKEN`** unless explicitly declared in the step's **`env:`** mapping!
- **Why Distractors Fail:**
  - *B:* `AzureKeyVault@2` works on Linux/macOS/Windows.
  - *C, D:* Echoing secrets or disabling secret masking risks credential leaks (though Azure masks raw secret strings, base64/split transforms could still leak).

</details>

---

### Question 2 — Single Choice (GitHub OIDC Subject Claim Isolation Trap)
You configure **Workload Identity Federation (OIDC)** between GitHub repository `contoso/payments-api` and a production Azure Managed Identity `mi-prod-deploy`. You only want workflows running inside the **`production` GitHub Environment** (which requires manual reviewer approval) to obtain an Azure Entra token—**NEVER** workflows running on feature branches or Pull Requests! Which **Federated Credential Subject (`sub`)** must you configure on `mi-prod-deploy`?

- A. `repo:contoso/payments-api:ref:refs/heads/*`
- B. **`repo:contoso/payments-api:environment:production`**
- C. `repo:contoso/*`
- D. `repo:contoso/payments-api:pull_request`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. `repo:contoso/payments-api:environment:production`**
- **Why Correct:** In GitHub OIDC JWTs, when a job declares `environment: production`, the OIDC `sub` claim becomes **`repo:<owner>/<repo>:environment:<env_name>`**! Scoping the Federated Credential to `:environment:production` prevents any unapproved branch (`refs/heads/*`) or PR job from minting a production Azure token!
- **Why Distractors Fail:**
  - *A, C, D:* Broadening `sub` to `refs/heads/*` or `pull_request` lets unapproved branches/PR workflows authenticate as `mi-prod-deploy`.

</details>

---

### Question 3 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** A security team enforces **shift-left secret hygiene** on GitHub Enterprise repositories:
1. Developers must be **blocked at `git push` time** if a commit contains an Azure Storage key, Entra client secret, or GitHub PAT.
2. If a secret bypasses push protection (e.g., an unrecognized custom pattern), automated scanning must still alert security admins on custom regex patterns.

**Proposed Solution:** You instruct developers to install a local `.git/hooks/pre-commit` script on their laptops without enabling server-side GitHub Advanced Security features.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Local `.git/hooks` aren't tracked in Git, aren't centrally audited, and can be bypassed in 1 second with `git commit --no-verify`!

</details>

---

### Question 4 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same GitHub secret-protection scenario (block known secrets on `git push` + detect custom regex patterns centrally).

**Proposed Solution:** You enable **GitHub Advanced Security (GHAS) Secret Scanning** + **Push Protection** at the repository/organization level, AND configure **Custom Secret Scanning Patterns** (regex) for internal API tokens.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** **GHAS Secret Scanning with Push Protection** intercepts `git push` on the server before known cloud/provider secrets land in Git history, while **Custom Patterns** catch proprietary internal token formats and alert security admins! *(Note: GitHub Advanced Security for Azure DevOps provides the exact same Secret Scanning + Push Protection + CodeQL + Dependency Scanning inside Azure Repos!)*

</details>

---

### Question 5 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same GitHub secret-protection scenario, except you enable **Dependabot Alerts** only (without Secret Scanning or Push Protection).

Does Dependabot Alerts meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** **Dependabot** performs **Software Composition Analysis (SCA)** for vulnerable third-party dependencies (`package.json`, `requirements.txt`, etc.)—it does **NOT** scan commits for leaked passwords/API keys or block `git push`!

</details>

---

### Question 6 — Hotspot: Pinning Third-Party GitHub Actions Against Supply-Chain Attacks
A security audit warns that `uses: third-party-org/deploy-tool@v2` can be hijacked if the external maintainer force-pushes malicious code to the mutable `@v2` Git tag. Complete the supply-chain hardening rule:

1. How should third-party actions be referenced in `.github/workflows/*.yml` to guarantee **immutable** code execution?
   `[ Pin to the full 40-character commit SHA (e.g., @a81bbbf8298c0fa03ea29cdc473d45769f953675) | Pin to @main | Pin to @latest ]`
2. Which GitHub organization/repo setting enforces that developers can **only** execute approved actions (e.g., `actions/*` and specific SHA-pinned partner actions)?
   `[ Settings → Actions → General → Actions permissions (Allow select actions and reusable workflows) | Branch Protection Squash Merge | Dependabot ignore ]`
3. Which tool automatically opens PRs to keep those pinned SHA references updated safely when new verified releases ship?
   `[ Dependabot version updates (package-ecosystem: "github-actions") | CodeQL | Azure Key Vault ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Pin to the full 40-character commit SHA** (Git tags like `@v2` and branches like `@main` are mutable; commit SHAs are immutable!)
  2. **Settings → Actions → General → Actions permissions (`Allow select actions`)**
  3. **Dependabot version updates (`package-ecosystem: "github-actions"`)**

</details>

---

### Question 7 — Multiple Select (SAST vs. DAST vs. SCA in CI/CD)
You are designing a DevSecOps pipeline for a public-facing banking web API. Compliance requires **SAST** during PR builds, **SCA** for third-party packages, and **DAST** against a running staging instance before production approval. Which **two** statements accurately match these tools to their pipeline stages? (Choose two.)

- A. Run **SAST (CodeQL / SonarQube)** and **SCA (Dependabot / Trivy / GHAS Dependency Scanning)** **during CI / PR build** against source code & dependency manifests before deploying anywhere.
- B. Run **DAST (OWASP ZAP / automated penetration scanner)** **after deploying to an isolated QA/Staging environment** against the live running HTTP endpoints.
- C. Run DAST on uncompiled `.cs`/`.py` source files during `git commit`.
- D. Run SAST only *after* deploying to production.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** **SAST** (analyzes source code statically) and **SCA** (analyzes package dependencies) shift-left into **CI/PR builds** (**A**). **DAST** probes a **live running application** for runtime HTTP/auth/header/XSS flaws, so it runs **post-deploy in Staging** before Prod promotion (**B**).
- **Why Distractors Fail:**
  - *C, D:* DAST cannot run on uncompiled static files without a live web server, and running SAST only in Prod defeats shift-left security.

</details>

---

### Question 8 — Single Choice (Key Vault Access Control: RBAC vs. Vault Access Policy & Network Isolation)
An Azure Pipelines Microsoft-hosted agent (`ubuntu-latest`) must read secrets from `kv-prod`, which has **Public network access = Disabled** (only a Private Endpoint inside `vnet-prod` exists). When the pipeline runs `AzureKeyVault@2`, it fails with `Client address is not authorized / ForbiddenByFirewall`. What is the cleanest enterprise fix?

- A. Switch from Microsoft-hosted public agents to a **self-hosted / VMSS Agent Pool inside `vnet-prod`** (or peered VNet) so the pipeline agent resolves and reaches `kv-prod` over its **Private Endpoint**!
- B. Open `kv-prod` firewall to `0.0.0.0/0` permanently.
- C. Store all production secrets in plaintext inside `azure-pipelines.yml`.
- D. Disable `AllowTrustedServices` on Key Vault.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-400 + networking security intersection! Public Microsoft-hosted agents have dynamic public IPs and **cannot reach Private-Endpoint-only Key Vaults**. Running a **self-hosted / VMSS / Managed DevOps Pool agent inside the VNet** keeps `kv-prod` 100% private!
- **Why Distractors Fail:**
  - *B, C, D:* Opening `0.0.0.0/0` or hardcoding plaintext secrets violates security; disabling trusted services breaks Azure platform services.

</details>

---

### Question 9 — Build List / Sequence Ordering (Automated SBOM Generation & Provenance)
A software vendor selling to US federal agencies (Executive Order 14028) must generate a signed **Software Bill of Materials (SBOM)** for every production build artifact and attach it immutably to the release. Place the **4 steps** in order:

**Pool:**
1. Restore exact locked dependencies (`npm ci` / `dotnet restore --locked-mode`) and build the release binary/container image.
2. Run Microsoft's **`sbom-tool`** (`ManifestTool` / `AzureArtifactsSBOM` or `syft`) against the build output directory to generate an **SPDX 2.2 / CycloneDX JSON** SBOM file.
3. Cryptographically sign the SBOM/container artifact (e.g., **Notation / Cosign** with Key Vault key via OIDC).
4. Publish/attach the SBOM + signature alongside the artifact in **Azure Artifacts / ACR / GitHub Releases** for downstream verification.
5. *(Distractor)* Manually type library names into a Word document once a year.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Important:** Microsoft's open-source `sbom-tool` (built into Azure Pipelines / GitHub Actions) generates SPDX 2.2 manifests directly from restored build dependencies automatically on every build.

</details>

---

### Question 10 — Single Choice (GitHub Environments Protection Rules & Secret Scoping)
A repo has `staging` and `production` jobs. Developers must be free to deploy to `staging` anytime, **but only release-manager team members** may approve `production` deployments, and `secrets.PROD_API_KEY` must **NEVER** be readable by jobs targeting `staging` or feature branches. Where do you store `PROD_API_KEY` and configure the approval?

- A. Store `PROD_API_KEY` as a **Repository Secret** and check `$GITHUB_REF` in bash.
- B. Create a **GitHub Environment named `production`**, configure **Required Reviewers** + **Deployment branch policy (`main` only)** on `production`, store `PROD_API_KEY` as an **Environment Secret** inside `production`, and set `environment: production` on the deploy job.
- C. Put `PROD_API_KEY` in `vars.PROD_API_KEY` (Configuration Variables are plaintext!).
- D. Put `PROD_API_KEY` in `.env` committed to `main`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **GitHub Environment Secrets** are **gated by Environment Protection Rules** (Required Reviewers + Deployment Branch restrictions)—the secret is never injected into the runner until the branch check AND manual reviewer approval pass!
- **Why Distractors Fail:**
  - *A:* Repository Secrets are accessible to *any* non-fork workflow in the repo, including `staging` or feature-branch workflows!
  - *C, D:* `vars.*` are plaintext variables (not encrypted secrets), and `.env` in Git leaks credentials.

</details>

---

### Question 11 — Drag-and-Drop Matching (Secretless Auth & Scanning Scope)
Match each Microsoft security mechanism to what it actually inspects or secures.

**Options:** `CodeQL` | `Dependabot Security Updates` | `Workload Identity Federation (OIDC)` | `Azure Key Vault RBAC (Key Vault Secrets User)` | `License Compliance Policy (Open Source)`

| Security Requirement | Correct Match |
| :--- | :--- |
| 1. Flag GPL-3.0 copyleft npm packages that violate proprietary commercial redistribution rules before release. | *(Match)* |
| 2. Eliminate static `AZURE_CLIENT_SECRET` strings from GitHub Actions and Azure Pipelines Service Connections. | *(Match)* |
| 3. Grant a pipeline identity read-only access to fetch secrets from Key Vault without granting key/cert delete permissions. | *(Match)* |
| 4. Automatically open a Pull Request bumping `lodash` from `4.17.19` to `4.17.21` when a critical CVE is published. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **License Compliance Policy (Open Source)** (e.g., Mend/WhiteSource/FOSSA/GHAS dependency review action)
  2. **Workload Identity Federation (OIDC)**
  3. **Azure Key Vault RBAC (`Key Vault Secrets User`)**
  4. **Dependabot Security Updates**

</details>

---

### Question 12 — Single Choice (Azure DevOps Security: Pipeline Access to Service Connections & Environments)
Inside an Azure DevOps Project, 10 different YAML pipelines exist. Only **one specific pipeline (`deploy-prod.yml`)** on branch `main` should ever be authorized to use the **`sc-prod-azure`** Service Connection. How do you stop the other 9 pipelines from referencing `sc-prod-azure`?

- A. Disable **"Grant access permission to all pipelines"** on `sc-prod-azure`, authorize **only `deploy-prod.yml`** under **Pipeline permissions**, and add a **Branch control check (`refs/heads/main`)** under **Approvals and checks**.
- B. Rename `sc-prod-azure` to `sc-secret-123` and keep it secret.
- C. Trust developers not to type `sc-prod-azure` in other YAML files.
- D. Remove `Contributor` from the Managed Identity completely (breaks `deploy-prod.yml` too).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Azure DevOps **Protected Resources** (Service Connections, Environments, Variable Groups, Agent Pools) enforce **Pipeline Permissions** (restricting *which YAML pipelines* can use the resource) and **Branch Control** (restricting *which Git branches* can access it)!
- **Why Distractors Fail:**
  - *B, C:* Security by obscurity fails immediately.
  - *D:* Removing RBAC breaks the legitimate production deployment.

</details>

---

### Question 13 — Multiple Select (Azure Policy Compliance Gates in CI/CD)
A governance team wants CI/CD pipelines to **detect and block non-compliant Bicep/ARM deployments BEFORE** deploying to production, AND block releases if production resources recently drifted out of Azure Policy compliance. Which **two** mechanisms implement Azure Policy gates in Azure Pipelines? (Choose two.)

- A. Add the **Check Azure Policy compliance** gate on the production **Environment** (queries Azure Policy compliance state before releasing).
- B. Run `az deployment group what-if` / **PSRule for Azure** (or Checkov/tfsec) in the CI build stage to fail the PR if Bicep/Terraform violates security/policy baselines (e.g., public blob access enabled).
- C. Disable Azure Policy `Deny` in production so releases never fail.
- D. Use `git tag -f` on every commit.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Combining **Environment Check Azure Policy compliance** (**A**) with **shift-left IaC static policy scanning (PSRule/Checkov/what-if)** (**B**) catches misconfigurations both in PRs and at release time.
- **Why Distractors Fail:**
  - *C, D:* Disabling policy weakens security; tagging does not check compliance.

</details>

---

### Question 14 — Hotspot: GitHub Advanced Security CodeQL Workflow Configuration
Complete this GitHub Actions CodeQL workflow so it scans **C# (`csharp`)** and **JavaScript (`javascript-typescript`)** on PRs and weekly schedules, and uploads SARIF findings to the GitHub **Security** tab:

```yaml
on:
  pull_request:
    branches: [main]
  schedule:
    - cron: '0 3 * * 1'

permissions:
  [ Dropdown 1 ]: write
  actions: read
  contents: read

jobs:
  analyze:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        language: ['csharp', 'javascript-typescript']
    steps:
      - uses: actions/checkout@v4
      - uses: github/codeql-action/[ Dropdown 2 ]@v3
        with:
          languages: ${{ matrix.language }}
      - uses: github/codeql-action/[ Dropdown 3 ]@v3
      - uses: github/codeql-action/analyze@v3
```

- **Dropdown 1:** `security-events` | `id-token` | `checks`
- **Dropdown 2:** `init` | `start` | `setup`
- **Dropdown 3:** `autobuild` | `compile` | `scan`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `security-events` (`security-events: write` is required to upload SARIF CodeQL results to the GitHub Security Code Scanning tab!)
  - **Dropdown 2:** `init` (`github/codeql-action/init`)
  - **Dropdown 3:** `autobuild` (`github/codeql-action/autobuild` automatically builds compiled languages like C#/Java/Go/C++ before `analyze`!).

</details>

---

### Question 15 — Single Choice (Managing Self-Hosted Runner Security for Public vs. Private Repos)
An enterprise considers connecting a **persistent self-hosted runner VM inside their corporate internal network** to a **public GitHub repository** that accepts Pull Requests from external internet contributors. Why does Microsoft / GitHub strongly warn **NEVER** to attach self-hosted runners to public repositories?

- A. Public PR contributors can modify workflow files or test scripts in their fork to **execute arbitrary shell code directly on the internal self-hosted runner**, pivoting into the corporate network or reading leftover tokens/caches!
- B. Self-hosted runners do not support Linux.
- C. Public repos cannot run GitHub Actions at all.
- D. Self-hosted runners cost \$500/minute on public repos.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic GitHub Actions runner security rule: Any external user opening a PR/fork against a public repo can trigger malicious build/test code—if it executes on a persistent internal **self-hosted runner**, attackers gain RCE inside your private network and across shared runner disks!
- **Why Distractors Fail:**
  - *B, C, D:* Self-hosted runners support Linux/Windows/macOS and incur no GitHub-hosted minute billing; public repos get free GitHub-hosted runners.

</details>

---

### Question 16 — Single Choice (Microsoft Defender for Cloud DevOps Security & Code-to-Cloud Contextualization)
Your CISO wants a single pane of glass inside the **Azure Portal** that correlates **GitHub Advanced Security (GHAS)** and **GitHub Advanced Security for Azure DevOps (GHAzDO)** findings (CodeQL SAST, Dependabot SCA, IaC Bicep/Terraform misconfigurations, exposed secrets) directly with **live internet-exposed AKS pods and VMs** running in production (**code-to-cloud attack path analysis**), AND posts automated security pull-request annotations back to developers. What must you configure?

- A. Onboard **Microsoft Defender for Cloud → Environment settings → Add DevOps connectors** for **GitHub** and **Azure DevOps** (installing the Microsoft Security DevOps / Defender app and enabling PR annotations for IaC/SAST findings).
- B. Export weekly CSV screenshots from GitHub to an Azure File Share.
- C. Deploy Azure Traffic Manager in front of `dev.azure.com`.
- D. Assign the `Billing Reader` role to GitHub Dependabot.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Directly tests AZ-400 Domain 4's explicit objectives *"Configure Microsoft Defender for Cloud DevOps Security"* and *"Integrate GitHub Advanced Security with Microsoft Defender for Cloud"*:
  - Connecting **GitHub / Azure DevOps / GitLab** via **Defender for Cloud DevOps Connectors** unifies repository posture, secret/dependency/CodeQL findings, **PR annotations**, and **Defender CSPM code-to-cloud attack paths** (prioritizing vulnerabilities actually running on internet-exposed cloud workloads!).

</details>

---

### Question 17 — Hotspot: GitHub Advanced Security (GHAS / GHAzDO) Secret Scanning & Push Protection
Complete the **Secret Scanning & Push Protection** behavior in **GitHub Advanced Security** (both on GitHub Enterprise and Azure Repos GHAzDO):

```text
1. Exact Mechanism That Rejects a `git push` on the Command Line BEFORE a High-Confidence Azure Storage Key or Entra Client Secret Ever Enters Remote Repository History: [ Secret Scanning Push Protection / Post-merge nightly Trivy scan / .gitignore ]
2. How an Organization Detects Proprietary Internal API Token Formats (e.g., `CONTOSO_LIVE_[A-Z0-9]{32}`) in Addition to Built-In Partner Patterns: [ Define Custom Patterns (regular expressions) at the Repository or Organization/Enterprise level / Edit git-credential-manager locally / Enable Git LFS ]
3. Audit Trail Behavior When a Developer Selects "It's used in tests / False positive" to Bypass a Push Protection Block (When Delegated Bypass Is Allowed): [ Push succeeds AND generates an immutable security alert/audit event notifying security admins (or requires formal bypass-approval request if Delegated Bypass Controls enforce reviewer sign-off!) / Bypass is completely silent and invisible to org admins ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`Secret Scanning Push Protection`** *(Pre-receive server-side hook blocking high-confidence secrets **before** commit objects are accepted into the remote repo—eliminating expensive `git filter-repo` cleanups!)*
  2. **`Define Custom Patterns (regular expressions) at the Repository or Organization/Enterprise level`** *(Supports dry-run testing against historical commits before enabling Push Protection enforcement!)*
  3. **`Push succeeds AND generates an immutable security alert/audit event notifying security admins (or requires formal bypass-approval request if Delegated Bypass Controls enforce reviewer sign-off!)`**

</details>

---

### Question 18 — Single Choice (Running CodeQL Analysis Inside a Custom Container & Query Suites)
An enterprise C++ build requires an intricate legacy toolchain pre-packaged inside a custom Docker container `myacr.azurecr.io/cpp-builder:v4`, AND the AppSec team wants CodeQL to detect **not only high-precision default CVEs** (`default` suite) **but also lower-severity security heuristics and maintainability/code-quality queries**. According to AZ-400's explicit objective *"configuring an action to run CodeQL analysis in a container"*, how must the GitHub Actions job be configured?

- A. Run the job inside **`container: image: myacr.azurecr.io/cpp-builder:v4`** (ensuring `git` and CodeQL runtime prerequisites exist or letting `github/codeql-action/init@v3` inject the bundle into the job container), pass **`queries: security-and-quality`** (or `security-extended`) to `github/codeql-action/init@v3`, execute the custom C++ build command between `init` and `analyze`, and run `github/codeql-action/analyze@v3`.
- B. Run `github/codeql-action/analyze@v3` *before* `github/codeql-action/init@v3` without compiling the C++ source code.
- C. Set `permissions: security-events: none` so SARIF upload is blocked.
- D. CodeQL cannot run inside containerized GitHub Actions jobs (`container:`) and only supports interpreted Python.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. GitHub Actions supports running the entire CodeQL job inside **`container:`** so compiled C/C++/Java toolchains match the exact build image (`init → custom build command → analyze`).
  2. Built-in CodeQL query suites:
     - `default`: fast, high-confidence, high-precision security queries.
     - `security-extended`: broader severity/precision security queries.
     - **`security-and-quality`**: `security-extended` **plus** maintainability and reliability code-quality queries!

</details>

---

### Question 19 — Multiple Select (Dependabot Alerts, Security Updates, Version Updates & Open-Source License Compliance)
A fintech firm must automate open-source Software Composition Analysis (SCA) on GitHub so that:
1. Known vulnerable NuGet/npm transitive packages automatically generate remediation Pull Requests,
2. All non-vulnerable dependencies also stay reasonably up to date weekly, and
3. Any Pull Request attempting to introduce a restrictive **`GPL-3.0` or `AGPL-3.0` copyleft license** is **automatically blocked from merging**.

Which **three** native GitHub features accomplish all three goals? (Choose three.)

- A. Enable **Dependency Graph + Dependabot alerts + Dependabot security updates** to automatically open targeted PRs upgrading vulnerable dependencies to the minimum patched version.
- B. Check in a **`.github/dependabot.yml`** configuration file (`package-ecosystem: "nuget"` / `"npm"`, `schedule: interval: "weekly"`) to enable **Dependabot version updates** for keeping non-vulnerable packages current.
- C. Add the **`actions/dependency-review-action@v4`** step on `pull_request` workflows configured with **`deny-licenses: ['GPL-3.0', 'AGPL-3.0']`** (and `fail-on-severity: high`) enforced as a required PR status check!
- D. Disable `.github/dependabot.yml` and manually inspect `node_modules` license `.txt` files once a year.
- E. Rely solely on `github/codeql-action` (CodeQL SAST automatically blocks `AGPL-3.0` open-source licenses without Dependency Graph).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B, C**
- **Why Correct:** Crucial AZ-400 D4 distinction across GitHub's dependency & license tooling:
  - **Dependabot Security Updates** (**A**) fix *only* dependencies with active CVE advisories (no `dependabot.yml` strictly required once toggled on, though customizable).
  - **Dependabot Version Updates** (**B**) require **`.github/dependabot.yml`** and proactively bump *all* outdated dependencies on a schedule even without CVEs.
  - **`actions/dependency-review-action`** (**C**) diffs the Dependency Graph on PRs before merge—blocking newly introduced **CVEs** AND disallowed **SPDX open-source licenses (`GPL-3.0`, `AGPL-3.0`)**! (Third-party enterprise alternatives tested conceptually include **Mend [formerly WhiteSource]**, **FOSSA**, **Snyk**, and **Black Duck**.)

</details>

---

### Question 20 — Build List / Sequence Ordering (End-to-End Container Image Supply-Chain Trust: Scan, Quarantine, Sign & Gate)
Arrange the **4 steps** to enforce zero-trust **container image scanning, signing, and Kubernetes admission verification** from CI build to production **Azure Kubernetes Service (AKS)**:

**Candidate Steps:**
1. Build the container image in CI and run **`Trivy` / `Microsoft Defender for Containers`** vulnerability scanning—failing the pipeline immediately if `CRITICAL` or `HIGH` unpatched OS/library CVEs are found.
2. Push the passing image by immutable **`@sha256:` digest** to private **Azure Container Registry (ACR)** and cryptographically sign the OCI image digest using **`Notation` (`oras`/`notation sign` with an Azure Key Vault certificate)** or **`Sigstore Cosign`**.
3. Attach the signed **SPDX / CycloneDX SBOM** attestation alongside the image inside ACR as an OCI artifact.
4. Configure **Ratify + Gatekeeper (Azure Policy for AKS)** admission controller on the AKS cluster to **reject (`Deny`) any `Pod` deployment** whose image lacks a valid cryptographic signature from your corporate Key Vault root or uses a mutable `:latest` tag!
5. *(Distractor)* Allow anonymous unsigned `docker.io` images running with `hostNetwork: true` and `privileged: true` in production namespaces.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4** *(Steps 2 & 3 both attach OCI artifacts/signatures in ACR prior to Step 4 AKS admission verification!)*
- **Why Correct:** Combines **CI Vulnerability Scanning (`Trivy`/Defender)** → **Cryptographic Signing (`Notation` + Key Vault / `Cosign`)** → **OCI SBOM Attestation** → **Runtime Kubernetes Admission Control (`Ratify` + `Gatekeeper`)**.

</details>

---

### Question 21 — Single Choice (Eliminating Personal Access Token [PAT] Sprawl in Enterprise Azure DevOps)
A security audit reveals developers have created 340 full-scoped, 1-year **Personal Access Tokens (PATs)** in Azure DevOps, creating massive credential-leak risk when employees change roles or laptops are compromised. Assuming your Azure DevOps organization is connected to **Microsoft Entra ID**, which **two** enterprise governance controls enforce least-privilege token hygiene?

- A. Enable **Microsoft Entra Tenant Policies in Azure DevOps Organization Settings → Policies** to **restrict creation of full-scoped PATs, restrict global cross-org PATs, and cap maximum PAT lifespan (e.g., 7–30 days)**, while migrating automated pipelines and integrations to **Workload Identity Federation (Service Principals / Managed Identities)** and short-lived **Microsoft Entra OAuth bearer tokens (`az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798`)**!
- B. Disconnect the Azure DevOps organization from Microsoft Entra ID and switch to personal Microsoft Accounts (`@outlook.com`).
- C. Store one shared Organization Owner PAT inside a public Wiki page so individual developers stop creating their own.
- D. Disable HTTPS on Azure DevOps REST APIs.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Azure DevOps provides built-in **PAT Lifecycle Management policies** for Entra-backed organizations (blocking full-scoped PATs, blocking multi-org global PATs, enforcing short maximum lifetimes, and revoking leaked PATs automatically via secret scanning) while replacing PATs altogether with **Managed Identities / Service Principals issuing 1-hour Entra tokens** for Azure DevOps resource ID `499b84ac-1321-427f-aa17-267ca6975798`!

</details>

---

### Question 22 — Single Choice (Azure App Configuration + Key Vault References + Sentinel-Key Dynamic Refresh)
Your `.NET` microservices store **non-secret settings and Feature Flags** in **Azure App Configuration** and **sensitive database passwords/API keys** in **Azure Key Vault**. You want developers to read **both** through a single unified `IConfiguration` provider in code, **rotate secrets and configuration values dynamically with zero pod/app restarts**, and ensure **Azure App Configuration itself never stores a copy of the plaintext secret bytes**. How does this architecture work?

- A. Create **Key Vault References** inside Azure App Configuration (which store only the **URI pointer** `https://mykv.vault.azure.net/secrets/DbPassword`, NEVER the secret value), grant the **application's Managed Identity** both **`App Configuration Data Reader`** on App Configuration AND **`Key Vault Secrets User`** directly on Key Vault, and configure a **`Sentinel` key** with `ConfigureRefresh` (`Register("App:Sentinel", refreshAll: true)`) so updating the sentinel atomically reloads configuration & rotated secrets in memory without restarting!
- B. Grant *Azure App Configuration's* identity access to Key Vault while revoking the application's access to Key Vault (App Configuration proxies and caches plaintext Key Vault secrets).
- C. Copy plaintext Key Vault secrets directly into App Configuration standard key-values via a nightly cron script.
- D. Require a full AKS node reboot every time a feature flag toggles.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct (Brutal AZ-400 & AZ-204 Trap!):** Look closely at why *B* fails! An **Azure App Configuration Key Vault Reference** stores **only the secret URI metadata**—App Configuration **NEVER fetches or proxies the secret on the app's behalf**! At runtime, the **client application SDK itself** authenticates directly to **both** Azure App Configuration AND Azure Key Vault using the **application's own Managed Identity**! And the **Sentinel Key pattern** prevents half-updated multi-key race conditions by triggering atomic in-memory reload only after all related keys are updated and the sentinel version bumps.

</details>

---

### Question 23 — Single Choice (Azure Pipelines `extends:` Required Template Check Against Rogue YAML Exfiltration)
A developer opens a topic branch `feature/test` in a repository that has access to a production ARM Service Connection `sc-azure-prod`. What stops a malicious insider from editing `azure-pipelines.yml` on `feature/test` to inject `az keyvault secret list` using `sc-azure-prod` and printing production secrets before any PR is even merged?

- A. Disable *"Grant access permission to all pipelines"* on `sc-azure-prod`, AND configure an **Approvals and checks → Required template** check on `sc-azure-prod` (and on the `prod` Environment) enforcing that any pipeline consuming `sc-azure-prod` **MUST `extends:` from `templates/approved-secure-deploy.yml@security-templates-repo` on `refs/heads/main`** (plus a **Branch control** check allowing only `refs/heads/main`)!
- B. Put a comment `# DO NOT EDIT` at line 1 of `azure-pipelines.yml`.
- C. Use runtime `$( )` variables instead of compile-time `${{ }}` parameters.
- D. Rename the service connection to `sc-hidden`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** The gold-standard Azure Pipelines zero-trust pattern! Placing **Branch Control** (`refs/heads/main` only) + **Required Template** check directly on the **Service Connection / Environment / Agent Pool** forces Azure DevOps to reject **at compile time** any pipeline run that does not **`extends:`** your centrally governed, read-only security repository template—preventing arbitrary YAML branch injection!

</details>

---

### Question 24 — Drag-and-Drop Matching (AppSec Scanning Taxonomy & Placement in CI/CD)
Match each automated security scan type to its exact mechanism and optimal pipeline stage.

| Security Scan Type | Mechanism & Pipeline Placement |
| :--- | :--- |
| 1. **SAST** (Static Application Security Testing — e.g., CodeQL, SonarQube, Semgrep) | `[ Match A ]` |
| 2. **SCA** (Software Composition Analysis — e.g., Dependabot, Mend, GitHub Dependency Review) | `[ Match B ]` |
| 3. **DAST** (Dynamic Application Security Testing — e.g., OWASP ZAP / ZAP Baseline Action) | `[ Match C ]` |
| 4. **IaC Policy Scanning** (e.g., Checkov, PSRule for Azure, Terrascan, Microsoft Security DevOps `MSDO`) | `[ Match D ]` |

*Choices:*
- `Analyzes unexecuted application source code / AST during CI PR builds to detect SQL injection, XSS sinks, and insecure cryptography without running the app`
- `Inspects package manifests/lockfiles (package-lock.json, packages.lock.json) against CVE vulnerability databases and SPDX license policies during PR/CI`
- `Probes a live running ephemeral staging/review deployment over HTTP/HTTPS from the outside like an attacker to uncover runtime auth, header, and injection flaws before prod swap`
- `Validates Bicep, ARM, Terraform, and Kubernetes manifests pre-deployment in CI against CIS/Well-Architected security baselines (e.g., public storage or missing HTTPS)`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 (`SAST`) →** `Analyzes unexecuted application source code / AST during CI PR builds...`
  - **2 (`SCA`) →** `Inspects package manifests/lockfiles against CVE vulnerability databases and SPDX license policies...`
  - **3 (`DAST`) →** `Probes a live running ephemeral staging/review deployment over HTTP/HTTPS...` *(Cannot run during pure source-only CI—requires a deployed running endpoint!)*
  - **4 (`IaC Policy Scanning`) →** `Validates Bicep, ARM, Terraform, and Kubernetes manifests pre-deployment in CI...`

</details>

---

### Question 25 — Single Choice (Zero-Downtime TLS Certificate Auto-Rotation via Azure Key Vault)
Three internet-facing workloads (**Azure App Service**, **Azure Application Gateway v2**, and **Azure Front Door**) use custom wildcard TLS certificates (`*.contoso.com`) that expire every 90 days. Last year, a manual renewal oversight caused a 2-hour production TLS outage. Which architecture achieves **fully automated, zero-downtime TLS certificate renewal and synchronization**?

- A. Configure an integrated Certificate Authority issuer (such as DigiCert/GlobalSign or automated ACME renewal pipeline) inside **Azure Key Vault Certificates** with an auto-rotation policy (e.g., renew at 80% lifetime), and link App Service, Application Gateway v2, and Front Door to reference the **versionless Key Vault certificate secret URI** (`https://mykv.vault.azure.net/secrets/wildcard-cert` without a trailing version GUID!) authenticated via **User-Assigned / System-Assigned Managed Identity** (granted `Key Vault Secrets User` / `Certificate User`).
- B. Pin the hardcoded certificate **version GUID** (`.../secrets/wildcard-cert/7a9f3b...`) on Application Gateway and App Service so they never pick up new renewals automatically.
- C. Email `.pfx` files and passwords to operations staff every 89 days to upload manually in the Portal.
- D. Disable HTTPS (`httpsOnly: false`) so expired certificates stop breaking browsers.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic Azure Key Vault certificate integration trap! Referencing a **pinned version GUID** (*B*) prevents services from automatically pulling rotated certificates! Referencing the **versionless secret/certificate identifier** with a **Managed Identity** lets App Service, Application Gateway v2, and Front Door poll and hot-reload the latest renewed Key Vault certificate automatically with **zero downtime**!

</details>


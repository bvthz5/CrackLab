# AZ-400 Domain 2 Brutal MCQs: Design and Implement a Source Control Strategy (25 Questions)

- **Exam:** AZ-400 — Designing and Implementing Microsoft DevOps Solutions (`AZ400-D2`, 10–15% Weight)
- **Difficulty:** Brutal / Git Internals, Branch Policies, Rulesets, LFS, Monorepo & TFVC Migration (No duplicates from `az400-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Multiple Select, Irreversible Yes/No Series, Hot Area, Build List, Drag-and-Drop

---

### Question 1 — Single Choice (PR Build Validation Expiration Trap)
In Azure Repos, branch policy for `main` has **Build Validation** enabled with a **12-hour policy expiration** (`Expire when source branch updates` = **Off**, `Immediate` = **Off**). At `09:00`, PR #40 passes its CI build. At `14:00`, another PR (#39) merges a breaking API signature change into `main`. At `15:00`, PR #40 is still marked **"Build succeeded"** and merges into `main`, breaking `main`! Which Build Validation setting prevents this?

- A. Increase build expiration from 12 hours to 7 days.
- B. Set **Build Expiration** to **Immediately when `main` is updated** (or in GitHub Branch Protection, enable **Require branches to be up to date before merging**).
- C. Disable Build Validation on `main` and run CI only weekly.
- D. Set `Reset code reviewer votes when there are new changes` to Off.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** When **Build Expiration = Immediately when `main` is updated** (Azure Repos) or **Require branches to be up to date before merging** (GitHub), any merge into `main` invalidates stale PR build results—forcing PR #40 to re-run CI against the updated `main` before merging!
- **Why Distractors Fail:**
  - *A:* Increasing expiration to 7 days makes stale merges *more* likely.
  - *C, D:* Disabling validation or vote resets compromises `main` stability.

</details>

---

### Question 2 — Single Choice (Resetting Approvals on New Force-Pushes)
A developer opens a PR, gets two senior engineer approvals, and **then pushes a malicious/unreviewed commit** just before clicking Complete/Merge. Which Azure Repos / GitHub branch rule stops an approved PR from merging unreviewed new code?

- A. **Reset code reviewer votes when there are new changes** (Azure Repos) / **Dismiss stale pull request approvals when new commits are pushed** (GitHub)
- B. Allow requestors to approve their own changes
- C. Set Merge Type to `Fast-forward`
- D. Enable `Git LFS`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Both Azure Repos (*Reset code reviewer votes when there are new changes*) and GitHub (*Dismiss stale pull request approvals when new commits are pushed*) invalidate prior approvals the moment new commits arrive—requiring fresh review!
- **Why Distractors Fail:**
  - *B:* Allowing self-approval weakens security further.
  - *C, D:* Fast-forward merge and Git LFS do not reset stale PR reviews.

</details>

---

### Question 3 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** A 15-GB enterprise monorepo contains 10 years of commit history and `50,000` files across 20 microservices. Build agents running on CI currently spend **11 minutes** just running `git clone` before compiling a 2-MB Python service under `services/billing/`. You must **drastically cut CI checkout time** without deleting repository history.

**Proposed Solution:** You configure `actions/checkout@v4` with **`fetch-depth: 0`** in GitHub Actions (or `fetchDepth: 0` in Azure Pipelines).

Does this speed up checkout?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** `fetch-depth: 0` fetches the **entire 10-year Git commit history** (slowest possible clone!). Shallow cloning uses `fetch-depth: 1`!

</details>

---

### Question 4 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same 15-GB monorepo checkout-speed problem (`services/billing/` is only 2 MB).

**Proposed Solution:** You configure **shallow clone (`fetch-depth: 1` / `fetchDepth: 1`)** paired with **Git Sparse Checkout** (`sparse-checkout: services/billing`) so the runner fetches only the latest commit snapshot and checks out only the `services/billing` directory.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** **Shallow clone (`fetch-depth: 1`)** skips 10 years of historical commits, and **Sparse Checkout** materializes only `services/billing/` on disk—cutting 11-minute clones down to seconds while preserving full history on the server! *(Note: Beware that shallow clones break tools needing git log depth like GitVersion/SonarQube blame unless `fetch-depth: 0` is selectively used for those jobs.)*

</details>

---

### Question 5 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same 15-GB monorepo checkout-speed problem, except the team also wants **GitVersion / SonarQube PR blame analysis** to inspect full branch divergence history inside `services/billing/`.

**Proposed Solution:** You keep `fetch-depth: 1` for the SonarQube job.

Does SonarQube PR blame / GitVersion work accurately with `fetch-depth: 1`?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** **Classic AZ-400 CI trap!** Both **GitVersion** (SemVer tag/ancestor calculation) and **SonarQube** (blame/new-code diffing) fail or warn on shallow clones (`fetch-depth: 1`) because commit ancestors/tags are missing—they require `fetch-depth: 0` (or `fetchTags: true`).

</details>

---

### Question 6 — Single Choice (Monorepo vs. Multi-Repo Trade-Off)
An organization is splitting a monolithic backend into **18 independent microservices** owned by autonomous teams with different release cadences, strict per-team access boundaries (Team A must never read Team B's proprietary fraud-scoring source code), and separate language toolchains. Which repo strategy fits **best**?

- A. Single Monorepo inside one Git repo (Git permissions apply at repo level, not strict read-blocking per subfolder)
- B. **Multi-Repo strategy** (separate Git repositories per service/bounded context, using **Azure Artifacts / GitHub Packages** to share versioned contracts/SDKs)
- C. Submodules inside a single TFVC depot
- D. Storing all 18 services as branches (`branch-svc1`, `branch-svc2`) inside one repo

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Native Git **cannot restrict `git clone` read permissions by subdirectory** inside a single monorepo! When strict read isolation between teams and independent release lifecycles are required, **Multi-Repo + Package Feeds** is the standard DevOps architecture.
- **Why Distractors Fail:**
  - *A:* Anyone with Read access to a Git repo clones the entire repo (including Team B's subfolder).
  - *C, D:* Using branches for separate microservices or legacy TFVC is an anti-pattern.

</details>

---

### Question 7 — Hotspot: Git CLI Operations (`rebase`, `cherry-pick`, `bisect`, `reflog`)
Match the exact Git command to each developer emergency:

1. A bug appeared somewhere between tag `v2.1.0` (known good) and `HEAD` (broken, 250 commits later). Which command uses binary search across commits to pinpoint the exact commit that introduced the bug?
   `[ git bisect | git cherry-pick | git blame ]`
2. A developer accidentally ran `git reset --hard HEAD~4` locally and lost 4 uncommitted-to-remote commits from their branch tip. Which local Git command recovers the lost commit SHA?
   `[ git reflog | git gc --prune=now | git clean -fdx ]`
3. Production hotfix commit `a1b2c3d` was fixed on `release/2.4` and needs **only that single commit** copied cleanly onto `main` without merging all of `release/2.4`. Which command should you run on `main`?
   `[ git cherry-pick a1b2c3d | git merge release/2.4 | git rebase release/2.4 ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`git bisect`** (binary search between `good` and `bad` commits in $O(\log N)$ steps)
  2. **`git reflog`** (tracks local `HEAD` movements for ~30–90 days so you can `git reset --hard` or `checkout` back to the lost SHA!)
  3. **`git cherry-pick a1b2c3d`** (applies a single specific commit onto the current branch without merging the rest of the source branch).

</details>

---

### Question 8 — Multiple Select (Git LFS Workflow & Traps)
You enable **Git LFS** on a repository to track `*.iso` and `*.psd` files. Which **two** statements are **true** about Git LFS behavior? (Choose two.)

- A. Running `git lfs track "*.iso"` updates `.gitattributes`; **both `.gitattributes` and the files** must be committed so team members and CI runners download LFS pointers cleanly.
- B. Enabling `git lfs track "*.iso"` **does NOT retroactively shrink existing `.iso` blobs** already committed in past Git history unless you migrate history (`git lfs migrate import --include="*.iso"`).
- C. In Azure Pipelines `checkout: self`, LFS files download automatically by default without setting `lfs: true`.
- D. Git LFS stores binary contents directly inside `.git/objects/pack` on every developer clone.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** `.gitattributes` governs LFS pointer tracking (**A**), and historical binaries stay bloated inside `.git/objects` until rewritten with `git lfs migrate import` (**B**).
- **Why Distractors Fail:**
  - *C:* In Azure Pipelines (and `actions/checkout`), `lfs: true` must be **explicitly set** (defaults to `false`) to fetch full LFS blobs instead of pointer text files!
  - *D:* Git LFS replaces binary files in `.git` with tiny pointer files and stores actual binaries on the remote LFS server.

</details>

---

### Question 9 — Single Choice (GitHub Repository Rulesets vs. Classic Branch Protection)
An organization with **600 GitHub Enterprise repositories** wants to enforce standardized protection across **all** `main` and `release/*` branches **organization-wide**—requiring signed commits, blocking force-pushes, and allowing **only** a dedicated `Release Automation` GitHub App to bypass rules without needing admin permissions on every repo. Which GitHub feature replaces per-repo manual branch rules?

- A. **GitHub Organization Repository Rulesets** (with `Bypass list` targeting the GitHub App and target branch patterns across all repos)
- B. Copying `.github/CODEOWNERS` into every repo manually
- C. Pre-commit hooks on developer laptops (easily bypassed with `git commit --no-verify`)
- D. Setting all repos to `Public`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Organization Rulesets** centrally enforce branch/tag rules across hundreds of repositories at once, support granular **Bypass lists** (e.g., specific GitHub Apps or Teams without granting full repo Admin), and can run in *Evaluate* mode before enforcement!
- **Why Distractors Fail:**
  - *B, D:* `CODEOWNERS` defines reviewers, not org-wide branch protections/signed commits.
  - *C:* Client-side Git hooks (`pre-commit`) live on local machines and are trivially bypassed with `--no-verify`—never rely on local hooks for compliance!

</details>

---

### Question 10 — Build List / Sequence Ordering (Migrating TFVC to Git with History)
A legacy enterprise team uses **Team Foundation Version Control (TFVC)** with a deeply nested folder structure (`$/LegacyApp/Main`, `$/LegacyApp/Dev`) and must migrate to **Azure Repos Git** while preserving recent commit history and stripping old `packages/` binaries. Place the **4 steps** in order:

**Pool:**
1. Audit TFVC paths and plan splitting large binaries/NuGet packages out of source control (into Azure Artifacts) and separating unrelated components into distinct Git repos if needed.
2. Run **`git-tfs clone`** (or Azure Repos Import Tool for ≤ 180 days history) locally to convert TFVC changesets into a Git repository (excluding `packages/` binaries).
3. Clean/verify `.gitignore`, `.gitattributes` (LF/CRLF + Git LFS if needed), and verify repository size is well within Azure Repos limits.
4. Push all converted branches and tags to the new **Azure Repos Git repository** (`git push --all && git push --tags`) and set the old TFVC folders to read-only.
5. *(Distractor)* Keep committing daily to TFVC and Git simultaneously without freezing TFVC.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Important:** Built-in Azure DevOps "Import repository" supports TFVC-to-Git only up to **180 days of history** (and 1 GB limit); preserving deeper multi-year TFVC history requires **`git-tfs`** + binary cleanup before pushing and locking TFVC read-only.

</details>

---

### Question 11 — Drag-and-Drop Matching (Branching Workflows)
Match each branching strategy to the organization profile that fits it best.

**Options:** `Trunk-Based Development` | `GitHub Flow` | `GitFlow` | `Release Flow (Microsoft Model)`

| Team / Product Profile | Correct Match |
| :--- | :--- |
| 1. Continuously deployed SaaS API shipping multiple times daily; tiny short-lived branches (< 1 day) or direct commits to `main` gated by feature flags. | *(Match)* |
| 2. Packaged enterprise desktop/on-prem software that must maintain multiple simultaneous historical versions (`v1.x`, `v2.x`) with dedicated `develop`, `release/*`, and `hotfix/*` branches. | *(Match)* |
| 3. Simple single-production-version web app: branch off `main` → PR review & CI → deploy/merge directly to `main`. | *(Match)* |
| 4. Large engineering org keeping `main` always green, cutting short-lived `releases/M123` branches per sprint, and **cherry-picking** hotfixes from `main` to `releases/M123`. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Trunk-Based Development**
  2. **GitFlow**
  3. **GitHub Flow**
  4. **Release Flow (Microsoft Model)** *(Note: Release Flow explicitly prefers **hotfix on `main` first, then cherry-pick to release branch** so fixes aren't forgotten in future releases!)*

</details>

---

### Question 12 — Single Choice (Git Submodules vs. Package Feeds)
Ten application repositories currently embed a shared utility library via **Git Submodules**. Developers constantly complain that `git pull` leaves broken builds because the submodule points to a detached stale commit, and upgrading the utility across 10 repos requires manual submodule SHA bumps. What should replace the Git Submodules?

- A. Copy-paste the utility source folder into all 10 repos.
- B. Publish the utility as a **versioned package (NuGet/npm/PyPI) in Azure Artifacts or GitHub Packages**, and reference it via package manifests (`package.json` / `.csproj`) + Dependabot updates.
- C. Convert the utility into a Git LFS binary pointer.
- D. Nest submodules 4 levels deep inside `.gitmodules`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Standard AZ-400 source control architecture: **Package Management feeds (Azure Artifacts / GitHub Packages)** replace fragile Git Submodules for shared internal libraries—providing Semantic Versioning, immutable builds, caching, and automated Dependabot upgrade PRs!
- **Why Distractors Fail:**
  - *A, C, D:* Copy-pasting causes code drift; Git LFS is for large non-code binary assets; deeper submodules worsen detached-HEAD pain.

</details>

---

### Question 13 — Multiple Select (Azure Repos Branch Policies for `main`)
You must configure **Azure Repos Branch Policies** on `main` so that:
1. No developer can push commits directly to `main` (PRs required).
2. All automated PR review threads from security tools must be addressed before merging.
3. Merging never succeeds while an automated unit-test check is failing.

Which **three** Azure Repos branch policies must you enable? *(Select the two policy groups listed below that strictly map to requirements 2 and 3, given PR requirement is implied by setting any branch policy.)*

- A. **Check for comment resolution = Required** (blocks completion while any active PR comment remains unresolved).
- B. **Build validation** (plus optional **Status checks** from external scanners) set to **Required**.
- C. **Limit merge types** = Allow Fast-forward only.
- D. **Automatically included reviewers** = Optional.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Enabling *any* branch policy in Azure Repos automatically blocks direct pushes to `main` (requiring PRs). Setting **Check for comment resolution = Required** satisfies requirement 2 (**A**), and **Build validation = Required** satisfies requirement 3 (**B**).
- **Why Distractors Fail:**
  - *C, D:* Merge type limits and *Optional* reviewers do not block unresolved comments or failing tests.

</details>

---

### Question 14 — Single Choice (Pull Request Drafts & Auto-Complete Trap)
In Azure Repos, a developer opens a Pull Request, sets **Auto-complete**, and passes all Build Validation checks, **yet the PR still refuses to merge automatically**. Which condition is blocking Auto-complete?

- A. At least one active PR review comment is still **Active** (unresolved) while *Check for comment resolution* is Required, OR a **Required Reviewer** hasn't approved yet, OR there is a **merge conflict** (or the PR is still marked **Draft**).
- B. Auto-complete only runs once per week on Sundays.
- C. Auto-complete requires `Squash` merge to be disabled.
- D. Auto-complete works only for TFVC, not Git.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Auto-complete** merges a PR automatically the instant *every* required branch policy is satisfied (all required reviewers approved, zero merge conflicts, all required builds/status checks passed, unresolved comments resolved, and PR is Published—not Draft).
- **Why Distractors Fail:**
  - *B, C, D:* Auto-complete runs immediately once policies clear, works with Squash/Merge/Rebase/Semi-linear, and is a Git PR feature.

</details>

---

### Question 15 — Hotspot: GitHub `CODEOWNERS` Syntax & Path Precedence
Review this `.github/CODEOWNERS` file in a repository:

```text
*                  @org/core-maintainers
/docs/             @org/tech-writers
/src/payments/     @org/security-team @org/payments-leads
/src/payments/ui/  @org/frontend-team
```

1. In GitHub `CODEOWNERS`, if a PR modifies **`/src/payments/ui/checkout.tsx`**, **which team(s)** are automatically requested as the **matching owner**?
   `[ @org/core-maintainers only | @org/security-team AND @org/payments-leads | @org/frontend-team (last matching pattern wins!) ]`
2. If a PR modifies **`/src/payments/stripe.ts`** AND `/README.md`, which owners must approve when *Require review from Code Owners* is enabled?
   `[ @org/security-team (or @org/payments-leads) AND @org/core-maintainers | Only @org/tech-writers ]`
3. Where can `.github/CODEOWNERS` (or `CODEOWNERS`) live in a GitHub repo?
   `[ Root (/), .github/, or docs/ folder | Only inside .git/hooks/ ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`@org/frontend-team (last matching pattern wins!)`** — Classic AZ-400 `CODEOWNERS` precedence trap: **order matters**, and the **last matching rule overrides earlier rules** for that file!
  2. **`@org/security-team` (or `@org/payments-leads`) AND `@org/core-maintainers`** — `stripe.ts` matches `/src/payments/`, while `/README.md` falls back to `*`.
  3. **Root (`/`), `.github/`, or `docs/` folder**

</details>

---

### Question 16 — Single Choice (Mobile DevOps Strategy: Device Sets, Provisioning & Distribution Groups)
An enterprise mobile squad builds `.NET MAUI` / native iOS (`.ipa`) and Android (`.aab`/`.apk`) apps via Azure Pipelines / GitHub Actions. Because **Visual Studio App Center** has been retired, you are architecting a modern **Mobile DevOps** pipeline covering code signing, UI testing across physical target device sets, and staged distribution to internal QA testers (**private distribution group**) vs. external open beta volunteers (**public distribution group**). Which set of requirements accurately governs mobile CI/CD?

- A. Store Apple `.p12` distribution certificates, `.mobileprovision` provisioning profiles (containing registered ad-hoc physical tester **UDIDs** for non-App-Store iOS devices), and Android `.keystore` files in **Pipeline Secure Files / Key Vault** (installed ephemerally on macOS/Linux agents via `InstallAppleCertificate@2` & `InstallAppleProvisioningProfile@1`), execute automated UI tests against curated **target device sets** (cloud device farms such as BrowserStack / Sauce Labs / Firebase Test Lab), and publish builds to **private** (authenticated internal QA) and **public** (open-link beta via TestFlight Public Links / Firebase App Distribution / Google Play Open Testing) distribution groups.
- B. Commit `.p12` private keys and Android `.keystore` passwords directly into `.github/workflows/` in plaintext and install unsigned `.ipa` files directly onto stock consumer iPhones without Apple provisioning profiles.
- C. Run iOS Xcode `.ipa` compilation natively on `windows-2022` Microsoft-hosted agents without macOS build hosts.
- D. Use Azure Bastion to distribute `.apk` binaries to customer smartphones.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Directly covers all four official AZ-400 Domain 2 **Implement a mobile DevOps strategy** sub-objectives:
  1. **Provisioning tester devices:** Non-App-Store Ad-Hoc iOS builds strictly require registering physical device **UDIDs** inside the Apple `.mobileprovision` profile signed by a `.p12` certificate (stored in **Azure Pipelines Library → Secure Files**, never in Git!).
  2. **Target UI test device sets:** Grouping representative OS versions/form-factors for automated Appium/XCUITest/Espresso UI test suites.
  3. **Private vs. Public distribution groups:** Authenticated internal alpha/QA rings vs. external opt-in beta tester links.
  4. *C fails* because iOS/macOS code signing and Xcode compilation strictly require **macOS** build hosts (`macos-latest`).

</details>

---

### Question 17 — Single Choice (Shallow Clone `fetchDepth: 1` Trap Breaking SonarQube & GitVersion)
After migrating to YAML pipelines in Azure Pipelines, build times drop by 40 seconds because recent Azure Pipelines definitions default **`checkout: self`** to **`fetchDepth: 1`** (shallow clone of only the single latest commit). Immediately after this change, **two** tools fail or misbehave in CI:
- **GitVersion** calculates `0.1.0` instead of `2.4.17` because it cannot find prior Git tags or merge-base history, and
- **SonarQube / SonarCloud** throws warnings that blame/new-code SCM annotation is missing.

What is the exact YAML fix?

- A. Set **`fetchDepth: 0`** under `- checkout: self` so the agent fetches full Git commit and tag history (while keeping `fetchDepth: 1` on downstream deployment jobs that only need compiled artifacts or a single script).
- B. Set `fetchDepth: -99` and `clean: false` on public shared runners.
- C. Convert the Git repository back to centralized TFVC.
- D. Run `git init` inside the build step to wipe `.git` before running SonarQube.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic real-world & AZ-400 YAML trap! Since Azure DevOps Sprint 174+, new YAML pipelines default `fetchDepth: 1` (shallow clone). Tools that traverse commit ancestry, blame lines, or tag distance (**SonarQube**, **GitVersion**, `git diff main...HEAD` changelog generators) **require `fetchDepth: 0`** (unlimited history)!

</details>

---

### Question 18 — Hotspot: Concurrent Pipelines Strategy & Parallel Jobs Licensing
An organization using **Azure Pipelines** experiences 45-minute build queue waits at peak hours because 60 developers push PRs simultaneously, while their organization currently has only **1 free Microsoft-hosted parallel job** (60-minute per-job timeout on private projects) and **1 free self-hosted parallel job**. Complete the concurrency and scaling strategy below:

```text
1. License Benefit That Grants +1 Additional FREE **Self-Hosted** Parallel Job Automatically for Each Licensed Developer in the Azure DevOps Organization: [ Visual Studio Enterprise subscription / Azure DevOps Stakeholder access / Microsoft Entra ID P1 ]
2. Maximum Single-Job Timeout on a Paid Microsoft-Hosted Agent vs. a Self-Hosted Agent for Private Projects: [ 360 minutes (6 hours) on paid Microsoft-hosted vs. Unlimited (0 = infinite) on Self-Hosted / 15 minutes on both / 72 hours on free Microsoft-hosted ]
3. Pipeline Design Technique to Cut Wall-Clock Feedback Time on a 40-Minute Test Suite Once Multiple Parallel Jobs Are Purchased: [ Split tests across parallel matrix/sliced agent jobs (`strategy: parallel: 4` with `VSTest@2` slicing) / Force `maxParallel: 1` serial execution / Put `Delay@1` before `checkout` ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`Visual Studio Enterprise subscription`** *(Every active **Visual Studio Enterprise** subscriber assigned in Azure DevOps Organization Settings → Billing contributes **+1 additional self-hosted parallel job** at zero extra parallel-job fee!)*
  2. **`360 minutes (6 hours) on paid Microsoft-hosted vs. Unlimited on Self-Hosted`** *(Free private Microsoft-hosted jobs cap at **60 minutes/job** and **1,800 minutes/month**; paid Microsoft-hosted jobs allow up to **360 minutes [6 hours]** per job; Self-hosted agents have **no monthly minute cap and virtually unlimited job timeout**!)*
  3. **`Split tests across parallel matrix/sliced agent jobs (strategy: parallel: 4)`**

</details>

---

### Question 19 — Multiple Select (Scaling Git for Massive Enterprise Monorepos: Partial Clone, Sparse Checkout & Scalar)
Microsoft's Windows and Office engineering repositories exceed hundreds of gigabytes and millions of files. Which **three** Git features allow developers and CI agents to work inside massive monorepos **without** downloading every historical blob or checking out millions of unrelated directories onto disk? (Choose three.)

- A. **Blobless Partial Clone** (`git clone --filter=blob:none`), which downloads commit/tree history immediately and fetches file blobs on-demand only when checked out.
- B. **Sparse Checkout** (`git sparse-checkout set services/payments shared/auth` in cone mode), which populates the working directory with **only** the specified directory trees instead of the entire monorepo.
- C. **Scalar** (`scalar clone`), now built directly into modern Git CLI, which automatically configures partial clone, cone-mode sparse-checkout, background maintenance (`git maintenance start`), commit-graph indexing, and file-system monitor (`fsmonitor`).
- D. **Git Subtree Split** on every `git status` call, which deletes `.git/objects` across the remote server.
- E. Committing compiled `.dll`, `.pdb`, and `node_modules/` binaries directly into `main` so CI builds skip package restore.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B, C**
- **Why Correct:** Directly tests Microsoft's enterprise Git scaling stack taught in AZ-400 *Scale Git for enterprise DevOps*: **Partial Clone (`--filter=blob:none` / `--filter=tree:0`) + Cone-Mode Sparse Checkout + Scalar** (`fsmonitor`, multi-pack-index, commit-graph, background `git maintenance`)!

</details>

---

### Question 20 — Build List / Sequence Ordering (Emergency Remediation After Pushing a Production Secret to Git)
A developer accidentally commits a production Azure Service Principal client secret in `appsettings.prod.json`, pushes the branch to **Azure Repos / GitHub**, and opens a Pull Request. Deleting the secret in a follow-up commit (`git rm` + `git commit`) leaves the plaintext secret permanently readable in Git commit history! Place the **4 mandatory remediation steps** in exact security-first priority order:

**Candidate Steps:**
1. **Immediately revoke / rotate the exposed credential in Microsoft Entra ID / Azure Key Vault** (assume the secret was scraped within seconds of `git push`—history rewriting alone NEVER secures an already-exposed credential!).
2. Rewrite repository history using **`git filter-repo`** (or **BFG Repo-Cleaner**) to strip `appsettings.prod.json` / the secret string across all reachable commits, tags, and branches.
3. Coordinate with the team, temporarily grant force-push permission, **`git push --force --mirror` / `--all`**, and contact platform support / delete stale cached PR refs (`refs/pull/*`) & run server garbage collection so unreferenced dangling commits cannot be fetched by SHA!
4. Enable **Secret Scanning with Push Protection** (GitHub Advanced Security / GHAzDO) + migrate pipelines to **Workload Identity Federation (OIDC)** so secrets can never enter Git again.
5. *(Distractor)* Wait 14 days to rotate the credential until all developers return from vacation and rebase locally.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Correct:** #1 rule on AZ-400 & AZ-500: **Revoke/rotate the compromised secret FIRST** before spending 30 minutes running `git filter-repo`! Also remember the Git internals trap in Step 3: even after `git filter-repo` + `--force`, **cached Pull Request refs (`refs/pull/<id>/head`)** retain dangling commit blobs until PR refs are purged/GC'd!

</details>

---

### Question 21 — Single Choice (Forking Workflow & GitHub Actions `pull_request_target` Secret Exfiltration Trap)
An enterprise publishes an open-source SDK on GitHub accepting external community **Fork Pull Requests**. A maintainer writes a workflow triggered by **`on: pull_request_target`** that executes **`actions/checkout@v4` with `ref: ${{ github.event.pull_request.head.sha }}`** and then runs `npm install && npm test`, while repository secrets (`NPM_PUBLISH_TOKEN`, `AZURE_CREDENTIALS`) are available in the job. Why is this a **critical remote code execution & secret-theft vulnerability**?

- A. Unlike standard `on: pull_request` (which runs with a **read-only `GITHUB_TOKEN` and ZERO access to repository secrets** on untrusted forks), **`on: pull_request_target` runs in the privileged context of the base repository WITH write permissions and full access to secrets**—so explicitly checking out and running `npm install`/`npm test` from the untrusted fork's `head.sha` lets an attacker's modified `package.json` `preinstall` script exfiltrate every secret!
- B. `pull_request_target` disables network access on `ubuntu-latest` runners.
- C. Fork pull requests cannot trigger any GitHub Actions workflows under any trigger.
- D. `actions/checkout@v4` automatically sandboxes `npm install` against reading environment variables.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** One of the sharpest GitHub Actions security questions on AZ-400!
  - **`on: pull_request`** from an external fork: safe sandbox—`GITHUB_TOKEN` is **read-only** and **`secrets.*` are empty**.
  - **`on: pull_request_target`**: runs in the **target base branch context** with **read/write `GITHUB_TOKEN` and full `secrets.*`**. It is safe *only* for metadata tasks (labeling PRs) that **never check out or execute untrusted fork code**!

</details>

---

### Question 22 — Drag-and-Drop Matching (Azure Repos Git Permission Flags Trap)
Match each **Azure Repos** granular Git permission to the exact administrative risk or capability it controls.

| Azure Repos Permission | Effect / Risk |
| :--- | :--- |
| 1. `Bypass policies when completing pull requests` | `[ Effect A ]` |
| 2. `Bypass policies when pushing` | `[ Effect B ]` |
| 3. `Force push (rewrite history, delete branches and tags)` | `[ Effect C ]` |
| 4. `Contribute to pull requests` (without `Contribute`) | `[ Effect D ]` |

*Choices:*
- `Allows an automated release bot (such as semantic-release / GitVersion tagger) to push version commits directly to a protected branch without opening a PR`
- `Allows an on-call Incident Commander to complete an emergency hotfix PR into main even when a 2-reviewer or non-critical build policy is failing, logging an auditable policy-override event`
- `Allows destructive git push --force rewriting commit SHAs or deleting remote branches (blocked on protected branches unless policies are also bypassed/removed)`
- `Allows read-only external auditors or reviewers to vote Approve/Reject and post review comments on PRs without being able to push any code branches to the repo`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 (`Bypass policies when completing pull requests`) →** `Allows an on-call Incident Commander to complete an emergency hotfix PR into main...`
  - **2 (`Bypass policies when pushing`) →** `Allows an automated release bot to push version commits directly to a protected branch without opening a PR`
  - **3 (`Force push`) →** `Allows destructive git push --force rewriting commit SHAs or deleting remote branches`
  - **4 (`Contribute to pull requests`) →** `Allows read-only reviewers to vote and comment on PRs without pushing code branches`

</details>

---

### Question 23 — Single Choice (Client-Side Git Hooks vs. Server-Side Branch Policies / Merge Queues)
A security architect distributes a local `.git/hooks/pre-commit` script to 200 developers to enforce commit-message work-item linking and linter checks. Three weeks later, unformatted commits with no work-item links still land in `main`, AND even with PR status checks enabled on a busy 200-dev monorepo, two green PRs (`PR #101` changing an interface signature and `PR #102` calling the old signature) both pass CI against yesterday's `main` and merge consecutively—**breaking `main` after merge ("semantic merge skew")**. What two server-side mechanisms solve **both** flaws?

- A. Enforce **Server-Side Branch Policies / Push Rulesets** (because local client-side Git hooks live in unversioned `.git/hooks` and any developer can bypass them via `git commit --no-verify`), AND enable **GitHub Merge Queue** (or Azure Repos *"Immediately when `<target>` is updated"* strict build validation expiration) so every queued PR is tested against `main` **plus all ahead PRs in the queue** before landing!
- B. Move `.git/hooks/pre-commit` into `C:\Windows\System32` on build agents.
- C. Disable parallel PR builds and allow only 1 PR per day manually.
- D. Switch merge strategy to `No-fast-forward merge` without build validation.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. **Client-side Git hooks** (`pre-commit`, `commit-msg`, `pre-push`) are **never copied on `git clone`** by default and are trivially bypassed via **`git commit --no-verify` (`-n`)**—they are developer convenience aids, **never** security/governance boundaries!
  2. **GitHub Merge Queues** (and strict Azure Repos PR re-queue expiration) eliminate **semantic merge skew** on high-velocity trunks by building temporary `gh-readonly-queue/main/...` speculative merge refs combining `main` + all preceding queued PRs before merging!

</details>

---

### Question 24 — Single Choice (Microsoft Release Flow Branching Strategy & Cherry-Pick Direction Trap)
Microsoft's own 30,000+ engineer Azure DevOps organization uses **Release Flow** (a trunk-based branching model). A critical P0 production bug is discovered while `releases/M235` is running in production. In **Release Flow**, in which exact order must the hotfix flow between `main` and `releases/M235` to guarantee the bug **never regresses** in `releases/M236`?

- A. Branch a short-lived topic branch off `main`, merge the fix via PR **into `main` FIRST**, and then **cherry-pick** that merged commit **from `main` into `releases/M235`** (`main → release` cherry-pick).
- B. Commit the fix directly onto `releases/M235` first and hope someone remembers to port it back to `main` next month.
- C. Merge the entire `releases/M235` branch backward into `main` using `git push --force`.
- D. Maintain three permanent long-lived `develop`, `qa`, and `uat` branches (GitFlow) with bi-monthly manual big-bang merges.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Core AZ-400 branching rule for **Release Flow**! Always land hotfixes in **`main` FIRST** and **cherry-pick `main → releases/Mxxx`**. Fixing on the release branch first risks forgetting to port back to `main`, causing an embarrassing **regression** the moment the next sprint release branch (`releases/M236`) is cut from `main`!

</details>

---

### Question 25 — Single Choice (Integrating External Source Control & Virtual Machine Scale Set [VMSS] Elastic Agent Pools)
Your enterprise stores source code in **self-hosted GitHub Enterprise Server (behind a corporate firewall)** and builds private VNet-isolated Azure resources using **Azure Pipelines**. Microsoft-hosted agents cannot reach the private GitHub Enterprise Server or private AKS API endpoints, yet running 40 static self-hosted VMs 24×7 wastes compute budget overnight, and security mandates **fresh ephemeral OS disks after every single pipeline job**. Which Azure Pipelines agent architecture satisfies **every** constraint?

- A. Deploy a **Virtual Machine Scale Set (VMSS) Agent Pool** inside your private VNet (configured with a golden Packer/ACG image, `Minimum agents = 0` or `1` standby, `Automatically tear down virtual machines after every use` enabled so every job gets a clean ephemeral VM, and connected via a GitHub Enterprise Server service connection + inbound webhook / NAT egress).
- B. Use standard public Microsoft-hosted `ubuntu-latest` agents with `fetchDepth: 0`.
- C. Install 40 static self-hosted agents on a single shared Windows Server VM running under `NT AUTHORITY\SYSTEM` without cleanup.
- D. Use `pool: server` agentless jobs to compile Docker images and C# `.sln` files.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Azure Virtual Machine Scale Set (VMSS) Agent Pools** give you the best of both worlds:
  1. **Private VNet injection** (reaching private GitHub Enterprise Server, internal SonarQube, Key Vault/ACR/AKS Private Endpoints).
  2. **Elastic scale-to-zero** (` standby = 0` overnight, scaling out automatically as Azure Pipelines queue depth grows).
  3. **Ephemeral single-use reimaging** (*"Automatically tear down virtual machines after every use"* mimics Microsoft-hosted clean-room security!).
  - *D fails* because `pool: server` runs zero local binaries/compilers (only REST/ManualValidation/Function/Delay).

</details>


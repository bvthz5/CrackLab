# AZ-400 Domain 3 Brutal MCQs: Design and Implement Build and Release Pipelines (30 Questions)

- **Exam:** AZ-400 — Designing and Implementing Microsoft DevOps Solutions (`AZ400-D3`, **50–55% Core Weight**)
- **Difficulty:** Brutal / YAML Variable Expansion, Multi-Stage Gates, Artifacts, IaC, Feature Flags & Containers (No duplicates from `az400-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Multiple Select, Irreversible Yes/No Series, Hot Area (Azure Pipelines YAML, GitHub Actions YAML, Bicep/Packer/App Config), Build List, Drag-and-Drop

---

### Question 1 — Single Choice (Azure Pipelines Variable Expansion Timing Trap: `${{ }}` vs. `$[ ]` vs. `$( )`)
Examine this Azure Pipelines YAML snippet where Job A sets an output variable `envName` dynamically at runtime via `##vso[task.setvariable variable=envName;isOutput=true]prod`:

```yaml
stages:
  - stage: Determine
    jobs:
      - job: ComputeEnv
        steps:
          - bash: echo "##vso[task.setvariable variable=envName;isOutput=true]prod"
            name: setStep
  - stage: Deploy
    dependsOn: Determine
    variables:
      targetEnv: <EXPRESSION_HERE>
    jobs:
      - job: RunDeploy
        steps:
          - bash: echo "Target is $(targetEnv)"
```

Which expression for `<EXPRESSION_HERE>` resolves `prod` across stages inside `Deploy`?

- A. `${{ stageDependencies.Determine.ComputeEnv.outputs['setStep.envName'] }}`
- B. **`$[ stageDependencies.Determine.ComputeEnv.outputs['setStep.envName'] ]`**
- C. `$(stageDependencies.Determine.ComputeEnv.outputs['setStep.envName'])`
- D. `${{ variables.envName }}`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. `$[ stageDependencies.Determine.ComputeEnv.outputs['setStep.envName'] ]`**
- **Why Correct:** Brutal AZ-400 YAML variable-syntax question!
  - `${{ ... }}` is **compile-time** expansion (evaluated *before* any job runs, so runtime outputs from `Determine` don't exist yet!).
  - **`$[ ... ]`** is **runtime** expression syntax—required when assigning stage/job output dependencies (`stageDependencies` / `dependencies`)!
  - `$( ... )` is **macro** syntax evaluated right before a step runs (works for reading `$(targetEnv)` in `bash`, NOT for resolving `stageDependencies` dictionary lookups inside `variables:`).
- **Why Distractors Fail:**
  - *A, D:* Compile-time `${{ }}` always evaluates to empty string for runtime `setvariable` outputs!
  - *C:* Macro `$( )` cannot evaluate `stageDependencies` expressions in `variables:`.

</details>

---

### Question 2 — Single Choice (Cross-Job Output Variable vs. Multi-Stage Output Variable)
Inside a **single stage**, `JobA` runs step `step1` setting `##vso[task.setvariable variable=artifactTag;isOutput=true]v2.1.4`. `JobB` (in the **same stage**, `dependsOn: JobA`) needs that value. Which syntax does `JobB` use (vs. cross-stage)?

- A. `$[ stageDependencies.JobA.outputs['step1.artifactTag'] ]`
- B. **`$[ dependencies.JobA.outputs['step1.artifactTag'] ]`**
- C. `$(step1.artifactTag)` directly without `dependencies`
- D. `${{ parameters.artifactTag }}`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. `$[ dependencies.JobA.outputs['step1.artifactTag'] ]`**
- **Why Correct:** Same-stage job-to-job uses **`dependencies.<Job>.outputs['<Step>.<Var>']`**. Cross-stage uses **`stageDependencies.<Stage>.<Job>.outputs['<Step>.<Var>']`** (and inside a `deployment` job using `runOnce`, note the job key includes `<JobName>.<StepName>`!).
- **Why Distractors Fail:**
  - *A:* `stageDependencies` is only for cross-stage dependencies, and lacks the stage name.
  - *C, D:* Outputs from another job require `dependencies`, and `parameters` are compile-time inputs.

</details>

---

### Question 3 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** A 50-person team builds an enterprise .NET solution using **Azure Pipelines**. Currently, PR CI runs take **28 minutes** because 4,000 integration tests execute sequentially on a single hosted agent. You need to cut test execution time to **under 8 minutes** using parallel hosted agents without rewriting the test suite.

**Proposed Solution:** You set `strategy: parallel: 4` on the test job **without** using a test-slicing task (running plain `dotnet test` directly in a bash script).

Does this automatically split the 4,000 tests across the 4 agents (25% each)?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** `strategy: parallel: 4` launches 4 identical copies of the job—if you just run `dotnet test` blindly, **all 4 agents run all 4,000 tests identically** (4× the cost, zero speedup!). You must use **`VSTest@2` / `VSTest@3` with distribution enabled**, or slice tests explicitly using `$(System.JobPositionInPhase)` and `$(System.TotalJobsInPhase)`!

</details>

---

### Question 4 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same 4,000-test speedup scenario (**cut 28-minute sequential run to < 8 minutes across 4 parallel agents**).

**Proposed Solution:** You configure `strategy: parallel: 4` on the test job and use **`VSTest@3`** (`distributionBatchType: basedOnExecutionTime` / `runInParallel: true`), or partition test assemblies/filters across `$(System.JobPositionInPhase)` of `$(System.TotalJobsInPhase)`.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** `VSTest` (or custom test slicing using `System.JobPositionInPhase` / `System.TotalJobsInPhase`) coordinates with `strategy: parallel: 4` to distribute test slices evenly across 4 concurrent agents, cutting wall-clock time roughly 4×!

</details>

---

### Question 5 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same 4,000-test speedup scenario, except your Azure DevOps organization has **only 1 Microsoft-hosted parallel job** purchased and **zero self-hosted agents**. You configure `strategy: parallel: 4`.

Does `strategy: parallel: 4` still run all 4 slices simultaneously in under 8 minutes?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** If the org has only **1 parallel job license**, the 4 slices queue up and execute **one after another sequentially** (taking 28+ minutes!). Parallelism requires sufficient **Parallel Jobs** concurrency capacity.

</details>

---

### Question 6 — Hotspot: Azure Pipelines `resources:` Trigger & Pipeline Chaining
Pipeline `P1-Build` publishes container/package artifacts on `main`. Pipeline `P2-Deploy` (in a different repo `deploy-repo`) must **trigger automatically** whenever `P1-Build` completes successfully on `main`, and **never** trigger on direct commits to `deploy-repo` itself. Complete `P2-Deploy`'s YAML:

```yaml
trigger: [ Dropdown 1 ]

resources:
  pipelines:
    - pipeline: buildAlias
      source: 'P1-Build'
      [ Dropdown 2 ]:
        branches:
          include:
            - refs/heads/main

stages:
  - stage: Deploy
    jobs:
      - job: DownloadAndDeploy
        steps:
          - [ Dropdown 3 ]: buildAlias
```

- **Dropdown 1:** `none` | `main` | `*`
- **Dropdown 2:** `trigger` | `on` | `schedule`
- **Dropdown 3:** `download` | `checkout` | `publish`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `none` (`trigger: none` disables direct git-push triggers on `deploy-repo`!)
  - **Dropdown 2:** `trigger` (inside `resources.pipelines[]`, `trigger: branches: include: [refs/heads/main]` fires `P2-Deploy` automatically when `P1-Build` succeeds on `main`!)
  - **Dropdown 3:** `download` (`- download: buildAlias` automatically downloads artifacts published by the triggering `P1-Build` pipeline run!).

</details>

---

### Question 7 — Single Choice (Typed YAML Template Parameters & Security Isolation)
A central `deploy-template.yml` accepts a `targetEnvironment` parameter from caller pipelines. You want YAML compilation to **fail immediately** if a caller passes anything other than `dev`, `qa`, or `prod` (preventing arbitrary bash/environment injection). Which parameter block enforces this?

- A. ```yaml
  parameters:
    - name: targetEnvironment
      type: string
      default: dev
      values:
        - dev
        - qa
        - prod
  ```
- B. `variables: targetEnvironment: "dev,qa,prod"`
- C. `parameters: - name: targetEnvironment type: object`
- D. Check `if [ "$ENV" != "prod" ]` only inside a post-deploy cleanup step.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Azure Pipelines typed `parameters:` supports **`values:`** allowlists validated at **YAML compile time** before any agent ever boots!
- **Why Distractors Fail:**
  - *B:* `variables:` holds strings with zero enum validation.
  - *C:* `type: object` accepts arbitrary unvalidated structures.
  - *D:* Post-deploy validation runs *after* damage is done.

</details>

---

### Question 8 — Hotspot: GitHub Actions `workflow_dispatch`, Matrix `exclude`, & Artifact Passing
Complete this GitHub Actions workflow so:
1. Engineers can trigger it manually from the GitHub UI with a dropdown input `environment`
2. The matrix runs `ubuntu-latest` and `windows-latest` on Node `20` and `22`, **skipping `windows-latest` + Node `20`**
3. The `deploy` job downloads `dist` uploaded by `build`

```yaml
on:
  [ Dropdown 1 ]:
    inputs:
      environment:
        type: choice
        options: [staging, prod]

jobs:
  build:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, windows-latest]
        node: [20, 22]
        [ Dropdown 2 ]:
          - os: windows-latest
            node: 20
    steps:
      - run: npm run build
      - uses: actions/upload-artifact@v4
        with:
          name: dist-${{ matrix.os }}-${{ matrix.node }}
          path: dist/

  deploy:
    [ Dropdown 3 ]: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v4
```

- **Dropdown 1:** `workflow_dispatch` | `workflow_call` | `repository_dispatch`
- **Dropdown 2:** `exclude` | `ignore` | `except`
- **Dropdown 3:** `needs` | `dependsOn` | `after`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `workflow_dispatch` (`workflow_call` is for reusable workflow callers; `repository_dispatch` is for external REST webhook payloads)
  - **Dropdown 2:** `exclude` (`strategy.matrix.exclude` removes specific combinations!)
  - **Dropdown 3:** `needs` (GitHub Actions uses `needs:`, whereas Azure Pipelines uses `dependsOn:` — classic cross-platform AZ-400 trap!).

</details>

---

### Question 9 — Single Choice (Composite Actions vs. Reusable Workflows in GitHub Actions)
A platform team wants to share:
- **Item 1:** A standardized **4-step security-lint + Slack notify sequence** that runs *inside* any caller's existing job (`steps:`)
- **Item 2:** A full **multi-job staging-and-prod deployment pipeline** that uses its own `environments:`, `secrets:`, and `runs-on:` runners

Which two GitHub Actions reuse mechanisms map to Item 1 and Item 2?

- A. **Composite Action** (`action.yml` called via `uses:` inside `steps:`) for Item 1; **Reusable Workflow** (`on: workflow_call` called via `jobs.<id>.uses:`) for Item 2.
- B. Reusable Workflow for Item 1 (inside `steps:`); Composite Action for Item 2 (across multiple jobs).
- C. Azure Artifacts Universal Packages for both.
- D. Git Submodules for both.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Composite Actions** bundle reusable `steps:` inside a single job. **Reusable Workflows (`workflow_call`)** bundle **entire multi-job workflows** with `environments`, `secrets`, and `needs:`!
- **Why Distractors Fail:**
  - *B:* You *cannot* call a Reusable Workflow inside `steps:`, nor can a Composite Action define multiple `jobs:`.
  - *C, D:* Artifacts/submodules are not GitHub Actions orchestration primitives.

</details>

---

### Question 10 — Multiple Select (Azure Artifacts Retention Policies & Feed Views)
An organization's Azure Artifacts feed is approaching its storage quota because CI builds push 200 NuGet snapshots per day. They configure a **Retention Policy** keeping a maximum of `5` versions per package and `30` days deletion window—**yet two critical `v1.0.0` and `v2.0.0` production packages MUST never be auto-deleted**. Which **two** facts are true? (Choose two.)

- A. **Packages promoted to a Feed View (e.g., `@Release` or `@Prerelease`) are EXEMPT from retention deletion**—retention only deletes unpromoted packages (or packages not downloaded recently).
- B. Deleted packages move to the **Feed Recycle Bin for 30 days** before permanent deletion, allowing recovery.
- C. Retention policies delete `@Release` packages first.
- D. Retention policies allow republishing the exact same `v1.0.0` version number over an existing feed entry.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Classic Azure Artifacts AZ-400 details: (1) Promoting a package to any **View** (`@Release`, `@Prerelease`) **protects it from retention pruning** (**A**); (2) deleted packages sit in the **Recycle Bin for 30 days** (**B**).
- **Why Distractors Fail:**
  - *C:* Views *protect* packages from deletion.
  - *D:* Packages remain **immutable** while active or in the Recycle Bin (you cannot overwrite an existing version).

</details>

---

### Question 11 — Single Choice (Golden VM Images with Azure Image Builder / Packer)
An enterprise scales a Windows + IIS + .NET 8 VMSS cluster from 10 to 150 instances during peak sales. Running PowerShell DSC / Chocolatey installs on boot takes **18 minutes per new VM**, causing autoscale to fail under load spikes. How should they cut VMSS scale-out boot time to **< 2 minutes** cleanly in CI/CD?

- A. Keep running Chocolatey on every VM boot, but increase VMSS health-probe timeouts to 30 minutes.
- B. Build **immutable Golden VM Images** in CI/CD using **Packer** or **Azure VM Image Builder (AIB)**, store versioned images in **Azure Compute Gallery (Shared Image Gallery)** with regional replication, and deploy VMSS from the pre-baked image!
- C. Pre-provision 150 idle VMs 24/7.
- D. Manually RDP into every scaled-out VMSS instance to install IIS.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Baking OS + runtime + app dependencies into **Golden Images** via **Packer / Azure VM Image Builder** and distributing them via **Azure Compute Gallery** reduces instance provisioning from 18 minutes of runtime bootstrapping to near-instant boot!
- **Why Distractors Fail:**
  - *A, C, D:* Longer timeouts don't serve traffic spikes faster; 150 idle VMs waste huge budget; manual RDP violates immutable IaC.

</details>

---

### Question 12 — Build List / Sequence Ordering (Azure App Configuration Feature Flags + Ring Deployment)
You want to ship a risky new Search Engine feature to production dark, enable it **only for internal employees (`@fabrikam.com`) first (Ring 0)**, then expand to **10% of public users (Ring 1)**, and kill it in **< 5 seconds** without redeploying if latency spikes. Place the **4 steps** in order:

**Pool:**
1. Create an **Azure App Configuration** store and define a Feature Flag `NewSearchEngine` with a **Targeting Filter** (`Users/Groups` + `DefaultPercentage`).
2. Integrate the **`Microsoft.FeatureManagement`** SDK into the application, wrapping the new search code path in `if (await featureManager.IsEnabledAsync("NewSearchEngine"))`.
3. Deploy the application to production via CI/CD with `NewSearchEngine` initially **Disabled** (`0%`), then toggle Targeting to `@fabrikam.com` (Ring 0) → `10%` (Ring 1).
4. Monitor Application Insights; if latency breaches threshold, toggle `NewSearchEngine` **Off** in App Configuration (dynamic refresh drops traffic back immediately without redeployment).
5. *(Distractor)* Hardcode `const ENABLE_SEARCH = true` in source code and trigger a 20-minute CI rebuild to disable it.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Distractor Fails:** Hardcoding requires full recompile/redeploy to turn off, violating instant feature-flag decoupling.

</details>

---

### Question 13 — Single Choice (Environment Approval Checks: `Invoke Azure Function` vs. `Manual Approval`)
An Azure Pipelines deployment stage targeting `environment: prod-payments` must automatically query a ServiceNow Change Management REST API (`CHG-12345` state == `Approved`) **every 5 minutes for up to 2 hours** before allowing the `deployment` job to start—requiring **zero human clicks inside Azure DevOps**. Which Environment Check should you add to `prod-payments`?

- A. **Approvals** (Manual user/group approval)
- B. **Invoke REST API** (or **Invoke Azure Function** evaluation check) configured with `Evaluation interval: 5 minutes`, `Timeout: 120 minutes`, and `Success criteria` parsing the JSON response
- C. **Exclusive Lock**
- D. **Branch control** (`refs/heads/main` only)

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Invoke REST API** (or **Invoke Azure Function**) Environment Checks poll external APIs like ServiceNow on a configurable retry interval and block deployment until the JSON success criteria evaluates true!
- **Why Distractors Fail:**
  - *A:* Manual Approvals require a human clicking Approve inside Azure DevOps.
  - *C, D:* Exclusive Lock serializes runs; Branch Control checks source branch origin, not ServiceNow tickets.

</details>

---

### Question 14 — Hotspot: Self-Hosted Agent Demands & Container Capabilities
In an on-premises self-hosted Azure Pipelines agent pool `pool-onprem-linux`, only 2 of 10 agents have an NVIDIA GPU and `cuda-12` installed. Complete the YAML so the ML training job routes **strictly** to an agent with `CUDA_VERSION = 12` (using a user-defined capability) and fails immediately if none match:

```yaml
jobs:
  - job: TrainModel
    pool:
      name: pool-onprem-linux
      [ Dropdown 1 ]:
        - [ Dropdown 2 ]
```

1. **Dropdown 1:** `demands` | `requirements` | `tags`
2. **Dropdown 2:** `CUDA_VERSION -equals 12` | `CUDA_VERSION == 12` | `gpu: true`
3. Where do you register custom capability `CUDA_VERSION = 12` for those 2 specific agents?
   `[ Agent Pool → Agent → Capabilities → User capabilities | Pipeline YAML variables | GitHub Secrets ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `demands`
  - **Dropdown 2:** `CUDA_VERSION -equals 12` (Azure Pipelines demands use `-equals` or bare existence `CUDA_VERSION`—not `==`!)
  - **Where:** `Agent Pool → Agent → Capabilities → User capabilities` (System capabilities are auto-detected on startup; custom tags go under User capabilities).

</details>

---

### Question 15 — Multiple Select (Canary Deployment on Kubernetes [AKS] in Azure Pipelines)
You are deploying microservices to **Azure Kubernetes Service (AKS)** using an Azure Pipelines `deployment` job (`environment: aks-prod.default`) with `strategy: canary:`. Which **two** traffic-routing / lifecycle hooks apply to `strategy: canary` in Azure Pipelines? (Choose two.)

- A. With `routeTraffic` / `KubernetesManifest@0` (SMI TrafficSplit or service mesh / ingress weights), `increments: [10, 50]` deploys canary pods receiving 10% then 50% traffic before `promote` replaces stable pods.
- B. Supported lifecycle hooks inside `canary:` include **`preDeploy`**, **`deploy`**, **`routeTraffic`**, **`postRouteTraffic`**, and **`on: failure` / `on: success`**.
- C. `canary` automatically doubles the entire AKS cluster node count without configuration.
- D. `canary` strategy can only run inside regular `job:` blocks (not `deployment:` jobs).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Azure Pipelines `canary` supports `increments` + `KubernetesManifest` SMI canary routing (**A**) and executes structured hooks `preDeploy → deploy → routeTraffic → postRouteTraffic → on: success/failure` (**B**).
- **Why Distractors Fail:**
  - *C:* Canary controls pod replicas/traffic split, not cluster node autoscaling.
  - *D:* `strategy: canary` works **only** inside a **`deployment:`** job!

</details>

---

### Question 16 — Single Choice (Terraform Plan/Apply Safety & Drift Detection in CI/CD)
In a CI/CD pipeline deploying **Terraform** to production Azure:
1. A PR triggers `terraform plan`.
2. Four hours later, the PR merges and triggers `terraform apply` on `main`.

Between the PR plan and the merge apply, another team manually added a subnet in production. Why should the `DeployProd` stage **NOT** run `terraform apply -auto-approve` blindly without saving or re-verifying a plan artifact?

- A. Running `terraform apply -auto-approve` without a saved plan (`-out=tfplan`) regenerates a **new unseen plan at apply time**, potentially destroying or modifying the out-of-band subnet unexpectedly; instead, generate `terraform plan -out=tfplan`, inspect/publish `tfplan` as a pipeline artifact for approval, and apply **`terraform apply tfplan`** (which aborts safely if state drifted!).
- B. `terraform apply` ignores `.tfstate` completely.
- C. Terraform cannot run in Azure Pipelines.
- D. `tfplan` files automatically unlock Azure Resource Locks.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Saving **`terraform plan -out=tfplan`** binds the exact reviewed execution plan to the current state snapshot—passing `tfplan` to `terraform apply tfplan` guarantees **what was approved is exactly what executes** (and errors cleanly if state changed since plan time instead of blindly wiping drift!).
- **Why Distractors Fail:**
  - *B, C, D:* Terraform relies heavily on `.tfstate`, runs natively in Azure Pipelines/GitHub Actions, and never overrides Azure Resource Locks.

</details>

---

### Question 17 — Drag-and-Drop Matching (Azure Pipelines `deployment` Job Strategies)
Match each Azure Pipelines YAML `deployment` strategy to its exact execution pattern.

**Options:** `runOnce` | `rolling` | `canary`

| Deployment Pattern | Correct Match |
| :--- | :--- |
| 1. Executes deployment steps **once** across the target environment (used for standard PaaS App Service / Bicep / slot-swap deploys). | *(Match)* |
| 2. Updates VM/Kubernetes targets in **batches** (`maxParallel: 2` or `25%`), draining and updating one subset at a time before moving to the next. | *(Match)* |
| 3. Deploys a partial increment (`increments: [5, 25]`) to a small subset of live traffic, runs telemetry validation (`postRouteTraffic`), and promotes or rolls back. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`runOnce`**
  2. **`rolling`** (`maxParallel:` controls batch size/percentage across VM Environment targets!)
  3. **`canary`** (`increments:` controls progressive percentages!)

</details>

---

### Question 18 — Single Choice (Azure Pipelines `schedules:` Cron UTC Trap)
An engineering team in India (`UTC+05:30`) sets a nightly build schedule in `azure-pipelines.yml`:

```yaml
schedules:
  - cron: "0 2 * * 1-5"
    displayName: Nightly Build
    branches:
      include: [main]
    always: false
```

Two developers complain: (1) it ran at **07:30 AM IST** instead of 02:00 AM IST, and (2) it **skipped** Tuesday night completely even though it was scheduled. Why did **both** happen?

- A. Both Azure Pipelines and GitHub Actions `schedules: cron:` always run in **UTC** (`02:00 UTC = 07:30 IST`), **AND** `always: false` skips the scheduled run if **no new code commits** occurred on `main` since the last successful scheduled build!
- B. `1-5` means January to May, not Monday to Friday.
- C. `always: false` disables the pipeline permanently.
- D. Azure Pipelines cron runs in the browser's local timezone.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-400 YAML cron trap! (1) YAML `cron:` is **always UTC** (never local timezone); (2) **`always: false`** (default) means *"run ONLY if `main` has new commits since the last successful scheduled run"*—if you want a nightly security/dependency scan regardless of commits, set **`always: true`**!
- **Why Distractors Fail:**
  - *B, C, D:* `1-5` in field 5 is Monday–Friday; `always: false` only skips unchanged branches; cron never uses browser timezone.

</details>

---

### Question 19 — Build List / Sequence Ordering (Classic Release to Multi-Stage YAML Migration)
An organization is migrating 25 legacy **Classic Build + Classic Release** pipelines into unified **Multi-Stage YAML Pipelines** stored in Git. Place the **4 migration steps** in logical order:

**Pool:**
1. Inspect existing Classic pipeline tasks/variables/approvals and use **Export to YAML** (for Classic Build tasks) as a starting reference.
2. Create **Azure Pipelines Environments** (e.g., `qa`, `prod`) and move manual **Approvals, Exclusive Locks, and Gates** onto the Environment **Approvals & checks** tab (YAML has no inline manual approval block).
3. Author modular **`azure-pipelines.yml`** + shared **`templates/`** (`Build → DeployQA → DeployProd` stages) using `deployment:` jobs pointing to those Environments and commit to Git.
4. Validate end-to-end runs on a feature branch, cut over production triggers, and disable/archive the legacy Classic definitions.
5. *(Distractor)* Keep approvals hardcoded inside `steps: - task: ManualIntervention@8` inside regular YAML `job:` blocks (`ManualIntervention` works only in agentless `server` jobs, not standard agent `deployment` flows).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Important:** In Classic Releases, approvals lived inside the Release stage UI; in Multi-Stage YAML, **Approvals & Checks live on Environment / Service Connection resources**!

</details>

---

### Question 20 — Single Choice (Managing Build Logs, Artifact Retention & Storage Costs)
An Azure DevOps organization stores **4 TB** of legacy pipeline build artifacts (`drop.zip` files up to 3 years old) across 80 pipelines, exceeding included storage. Where do you configure global rules so normal pipeline runs auto-delete after **30 days** while preserving builds tied to active **Production Releases / Retained leases**?

- A. Organization / Project Settings → Pipelines → Settings (Retention rules: days to keep runs, artifacts, and pull request runs) + Retention Leases on production-deployed runs
- B. Delete the Git repository branches every 30 days
- C. Set `Cache@2` retention to 0 days
- D. Move `azure-pipelines.yml` to `.github/`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Azure DevOps **Pipeline Retention Settings** define how long runs and pipeline artifacts are retained globally per project, while **Retention Leases** automatically protect runs linked to releases/environments or manually marked "Retain".
- **Why Distractors Fail:**
  - *B, C, D:* Deleting Git branches doesn't delete stored pipeline artifacts; `Cache@2` has a separate 7-day cache eviction limit unrelated to published artifacts.

</details>

---

### Question 21 — Multiple Select (Pipeline Testing Strategy: Flaky Tests, Code Coverage Gates & Test Pyramid)
A platform engineering squad wants to eliminate false-negative PR failures caused by intermittent UI tests while enforcing strict unit-test quality gates on every Pull Request in **Azure DevOps**. Which **three** capabilities in **Azure Pipelines & Azure Test Plans** directly implement Microsoft's recommended pipeline testing strategy? (Choose three.)

- A. Enable **Flaky Test Management** (*Test management settings → Flaky test detection*), and configure *"Flaky tests included in test pass percentage = Off"* so detected flaky tests are tracked for quarantine/bug creation without falsely failing otherwise-green PR builds.
- B. Configure an **`azurepipelines-coverage.yml`** file at the repo root (e.g., `coverage: status: on, diff: target: 80%`) combined with a **PR Status Check Branch Policy** to block Pull Requests whenever **diff code coverage** on newly changed lines drops below 80%.
- C. Structure tests around the **Shift-Left Test Pyramid**: run fast, isolated **L0/L1 in-memory unit tests** on every PR commit before packaging, and run slower **L2/L3 functional/E2E integration tests** against deployed staging environments using `VSTest@2`/`VSTest@3` with parallel multi-agent test slicing (`strategy: parallel: 4`).
- D. Replace all unit tests with manual PDF checklists emailed after production deployment.
- E. Run 4-hour Selenium browser suites synchronously inside a client-side `pre-commit` hook on developer laptops.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B, C**
- **Why Correct:** Hits every core AZ-400 pipeline testing topic:
  1. **Flaky test detection & pass-rate exclusion** prevents unreliable E2E tests from eroding developer trust in CI (**A**).
  2. **`azurepipelines-coverage.yml` diff coverage gates** enforce test coverage specifically on *modified PR lines* rather than penalizing a 2-line bugfix for 10-year-old legacy uncovered classes (**B**).
  3. **Microsoft's L0/L1/L2/L3 Test Taxonomy** (L0 = pure in-memory unit tests with zero DB/filesystem/network dependencies; L1 = unit + local SQL/filesystem; L2 = functional tests against testable service deployment; L3 = full production-like E2E tests) + multi-agent parallel test slicing (**C**).

</details>

---

### Question 22 — Build List / Sequence Ordering (SonarQube / SonarCloud Quality Gate Enforcement in CI)
You are integrating **SonarQube** into an Azure Pipelines `.NET 8` YAML build so that Pull Requests automatically receive inline code-smell/vulnerability decorations AND **fail/block PR completion if the SonarQube Quality Gate fails**. Place the **4 mandatory pipeline steps/policies** in exact execution order:

**Candidate Steps:**
1. Run **`SonarQubePrepare@6`** (`Prepare Analysis Configuration`) **before** compiling code—specifying the SonarQube service connection, project key, and coverage report paths (`opencover` / `cobertura`).
2. Compile the `.NET` solution (`dotnet build`) and execute unit tests (`dotnet test --collect:"XPlat Code Coverage"`) so the Roslyn analyzer hooks injected during `Prepare` observe the compilation and coverage output.
3. Run **`SonarQubeAnalyze@6`** (`Run Code Analysis`) followed by **`SonarQubePublish@6`** (`Publish Quality Gate Result`, optionally setting `pollingTimeoutSec` / failing on Quality Gate error).
4. Configure an **Azure Repos Branch Policy → Status Check** requiring the **`SonarQube/quality gate`** status to succeed before any PR targeting `main` can merge.
5. *(Distractor)* Run `SonarQubePrepare@6` *after* `dotnet build` has already finished compiling.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Distractor 5 Fails (Classic AZ-400 Trap):** For compiled languages (`C#` / `.NET`, `Java`, `C++`), **`SonarQubePrepare` MUST run BEFORE the build task** because it hooks into MSBuild/Roslyn during compilation! Running `Prepare` after `dotnet build` produces zero C# AST analysis.

</details>

---

### Question 23 — Single Choice (Container Build Strategy: Multi-Stage `Dockerfile`s, Non-Root & `az acr build`)
A security review flags two problems with your team's microservice Docker builds:
1. Production container images are **1.4 GB** and contain the full `.NET SDK`, `gcc`, `curl`, and cached NuGet credentials left over from compilation, running as `UID 0 (root)`.
2. A locked-down build agent pool forbids running a privileged Docker daemon (`dockerd` / Docker-in-Docker) on agent hosts.

Which two changes resolve **both** issues cleanly?

- A. Refactor into a **multi-stage `Dockerfile`** (`FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build` → `COPY --from=build /app/publish .` into a minimal `mcr.microsoft.com/dotnet/aspnet:8.0-noble-chiseled` distroless/non-root runtime stage with `USER $APP_UID`, passing feed credentials via BuildKit `--secret` mounts rather than `ARG`/`ENV`), AND offload daemonless cloud image builds directly to **`az acr build` (ACR Tasks)**!
- B. Run `docker squash` after `ENV NUGET_PAT=...` inside a single-stage `sdk:8.0` image running `--privileged`.
- C. Store compiled binaries inside an unencrypted public FTP server downloaded at container startup by `root`.
- D. Disable container builds and copy raw `.cs` source files onto production AKS worker nodes via SSH.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. **Multi-stage `Dockerfile`s** strip SDKs, compilers, and intermediate build layers completely—copying only compiled artifacts into a tiny **chiseled/distroless non-root** runtime image.
  2. Never pass package-feed PATs via `ARG` or `ENV` inside a single-stage image (they persist in `docker history`!); use multi-stage discard or BuildKit `--mount=type=secret`.
  3. **`az acr build` (ACR Tasks)** streams the build context tarball over HTTPS to Azure Container Registry and builds the image remotely in Azure—requiring **zero local Docker daemon** on the CI agent!

</details>

---

### Question 24 — Drag-and-Drop Matching (Azure Artifacts Feed Permission Roles & Dependency Confusion Defense)
Match each **Azure Artifacts** feed permission role (`Reader`, `Collaborator`, `Contributor`, `Owner`) to its exact least-privilege capability.

| Feed Capability | Exact Azure Artifacts Role |
| :--- | :--- |
| 1. Restore/install packages already present in the feed (cannot pull/save new packages from upstream public registries like `npmjs.org` or `nuget.org`, and cannot publish internal packages). | `[ Role A ]` |
| 2. Restore packages AND **save/cache new packages pulled through Upstream Sources** (`nuget.org` / `pypi.org`), **WITHOUT** having permission to push/publish custom packages directly to the feed. | `[ Role B ]` |
| 3. Push/publish new internal package versions (`dotnet nuget push`), unlist packages, AND pull/save upstream packages (cannot delete packages permanently or edit feed permissions). | `[ Role C ]` |
| 4. Manage feed permissions, delete/purge package versions permanently, edit views (`@Release`), and configure upstream sources. | `[ Role D ]` |

*Choices:* `Reader` | `Collaborator` | `Contributor` (formerly Publisher) | `Owner`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Reader`**
  - **2 → `Collaborator`** *(High-frequency AZ-400 exam trap! Developers on local workstations should be assigned **`Collaborator`** [NOT `Contributor`!]: they can cache approved upstream public packages transparently on `npm install` / `dotnet restore`, while **only automated CI pipelines** hold `Contributor` to publish internal packages!)*
  - **3 → `Contributor`**
  - **4 → `Owner`**
- **Upstream Dependency Confusion / Shadowing Bonus Rule:** Once a package name (`Contoso.Core`) is published internally to `@Local` in an Azure Artifacts feed, **Azure Artifacts blocks upstream sources from overriding that package ID** unless explicitly allowed—defeating public registry dependency-confusion attacks when clients consume only the single private Azure Artifacts feed!

</details>

---

### Question 25 — Single Choice (GitHub Packages Granular Permissions & `GITHUB_TOKEN` Publishing)
Your organization hosts 30 microservices in GitHub Enterprise and publishes Docker container images to **GitHub Container Registry (`ghcr.io`)** inside **GitHub Packages**. You want a GitHub Actions workflow inside `repo-billing` to build and push `ghcr.io/contoso/billing-api:1.2.0` **without creating any long-lived Personal Access Token (PAT)**, while granting `repo-e2e-tests` read-only pull access to that container package. How should this be configured?

- A. Declare **`permissions: packages: write`** (and `contents: read`) on the build job in `repo-billing` and authenticate `docker/login-action` using **`${{ secrets.GITHUB_TOKEN }}`**, then in the `ghcr.io/contoso/billing-api` **Package Settings → Manage Actions access**, grant `repo-e2e-tests` the `Read` role!
- B. Generate a classic user PAT with `admin:org` and `delete:packages` scopes that never expires and paste it into all 30 repositories.
- C. Make `ghcr.io/contoso/billing-api` public to the entire internet so `repo-e2e-tests` can pull without authentication.
- D. Use `AzureFileCopy@5` to push OCI layers to `ghcr.io`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **GitHub Packages (`ghcr.io`)** supports **granular container-level permissions** decoupled from single-repo boundaries: workflows push using the ephemeral per-job **`GITHUB_TOKEN`** (`packages: write`), and cross-repository consumer workflows (`repo-e2e-tests`) are granted explicit `Read` access under **Package Settings → Manage Actions access** with zero PATs!

</details>

---

### Question 26 — Hotspot: Private Bicep Module Registry (`br:`) & Azure Deployment Stacks
Complete the Bicep module reference and CLI command below so platform teams publish approved, versioned VNet/AKS Bicep modules privately across the enterprise and automatically clean up deleted child resources safely:

```bicep
// 1. Reference version `v2.1.0` of approved `aks-cluster` Bicep module hosted in private Azure Container Registry `acrplatform.azurecr.io`:
module aks '[ br:acrplatform.azurecr.io/bicep/modules/aks-cluster:v2.1.0 / https://acrplatform.blob.core.windows.net/aks.bicep / ts:acrplatform/aks:v2.1.0 ]' = {
  name: 'aksDeploy'
  params: { clusterName: 'aks-prod-01' }
}
```

```bash
# 2. Publish a local module into the Private Bicep Registry:
az bicep [ publish --file aks.bicep --target br:acrplatform.azurecr.io/bicep/modules/aks-cluster:v2.1.0 / push-artifact / decompile ]

# 3. Deploy via Azure Deployment Stacks so removing a resource from main.bicep deletes it in Azure AND blocks manual portal deletions (`denyDelete`):
az stack group create --name stack-prod --resource-group rg-prod --template-file main.bicep \
  --action-on-unmanage [ deleteAll / keepForever / completeMode ] \
  --deny-settings-mode [ denyDelete / none / readOnlyLock ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`br:acrplatform.azurecr.io/bicep/modules/aks-cluster:v2.1.0`** *(`br:` = OCI **Bicep Registry** hosted in Azure Container Registry; whereas `ts:` references an ARM **Template Spec**!)*
  2. **`publish --file aks.bicep --target br:acrplatform.azurecr.io/bicep/modules/aks-cluster:v2.1.0`** *(Callers require `AcrPull`; publishers require `AcrPush` on the ACR.)*
  3. **`deleteAll`** + **`denyDelete`** *(**Azure Deployment Stacks** replace risky `--mode Complete` RG wipes by tracking exact managed resource membership and enforcing native **Deny Assignments**!)*

</details>

---

### Question 27 — Single Choice (Agentless `pool: server` Jobs vs. Agent Jobs in Azure Pipelines)
In a multi-stage YAML pipeline, you must pause between `Deploy_Canary` and `Deploy_Prod_100` to:
1. Send an authenticated webhook payload to an internal Change Management REST API (`https://cab.contoso.com/api/notify`),
2. Wait for a human QA Lead to click **Resume** or **Reject** inside the pipeline run UI with instructions, and
3. Wait a mandatory 30-minute bake delay—all while consuming **0 seconds of Microsoft-hosted or self-hosted agent concurrency**.

How must this job be authored in `azure-pipelines.yml`?

- A. Define an **agentless job** using **`pool: server`** executing `InvokeRESTAPI@1`, `ManualValidation@0`, and `Delay@1` tasks.
- B. Define a standard job using `pool: vmImage: ubuntu-latest` running `curl`, `read -p`, and `sleep 1800`.
- C. Define a `container:` job with `timeoutInMinutes: 0`.
- D. Use `PublishBuildArtifacts@1` inside `pool: server` to compile and zip C# binaries.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **`pool: server`** runs directly on the Azure DevOps control plane with **zero build agent allocated** (consuming **0 parallel job slots** and **0 agent minutes**!). It supports exclusively server-side tasks (`ManualValidation@0`, `InvokeRESTAPI@1`, `AzureFunction@1`, `Delay@1`, `PublishToAzureServiceBus@1`).
- **Why Distractors Fail:**
  - *B:* Blocks a paid parallel agent slot for hours and fails on `read -p` non-interactive stdin.
  - *D:* `pool: server` has no local filesystem/checkout and **cannot** compile code or publish file artifacts!

</details>

---

### Question 28 — Single Choice (Classic Deployment Groups vs. YAML Environments with Virtual Machine Resources)
An enterprise is modernizing deployments targeting **24 on-premises and IaaS Windows Server IIS VMs** behind a hardware load balancer from **Classic Release Pipelines (Deployment Groups)** to **Multi-Stage YAML Pipelines**. What is the modern YAML equivalent of Classic Deployment Groups, and how does rolling health orchestration work?

- A. Create an **Azure Pipelines Environment** (e.g., `env-iis-prod`), register the 24 VMs as **Virtual Machine resources** inside that Environment using the PowerShell registration script (tagging VMs e.g. `role: web`), and target `environment: name: env-iis-prod, resourceType: VirtualMachine, tags: web` inside a `deployment:` job with **`strategy: rolling: maxParallel: 25%`**.
- B. Keep Classic Deployment Groups directly referenced inside `azure-pipelines.yml` via `deploymentGroup: iis-prod` (YAML natively supports Classic Deployment Groups without Environments).
- C. Install `kubectl` on IIS Windows Server 2019 without Kubernetes.
- D. SSH into all 24 VMs sequentially from a single bash `for` loop storing Domain Admin passwords in YAML variables.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Crucial AZ-400 migration trap! **Classic Deployment Groups are NOT supported in YAML pipelines** (*B is false!*). In Multi-Stage YAML, **Environments with `VirtualMachine` resources** replace Deployment Groups—providing agent-per-VM push/pull deployment, tag filtering (`tags: web, eastus`), full deployment history traceability, Environment Approvals & Checks, and **`strategy: rolling: maxParallel:`** batch updates!

</details>

---

### Question 29 — Hotspot: Semantic Versioning (`SemVer 2.0.0`) & Feed Views Promotion
Your SDK team follows strict **SemVer 2.0.0 (`MAJOR.MINOR.PATCH-prerelease+buildmetadata`)** and publishes NuGet packages to an **Azure Artifacts** feed using `@Local`, `@Prerelease`, and `@Release` views. Select the exact SemVer bump and Feed View behavior for each change:

```text
1. You remove an obsolete optional parameter from a public method signature (breaking binary/source compatibility for callers) on version `2.4.1`: [ 3.0.0 / 2.5.0 / 2.4.2 ]
2. You add a new backward-compatible overload method on version `3.0.0`: [ 3.1.0 / 3.0.1 / 4.0.0 ]
3. Best-Practice Artifact Immutability Pattern to Promote Tested Release Candidate Build `3.1.0` from QA to Production Consumers Without Recompiling Binaries: [ Promote the exact tested package artifact in Azure Artifacts into the `@Release` view (`ContosoFeed@Release`) / Recompile source code from scratch with a new timestamp and push a brand-new binary to a separate feed ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`3.0.0`** *(Breaking public API change → increment **`MAJOR`** and reset `MINOR` and `PATCH` to `0`!)*
  2. **`3.1.0`** *(Backward-compatible new functionality → increment **`MINOR`** and reset `PATCH` to `0`; backward-compatible bugfix → increment **`PATCH`**!)*
  3. **`Promote the exact tested package artifact in Azure Artifacts into the @Release view (ContosoFeed@Release)`** *(Core DevOps principle: **Build once, promote immutable binaries across views/environments**—never recompile for production!)*

</details>

---

### Question 30 — Drag-and-Drop Matching (Post-Provisioning Configuration Management & Desired State Drift Tools)
Match each hybrid infrastructure configuration-management requirement to the best tool tested on AZ-400.

| Configuration Management Requirement | Tool |
| :--- | :--- |
| 1. **Agentless** push-based YAML playbooks connecting over **SSH (Linux) or WinRM (Windows)** from a Linux control node/pipeline runner to configure middleware across multi-cloud VMs without installing persistent daemons on target hosts. | `[ Tool A ]` |
| 2. Native Azure policy-integrated **guest OS configuration auditing and remediation** (successor to legacy Automation State Configuration / PowerShell DSC v1) across both Azure VMs and **Arc-enabled** hybrid servers using DSC v3/Guest Configuration packages. | `[ Tool B ]` |
| 3. Build immutable golden `.vhd` / Managed Image artifacts across Windows & Linux ahead of boot time so autoscaling VMSS instances start pre-configured in seconds with zero boot-time package downloads. | `[ Tool C ]` |

*Choices:* `Ansible` | `Azure Machine Configuration (Azure Policy Guest Configuration)` | `HashiCorp Packer / Azure VM Image Builder`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Ansible`** *(Agentless, idempotent YAML playbooks over SSH/WinRM.)*
  - **2 → `Azure Machine Configuration (Azure Policy Guest Configuration)`** *(Modern ARM/Azure Policy-native replacement for retiring Azure Automation State Configuration, auditing & enforcing in-guest OS baselines across Azure + Arc servers!)*
  - **3 → `HashiCorp Packer / Azure VM Image Builder`** *(Immutable golden-image bakery; note Azure VM Image Builder is built directly on Packer under the hood!)*

</details>


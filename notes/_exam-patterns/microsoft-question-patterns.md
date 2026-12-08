# Microsoft Certification Question Patterns & Exam Rules

This reference documents the official Microsoft Certification exam experience, scoring mechanics, and all question formats used across **AZ-900**, **AZ-104**, **AZ-400**, and other Microsoft technical exams.

---

## 1. Official Scoring & Exam-Day Rules

- **Passing Score:** **700 or higher** on a scaled score of **1 to 1,000**.
  - *Scaled ≠ raw 70%*: Item difficulty varies across exam forms, so 700 represents the minimum scaled competency threshold rather than a fixed percentage of raw questions.
- **No Guessing Penalty:** Unanswered questions count as wrong; there is **no negative marking**. Never leave a question blank.
- **Partial Credit:** Many multi-part items (Multiple Select, Drag-and-Drop, Hot Area tables, Build List) award partial credit (typically 1 point per correctly answered component).
- **Unscored Beta / Pilot Items:** Exams may include unscored items being tested for future question pools. Treat every question as scored.
- **Question Count:** Typically **40–60 questions** per exam (exact count varies dynamically by form).
- **Unscheduled Breaks:** Permitted on technical exams (5 extra minutes are built into seat/exam buffer time), but **once you return, you cannot go back to questions viewed before the break**.
- **Open-Book Policy (Microsoft Learn Access):**
  - **Associate, Expert, and Specialty exams (AZ-104, AZ-400, etc.):** Open-book via a built-in **Microsoft Learn** split-pane browser inside the exam UI. Restricted strictly to `learn.microsoft.com` (no search engines, no external sites, no personal notes, and no extra time added for searching).
  - **Fundamentals exams (AZ-900, AI-900, SC-900, etc.):** **Closed-book** — Microsoft Learn is **not** available during Fundamentals exams.
- **Exam Sandbox:** Practice the exact UI, timer, split-screen case studies, and interactive controls beforehand using the official [Microsoft Exam Sandbox](https://learn.microsoft.com/en-us/credentials/support/exam-duration-exam-experience).

---

## 2. Complete Breakdown of Microsoft Question Formats

### 1. Single Choice (Best Answer)
- **What it looks like:** A scenario or conceptual prompt with 4+ radio-button options; select **exactly 1** answer.
- **What it tests:** Identifying the *most compliant, cost-effective, least-privileged, or officially recommended* solution (often two options technically work, but only one satisfies every constraint like "minimize administrative effort" or "lowest cost").
- **Strategy:** Eliminate options that violate explicit constraints (SKU limits, region rules, least privilege, cost).

### 2. Multiple Select (Multiple Response)
- **What it looks like:** Prompt specifies *"Each correct answer presents part of the solution"* OR *"Each correct answer presents a complete solution"*. Checkbox selection of 2 or 3 options.
- **Crucial Distinction:**
  - *"Part of the solution"* → You are assembling steps/components of **one** combined solution.
  - *"A complete solution"* → Each selected choice solves the problem **independently** (e.g., two different valid CLI/RBAC ways to achieve the same goal).
- **Strategy:** Re-read the exact phrasing before selecting. Partial credit is commonly awarded per correct selection.

### 3. Yes / No Problem-Solution Series *(Irreversible Navigation)*
- **What it looks like:** A fixed scenario + stated requirement followed by a **proposed solution**. You answer **Yes** (does it meet the goal?) or **No** (does it fail?). Often 3–4 consecutive questions share the same problem with different proposed solutions.
- **Navigation Lock:** **You CANNOT go back** to previous Yes/No items once you click Next.
- **Strategy:**
  - Check **every single requirement** in the prompt — a proposed solution often fixes 2 of 3 constraints and subtly misses 1 (making the answer **No**).
  - Do not assume there must be at least one "Yes" — all 3 in a series can be "No" or "Yes".

### 4. Case Studies *(Irreversible Section Navigation — Associate & Expert)*
- **What it looks like:** Split-screen layout with a multi-tab scenario on the left (`Overview`, `Existing Environment`, `Requirements`, `Planned Changes`, etc.) and 4–6 linked questions on the right.
- **Navigation Lock:** Once you leave a Case Study section and confirm submission, **you CANNOT return** to review or edit those answers.
- **Strategy:**
  1. Read the **question first**, then jump directly to the relevant Case Study tab (`Requirements`, `Networking`, `Security`, `Identity`).
  2. Flag constraint keywords: *must*, *minimize cost*, *least privilege*, *no downtime*, *existing SKU*.
  3. Watch out for cross-tab dependencies (e.g., a VM listed in `Existing Environment` has a Basic SKU that invalidates an option in `Requirements`).

### 5. Hot Area (Dropdowns, Exhibits, Diagrams, Code Completion)
- **What it looks like:** An interactive image, table, Azure Portal screenshot, architecture diagram, or code/YAML/CLI/PowerShell/Bicep snippet with selectable dropdowns or clickable hot spots.
- **Common appearances:**
  - **AZ-900:** Yes/No statement tables (3 statements per question) or selecting the right service tier in a table.
  - **AZ-104:** Completing `az` CLI / `Az` PowerShell commands, ARM/Bicep resource properties, NSG rule priorities/actions, or RBAC JSON scopes.
  - **AZ-400:** Completing Azure Pipelines YAML (`trigger`, `stages`, `jobs`, `environment`, `strategy`), GitHub Actions workflows (`permissions: id-token: write`), or Bicep/Terraform blocks.
- **Strategy:** Evaluate each dropdown independently; partial credit is frequently awarded per dropdown.

### 6. Drag-and-Drop / Matching
- **What it looks like:** Left column of Azure services, roles, storage tiers, or DevOps concepts; right column of requirements/definitions. Drag items into target boxes (sometimes an item can be used **once, more than once, or not at all**).
- **Strategy:** Always check the instruction note (*"Each option may be used once, more than once, or not at all"*). Lock in unambiguous 1-to-1 matches first.

### 7. Build List / Reorder Sequence
- **What it looks like:** Pool of 5–7 actions on the left; move the **3–5 required actions** to the answer area on the right **in exact chronological order**.
- **Common appearances:**
  - **AZ-900:** Order of Azure governance hierarchy or deployment steps.
  - **AZ-104:** Sequence to move a VM/disk, attach an NSG/Peering, configure Private Endpoint + Private DNS, or restore via Azure Backup.
  - **AZ-400:** Sequence for configuring OIDC federated credentials, Azure Artifacts upstream feeds, canary deployment gates, or branch policies.
- **Strategy:** Anchor the **prerequisite first step** (e.g., create Resource Group / register provider / create identity) and the **final verification/binding step**. Note that unused distractors belong left behind in the source pool.

### 8. Active Screen & Performance-Based Labs *(Select Role-Based / Expert Exams)*
- **What it looks like:**
  - **Active Screen:** Simulated Azure Portal / DevOps UI where you click menus or toggle settings directly.
  - **Labs:** Live sandboxed Azure environment with 6–10 real tasks (e.g., create an NSG rule, configure Storage lifecycle policy, assign RBAC). When labs are present, exam time is typically extended to **120 min** (140 min seat time).
- **Strategy:** Read task names and resource group names carefully; verify final saved state in the portal/CLI before moving on.

### 9. Evaluate Underlined Text ("No change is needed") *(Common on AZ-900)*
- **What it looks like:** A statement with an underlined phrase. Option A is always **"No change is needed"**, and Options B–D propose replacement phrases.
- **What it tests:** Precise service boundaries, SLA guarantees, governance scopes, and Azure lifecycle rules where one wrong noun invalidates an otherwise accurate sentence.
- **Strategy:** Read the full sentence with each replacement plugged in. Watch for absolute words (*always*, *only*, *automatically deleted*) and swapped service names (e.g., *Azure Policy* vs. *Azure Resource Manager*, *Azure Activity Log* vs. *Azure Monitor*).

---

## 3. Format Mix by Certification Tier

| Question Format | AZ-900 (Fundamentals) | AZ-104 (Associate) | AZ-400 (Expert) |
| :--- | :---: | :---: | :---: |
| Single Choice | High | High | High |
| Evaluate Underlined Text ("No change is needed") | **High** | Rare | Rare |
| Multiple Select | Moderate | Moderate | Moderate |
| Drag-and-Drop / Matching | High | Moderate | Moderate |
| Hot Area (Tables / Code / CLI / YAML) | High (Statements/Tables) | High (CLI/PS/Bicep/NSG) | High (YAML/Actions/IaC) |
| Build List / Reorder | Low–Moderate | Moderate | Moderate |
| Yes/No Problem-Solution Series | Moderate–High | **High** | **High** |
| Case Studies | **None** | **1–2 Case Studies** | **1–2 Case Studies** |
| Labs / Active Screen | **None** | Possible | Possible |

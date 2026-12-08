# AZ-900 Domain 3 Hard MCQs: Describe Azure Management and Governance (25 Questions)

- **Exam:** AZ-900 — Microsoft Azure Fundamentals (`AZ900-D3`, 30–35% Weight)
- **Difficulty:** Hard / Trap-Focused (No duplicates from `az900-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Evaluate Underlined Text, Multiple Select, Irreversible Yes/No Series, Hotspot 3-Statement Matrix, Hotspot Dropdown, Drag-and-Drop

---

### Question 1 — Single Choice (Cost Optimization: Reservations vs. Savings Plan vs. Spot)
A startup runs a fault-tolerant, stateless machine-learning batch job that can tolerate sudden interruption with 30 seconds' notice, and wants up to **90% discount** compared to pay-as-you-go VM rates without committing to a 1-year or 3-year contract. Which pricing option should they choose?

- A. Azure Reserved Virtual Machine Instances (3-year)
- B. Azure Spot Virtual Machines
- C. Azure Savings Plan for Compute (1-year)
- D. Azure Hybrid Benefit

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Azure Spot Virtual Machines**
- **Why Correct:** **Spot VMs** leverage unused Azure capacity at deep discounts (up to ~90%) with **no term commitment**, ideal for interruptible/stateless workloads since Azure can evict the VM when capacity is needed elsewhere.
- **Why Distractors Fail:**
  - *A, C:* Reservations and Savings Plans require **1-year or 3-year** commitments and guarantee uninterrupted capacity.
  - *D:* Azure Hybrid Benefit reduces Windows/SQL licensing cost using existing Software Assurance/subscription licenses—it does not apply to interruptible compute capacity without commitment.

</details>

---

### Question 2 — Single Choice (Reservations vs. Azure Savings Plan)
An enterprise spends \$15,000/month on compute across changing VM families (`D-series` today, migrating to `E-series` and `Azure Container Apps` next quarter across multiple regions). They want a **1-year commitment discount** that automatically follows their usage across **different VM families, regions, and compute services** rather than locking into one VM series/region. What should they buy?

- A. Azure Reserved Instance (Standard_D4s_v5 in East US)
- B. **Azure Savings Plan for Compute**
- C. Azure Spot VMs
- D. Azure Free Account

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Azure Savings Plan for Compute**
- **Why Correct:** An **Azure Savings Plan for Compute** commits to a fixed hourly spend (`$/hour`) for 1 or 3 years and applies discounts **automatically across VMs, Dedicated Hosts, Container Instances, Azure Functions Premium, and App Service across regions/families**—offering flexibility over rigid single-VM-family Reservations.
- **Why Distractors Fail:**
  - *A:* Standard Reserved Instances offer deeper discounts *only* for specific VM size families/regions (though Instance Size Flexibility applies within the same family/region).
  - *C, D:* Spot VMs can be evicted; Free Account is for trials.

</details>

---

### Question 3 — Evaluate Underlined Text ("No change is needed")
An organization wants to enforce that **every new resource deployed across 4 subscriptions must include both a `CostCenter` tag and an `Owner` tag**, while allowing non-compliant legacy resources to remain online for reporting. To enforce this rule automatically at deployment time, the organization should apply <u>a `ReadOnly` Resource Lock at the Management Group level</u>.

- A. No change is needed.
- B. an **Azure Policy Initiative** containing tag-enforcement policies assigned at the Management Group level
- C. an **Azure Cost Management Budget** alert
- D. a `CanNotDelete` lock on every Resource Group

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. an Azure Policy Initiative containing tag-enforcement policies assigned at the Management Group level**
- **Why Correct:** An **Azure Policy Initiative** bundles multiple policy definitions (require `CostCenter` + require `Owner`) into one assignment at the Management Group scope, enforcing tag rules on new deployments without touching running legacy resources.
- **Why Distractors Fail:**
  - *A, D:* Resource Locks cannot check tags, and a `ReadOnly` lock at Management Group scope would freeze **all writes/deployments** across all 4 subscriptions!
  - *C:* Budgets alert on spend thresholds; they don't enforce tag schemas during deployment.

</details>

---

### Question 4 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** A company operates 40 Windows/Linux servers **inside its own on-premises datacenter** plus 15 servers on **AWS EC2**. They want to manage all 55 non-Azure machines from the **Azure Portal** using **Azure Policy Guest Configuration, Azure Monitor, and Microsoft Defender for Cloud** as a single control plane.

**Proposed Solution:** They install **Azure Policy** directly on the AWS console without connecting the servers to Azure.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Azure Policy natively governs Azure ARM resources; non-Azure servers in on-prem/AWS cannot appear in the Azure control plane without onboarding them via **Azure Arc**.

</details>

---

### Question 5 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same multi-cloud/on-prem scenario (manage 40 on-prem + 15 AWS EC2 servers via Azure Policy, Azure Monitor, Defender for Cloud inside the Azure Portal).

**Proposed Solution:** They deploy **Azure Arc-enabled servers** (installing the Azure Connected Machine agent on the 55 machines) so each server projects into an Azure Resource Group.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** **Azure Arc** extends Azure Resource Manager (ARM) governance—letting on-premises, edge, and multi-cloud (AWS/GCP) servers appear in the Azure Portal for **Azure Policy, RBAC, Tags, Azure Monitor, and Defender for Cloud**.

</details>

---

### Question 6 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same multi-cloud/on-prem scenario.

**Proposed Solution:** They deploy **Azure Bastion** in a single Azure VNet without VNet/VPN peering or Azure Arc.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Azure Bastion provides RDP/SSH access to VMs inside connected VNets—it does not project on-premises/AWS servers into ARM for Azure Policy governance or monitoring.

</details>

---

### Question 7 — Single Choice (IaC: Imperative vs. Declarative — ARM & Bicep)
A DevOps engineer wants to provision 15 identical Azure environments reliably using **declarative Infrastructure as Code (IaC)** with cleaner, human-readable syntax than raw JSON—and the tool must transpile directly to native Azure Resource Manager (ARM) JSON during deployment with **no state file** to manage. Which tool meets this requirement?

- A. Azure CLI Bash scripts (`az vm create` loops)
- B. **Bicep**
- C. Azure PowerShell imperative scripts
- D. Azure Portal manual "Export template"

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Bicep**
- **Why Correct:** **Bicep** is Microsoft's **declarative** domain-specific IaC language that compiles cleanly into standard ARM JSON templates with no separate state file required.
- **Why Distractors Fail:**
  - *A, C:* Azure CLI and PowerShell scripts are **imperative** (procedural step-by-step commands), not declarative IaC.
  - *D:* Portal Export produces raw verbose JSON rather than clean Bicep syntax and isn't an IaC authoring language.

</details>

---

### Question 8 — Hotspot: Yes/No 3-Statement Matrix (Compliance, Purview & Service Trust Portal)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. The **Microsoft Service Trust Portal** provides independent audit reports (SOC 1/2/3, ISO 27001, GDPR whitepapers) proving how Microsoft's cloud infrastructure meets compliance standards. | ○ | ○ |
| 2. **Microsoft Purview** automatically prevents users from creating oversized Virtual Machines (`Standard_E64s_v5`) in a subscription. | ○ | ○ |
| 3. **Azure Monitor Application Insights** collects application-level performance telemetry (APM), request latencies, failed HTTP dependencies, and live exceptions. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. No | 3. Yes**
- **Rationale:**
  1. **Yes:** Service Trust Portal hosts Microsoft's third-party compliance audits, penetration test summaries, and regulatory documentation.
  2. **No:** Restricting VM SKUs is done by **Azure Policy** (`Allowed virtual machine size SKUs`); **Microsoft Purview** is for data governance, cataloging, and sensitivity labeling/DLP.
  3. **Yes:** Application Insights is the APM feature of Azure Monitor.

</details>

---

### Question 9 — Single Choice (Service Health Breakdown: Azure Status vs. Service Health vs. Resource Health)
Your single Linux VM `vm-orders` in East US suddenly goes unreachable. The **public Azure Status page** shows all services green globally, and **Service Health** shows zero regional incidents in East US. Where in the Azure Portal can you check if an isolated underlying host hardware issue affected **only `vm-orders`**?

- A. **Resource Health** (inside `vm-orders` or Service Health → Resource Health)
- B. Azure Pricing Calculator
- C. Azure Cost Management + Billing
- D. Microsoft Entra Connect Health

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Resource Health**
- **Why Correct:** Azure Service Health has three distinct levels:
  - **Azure Status** = global public view of major widespread outages.
  - **Service Health** = personalized view of regional service issues/planned maintenance affecting your subscriptions.
  - **Resource Health** = granular health of **each individual resource** (e.g., `vm-orders`) telling you whether downtime was caused by Azure hardware vs. user actions.
- **Why Distractors Fail:**
  - *B, C, D:* Calculators/Billing/Entra Connect Health do not diagnose VM host hardware faults.

</details>

---

### Question 10 — Drag-and-Drop Matching (Support Plans)
Match each organizational requirement to the **lowest-cost** Microsoft Azure Support Plan that provides it.

**Options:** `Basic` | `Developer` | `Standard` | `Professional Direct`

| Support Requirement | Correct Match |
| :--- | :--- |
| 1. Billing and subscription support + access to Azure Advisor and Service Health at **\$0/month** (no technical break-fix engineer support). | *(Match)* |
| 2. Lowest-cost plan allowing **opening technical support tickets** with engineers during **business hours via email** (non-production/trial dev). | *(Match)* |
| 3. Lowest-cost plan providing **24×7 access to technical support engineers via phone and email** with <1-hour SLA for critical business impact. | *(Match)* |
| 4. Fastest production break-fix escalation plus **ProDirect Delivery Manager advisory services and architecture guidance** for mission-critical workloads. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Basic**
  2. **Developer**
  3. **Standard**
  4. **Professional Direct**
- *(Cost order cheapest → most expensive: `Basic` → `Developer` → `Standard` → `Professional Direct` → `Unified Enterprise`.)*

</details>

---

### Question 11 — Multiple Select ("Each correct answer presents part of the solution")
A company wants to eliminate surprise monthly cloud invoices in its Pay-As-You-Go subscription. Which **two** Azure Cost Management features proactively notify finance stakeholders **before** or **as** monthly spend crosses 80% of target? (Choose two.)

- A. Create an **Azure Cost Management Budget** with threshold alert conditions (e.g., 80% Actual and 100% Forecasted) linked to an Action Group / email recipients.
- B. Review **Azure Advisor Cost recommendations** (such as shutting down or rightsizing underutilized VMs).
- C. Apply a `CanNotDelete` Resource Lock to the subscription (automatically freezes billing at \$500).
- D. Merge the Pay-As-You-Go subscription with an Enterprise Agreement via a support ticket.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** **Cost Management Budgets** fire email/Action Group notifications at actual or forecasted % thresholds (**A**), and **Azure Advisor** identifies idle/over-provisioned resources to lower spend (**B**).
- **Why Distractors Fail:**
  - *C:* `CanNotDelete` locks do *not* cap spending (only Free Trial/Sponsorship accounts have hard spending limits—Pay-As-You-Go has no automatic spend shutoff unless you trigger an Action Group runbook from a Budget!).
  - *D:* Subscriptions cannot be merged.

</details>

---

### Question 12 — Hotspot: Dropdown Completion (Azure Monitor & Governance Tools)
Complete each governance or monitoring rule:

1. If you apply a **`CanNotDelete`** lock on Resource Group `rg-data`, can a user with `Owner` permissions add a **new** storage account inside `rg-data`? `[ Yes — CanNotDelete permits creating and modifying resources, blocking only deletion | No — all writes are blocked ]`
2. If you apply a **`ReadOnly`** lock on a Storage Account `stprod01`, what happens to applications reading blobs via **Data Plane** keys/SAS? `[ Blob reads fail because ReadOnly lock also blocks listing Storage Account keys (`listKeys` POST action)! | Blob writes still succeed ]`
3. Which Azure Monitor component stores structured logs across VMs, containers, and PaaS services and queries them with **Kusto Query Language (KQL)**? `[ Azure Advisor | Log Analytics workspace | Azure Pricing Calculator ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Yes — `CanNotDelete` permits creating and modifying resources, blocking only deletion**
  2. **Blob reads fail because `ReadOnly` lock also blocks listing Storage Account keys (`listKeys` POST action)!** *(Brutal real-world trap: `listKeys` is a `POST` ARM operation, so `ReadOnly` locks break tools/apps that call `listKeys`!)*
  3. **Log Analytics workspace**

</details>

---

### Question 13 — Evaluate Underlined Text ("No change is needed")
An administrator needs to store 1,000 automated deployment JSON definitions in version control so infrastructure changes are repeatable and peer-reviewed. When using **ARM templates**, the templates are executed <u>imperatively in bash step-by-step order, requiring you to write explicit rollback logic if step 4 fails</u>.

- A. No change is needed.
- B. declaratively, describing the desired end state while Azure Resource Manager orchestrates dependencies and idempotency
- C. only from Windows PowerShell ISE on Windows 11
- D. exclusively for IaaS virtual machines and never for PaaS databases

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. declaratively, describing the desired end state while Azure Resource Manager orchestrates dependencies and idempotency**
- **Why Correct:** ARM templates (and Bicep) are **declarative** and **idempotent**—you declare *what* the final infrastructure should look like, and ARM calculates dependencies and order.
- **Why Distractors Fail:**
  - *A:* Bash/CLI loops are imperative, not ARM templates.
  - *C, D:* ARM templates run cross-platform (Portal, CLI, PowerShell, CI/CD) and deploy almost all Azure resource types (IaaS, PaaS, networking, governance).

</details>

---

### Question 14 — Single Choice (RBAC vs. Azure Policy Core Boundary)
A finance manager asks why **both** Azure RBAC and Azure Policy exist if both restrict users. Which sentence **accurately** differentiates them?

- A. Azure RBAC restricts *which regions* resources can be placed in; Azure Policy assigns user roles like `Reader`.
- B. **Azure RBAC** controls **who** has permission to perform **what actions** on resources; **Azure Policy** enforces **what properties and states** resources themselves must comply with (e.g., allowed VM SKUs, mandatory tags, encryption enabled) regardless of who deploys them.
- C. Azure RBAC applies only to Microsoft Entra ID users; Azure Policy applies only to Azure VMs.
- D. Azure Policy overrides RBAC by granting `Owner` permissions to non-compliant users.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** RBAC = **Identity actions** (*"Can Alice create a VM?"*). Azure Policy = **Resource compliance** (*"Even if Alice is Owner, can ANYONE create an unencrypted disk or deploy outside West Europe?"*).
- **Why Distractors Fail:**
  - *A:* Reverses RBAC and Azure Policy.
  - *C:* RBAC governs all Azure ARM resources (and data planes); Azure Policy governs all ARM resource types across subscriptions/management groups.
  - *D:* Policy never elevates user RBAC permissions.

</details>

---

### Question 15 — Hotspot: Yes/No 3-Statement Matrix (Cost Factors & Portal Operations)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. Selecting a different Azure region (e.g., `East US` vs. `Brazil South`) can change the hourly price of the exact same Virtual Machine size. | ○ | ○ |
| 2. Outbound data transfer between two Virtual Machines in **different Availability Zones** within the same Azure region can incur cross-zone bandwidth charges depending on the architecture/pricing model, whereas traffic inside a single zone stays free. | ○ | ○ |
| 3. Creating an **Enterprise Agreement (EA)** or **Microsoft Customer Agreement (MCA)** subscription prevents using Azure Cost Management + Billing. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. Yes | 3. No**
- **Rationale:**
  1. **Yes:** Azure pricing varies by **Geography / Region** due to local power, taxes, and datacenter operating costs.
  2. **Yes:** Geography/location is a primary Azure cost factor (intra-region same-zone is free, while cross-region egress and certain cross-zone scenarios carry bandwidth pricing—always factor network topology into cost estimates).
  3. **No:** Azure Cost Management + Billing is built-in free for EA, MCA, and Pay-As-You-Go subscriptions.

</details>

---

### Question 16 — Drag-and-Drop Matching (Pricing Calculator vs. TCO Calculator vs. Cost Management)
Match each financial planning task to the exact Azure cost tool designed for it.

| Financial Planning Task | Azure Tool |
| :--- | :--- |
| 1. Build a pre-deployment monthly cost estimate for a proposed architecture consisting of 4 `D4s_v5` VMs, 1 Standard Load Balancer, and 5 TB of `GZRS` Blob Storage. | `[ Tool A ]` |
| 2. Produce an executive ROI report comparing the 5-year cost of running 60 physical servers on-premises (including electricity, cooling, IT labor, and virtualization licenses) against migrating them to Azure. | `[ Tool B ]` |
| 3. Monitor actual live Azure spending across already-deployed subscriptions, configure an 80% forecasted spend budget alert, and analyze cost breakdowns by tag. | `[ Tool C ]` |

*Choices:* `Azure Pricing Calculator` | `Total Cost of Ownership (TCO) Calculator` | `Microsoft Cost Management` | `Azure Advisor Security Score`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Azure Pricing Calculator`** *(Estimates expected monthly/upfront Azure retail costs for specific Azure services/SKUs before deployment.)*
  - **2 → `Total Cost of Ownership (TCO) Calculator`** *(Compares current on-premises datacenter costs [hardware, power, cooling, networking, IT labor] vs. running equivalent workloads on Azure over 1–5 years.)*
  - **3 → `Microsoft Cost Management`** *(Tracks **actual** historical & forecasted cloud spend, enforces budgets/alerts, and exports billing data for active subscriptions.)*

</details>

---

### Question 17 — Hotspot: Yes/No 3-Statement Matrix (Azure Cloud Shell Architecture & Limits)
For each statement about **Azure Cloud Shell**, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. Azure Cloud Shell lets administrators switch between **Bash** (with `az` CLI pre-installed) and **PowerShell** (with `Az` cmdlets pre-installed) inside any modern web browser or the Azure mobile app without installing local CLI tools. | ○ | ○ |
| 2. To persist scripts and `$HOME/clouddrive` files across sessions, Azure Cloud Shell requires mounting an **Azure Files** share (or ephemeral session mode without persistence), and inactive interactive sessions automatically time out after **20 minutes**. | ○ | ○ |
| 3. Azure Cloud Shell can run continuously for 72 hours unattended to host production background web servers at zero storage or compute cost. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. Yes | 3. No**
- **Rationale:**
  1. **Yes:** Cloud Shell provides browser-authenticated, Microsoft-managed Linux containers supporting both **Bash** and **PowerShell**.
  2. **Yes:** Persistent Cloud Shell storage is backed by an **Azure Files** share (which incurs standard storage charges!), and interactive sessions disconnect after **20 minutes of inactivity**.
  3. **No:** Cloud Shell is strictly for interactive management/scripting (20-minute idle timeout, non-root firewall restrictions on inbound ports)—never for long-running production daemons.

</details>

---

### Question 18 — Single Choice (Purpose of Azure Arc)
An enterprise operates 200 Windows/Linux physical servers in Munich, 15 Amazon EKS Kubernetes clusters in AWS, and 80 VMs in Azure. Leadership wants a **single control plane** in the Azure Portal to organize all of those non-Azure servers and clusters using **Resource Groups and Tags**, audit their guest OS compliance via **Azure Policy**, and protect them with **Microsoft Defender for Cloud**. Which service enables this without migrating the workloads into Azure datacenters?

- A. Azure Migrate
- B. Azure Arc
- C. Azure Bastion
- D. Azure Virtual WAN

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Azure Arc** extends the **Azure Resource Manager (ARM)** control plane outside Azure by projecting on-premises, edge, and multi-cloud (AWS/GCP) servers, Kubernetes clusters, and SQL/data services as first-class ARM resources with tags, RBAC, Azure Policy guest configuration, AMA monitoring, and Defender for Cloud.
- **Why Distractors Fail:**
  - *A:* **Azure Migrate** assesses and moves workloads *into* Azure; it does not govern workloads remaining permanently on-premises or in AWS.
  - *C & D:* Provide RDP/SSH jump-host access inside Azure VNets and global SD-WAN hub routing respectively.

</details>

---

### Question 19 — Single Choice (Resource Tags & Inheritance Trap)
A FinOps engineer applies the tag `CostCenter: Finance-101` to Resource Group `rg-ledger-prod`, which already contains 12 Virtual Machines, 12 NICs, and 3 Storage Accounts. The next day, they filter **Microsoft Cost Management** by resource tag `CostCenter = Finance-101` and see **$0.00** in VM and Storage usage. Why?

- A. Tags can only be applied via Azure CLI and are ignored when applied in the Azure Portal.
- B. Tags applied to a Subscription or Resource Group are **not** automatically inherited by child resources; you must apply tags directly to the child resources or assign a built-in **Azure Policy** (`Inherit a tag from the resource group` with a remediation task).
- C. Virtual Machines and Storage Accounts do not support Azure Tags.
- D. Tags take 30 billing days before Azure Resource Manager saves them to resource metadata.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Classic AZ-900 & AZ-104 governance trap! Unlike **RBAC**, **Azure Policy**, and **Resource Locks**—all three of which **do** inherit automatically down `Management Group → Subscription → Resource Group → Resource`—**Tags do NOT inherit down the hierarchy automatically**. To enforce tag inheritance, use an **Azure Policy** `Modify` / `Append` definition.
- **Why Distractors Fail:**
  - *A & D:* Tags save immediately in ARM regardless of Portal/CLI/PowerShell/Bicep.
  - *C:* Nearly all ARM resources (including VMs, Disks, NICs, Storage Accounts) support up to **50 name-value tag pairs**.

</details>

---

### Question 20 — Multiple Select (Azure Advisor 5 Official Categories)
**Azure Advisor** analyzes your deployed Azure configurations and usage telemetry to generate proactive, personalized best-practice recommendations. Which **three** of the following are official **Azure Advisor recommendation categories**? (Choose three.)

- A. Reliability (formerly High Availability)
- B. Operational Excellence
- C. Cost
- D. Source Code Static Analysis (SAST)
- E. End-User Helpdesk Ticketing

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B, C**
- **Why Correct:** Azure Advisor's **five** pillars mirror the **Azure Well-Architected Framework**:
  1. **Reliability** *(formerly named High Availability)*
  2. **Security** *(integrated from Defender for Cloud)*
  3. **Performance**
  4. **Cost** *(idle VMs, right-sizing, Reserved Instances/Savings Plans)*
  5. **Operational Excellence**
- **Why Distractors Fail:**
  - *D:* Handled by CodeQL / GHAS / SonarQube in CI/CD, not Azure Advisor.
  - *E:* Handled by ITSM tools (ServiceNow, Jira), not Azure Advisor.

</details>

---

### Question 21 — Evaluate Underlined Text ("No change is needed")
Review the underlined text. If it makes the statement correct, select *"No change is needed"*. If the statement is incorrect, select the answer choice that makes the statement correct.

> Discovering sensitive PII across Azure SQL, Amazon S3, and Power BI datasets, mapping automated data lineage, and applying sensitivity classifications across your hybrid data estate is the primary purpose of <u>Azure Policy</u>.

- A. No change is needed.
- B. Microsoft Purview
- C. Azure Service Health
- D. Azure Resource Locks

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Microsoft Purview** is Microsoft's unified **data governance, risk, and compliance** portfolio (combining Purview Data Map, Data Catalog/Lineage, Information Protection sensitivity labels, Data Loss Prevention, and Compliance Manager). **Azure Policy** governs *ARM control-plane resource properties* (SKUs, regions, tags), NOT deep inside-table PII column scanning or cross-cloud data lineage.
- **Why Distractors Fail:**
  - *A:* Azure Policy cannot scan SQL columns or S3 objects for credit card numbers or build data lineage graphs.
  - *C & D:* Track Azure platform outages and block ARM delete/write calls respectively.

</details>

---

### Question 22 — Single Choice (Resource Locks Precedence & `ReadOnly` Side-Effect Trap)
An administrator places a **`ReadOnly` lock** on Resource Group `rg-shared-storage`, which contains a general-purpose v2 Storage Account `stprodlogs01` and a running Linux VM `vm-jump01`. Another engineer who holds the **`Owner`** RBAC role on the subscription attempts to:
1. List the Storage Account's **access keys** via the Azure Portal (`listKeys` operation) to generate an Account SAS, and
2. Stop/Deallocate `vm-jump01`.

What happens?

- A. Both operations succeed because the `Owner` role bypasses all Resource Locks automatically.
- B. Both operations **fail**: `ReadOnly` locks inherit to all child resources, override even `Owner` permissions, and block HTTP `POST` control-plane actions—including `Microsoft.Storage/storageAccounts/listKeys/action` and `Microsoft.Compute/virtualMachines/deallocate/action`—until an authorized user removes the lock.
- C. Listing storage keys succeeds because "list" is read-only, while stopping the VM fails.
- D. Stopping the VM succeeds, while listing storage keys deletes the lock automatically.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** One of Microsoft's most notorious real-world & exam traps!
  1. **Resource Locks override RBAC** (even `Owner` cannot bypass a lock without **first deleting the lock**).
  2. **`ReadOnly` locks block all ARM `PUT`, `PATCH`, `DELETE`, and state-changing/secret-returning `POST` operations**. Because retrieving Storage Account keys (`listKeys`) is an ARM HTTP `POST` action (since keys grant write access to data), a **`ReadOnly` lock blocks `listKeys`** AND blocks starting/restarting/stopping VMs!
- **Why Distractors Fail:**
  - *A:* `Owner` has permission to *delete* the lock (`Microsoft.Authorization/locks/delete`), NOT ignore an active lock.
  - *C:* `listKeys` is an HTTP `POST` operation in ARM, so `ReadOnly` blocks it!
  - *D:* Stopping a VM mutates compute state (`POST`) and is blocked by `ReadOnly`.

</details>

---

### Question 23 — Multiple Select (Factors Affecting Costs in Azure)
Which **three** actions directly **increase** your monthly Azure invoice? (Choose three.)

- A. Uploading 50 TB of backup data from your on-premises datacenter **into** an Azure Blob Storage account in `East US` (inbound network ingress alone, excluding storage capacity).
- B. Replicating 50 TB of data from a Virtual Machine in `East US` **out** to a Virtual Machine in `West Europe` across different continents/billing zones.
- C. Leaving an Azure Virtual Machine in the **Stopped (OS shutdown from inside Windows Guest OS)** state without deallocating it via Azure Resource Manager, while keeping a **Static Public IP** attached.
- D. Changing a storage account from `Locally Redundant Storage (LRS)` in `Cool` tier to `Geo-Zone-Redundant Storage (GZRS)` in `Hot` tier for the same 50 TB of frequently read blobs.
- E. Organizing existing resources into 25 logical Resource Groups and applying 15 Tags to each resource.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **B, C, D**
- **Why Correct:**
  - **B:** Cross-region / inter-continental **outbound data transfer (egress)** is metered by billing zone.
  - **C:** Shutting down from inside the guest OS leaves the VM in **`Stopped` (not `Stopped (deallocated)`)**, so physical host cores remain reserved and **full hourly VM compute charges continue**!
  - **D:** `GZRS` stores 6 copies across 3 zones + paired region (higher `/GB` storage rate than `LRS` 3 copies), and `Hot` tier carries higher per-GB capacity storage pricing than `Cool`.
- **Why Distractors Fail:**
  - *A:* **Inbound data transfer (ingress) into Azure datacenters is ALWAYS FREE** (you pay for storage at rest, never for inbound bandwidth bytes).
  - *E:* Creating **Resource Groups, Management Groups, Tags, and Azure RBAC assignments is 100% FREE**.

</details>

---

### Question 24 — Drag-and-Drop Matching (Azure Monitor Ecosystem Components)
Match each observability use case to the exact **Azure Monitor** feature.

| Observability Use Case | Azure Monitor Feature |
| :--- | :--- |
| 1. Write Kusto Query Language (**KQL**) queries across centralized VM syslogs, Activity Logs, and firewall tables stored in a workspace. | `[ Feature A ]` |
| 2. Instrument a `.NET` or `Node.js` web API to capture distributed HTTP request traces, SQL dependency latencies, unhandled exceptions, and live request rates. | `[ Feature B ]` |
| 3. Evaluate lightweight numerical time-series counters (such as VM CPU % every 1 minute) in near real time for dashboarding and autoscale triggers. | `[ Feature C ]` |
| 4. Define a reusable notification list (SMS, Email, Webhook, ITSM, Azure Function) invoked whenever any metric or log threshold rule fires. | `[ Feature D ]` |

*Choices:* `Azure Monitor Metrics` | `Log Analytics` | `Application Insights` | `Action Groups`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Log Analytics`** *(Interactive KQL query engine over Azure Monitor Logs workspaces.)*
  - **2 → `Application Insights`** *(Application Performance Monitoring [APM] feature of Azure Monitor for web apps/microservices.)*
  - **3 → `Azure Monitor Metrics`** *(Fast time-series numeric database retained 93 days by default, driving autoscale and low-latency alerts.)*
  - **4 → `Action Groups`** *(Reusable receiver/automation target attached to Azure Monitor Alert Rules.)*

</details>

---

### Question 25 — Single Choice (Azure Resource Manager [ARM] Control-Plane Guarantee)
Whether an administrator provisions resources via the **Azure Portal**, **Azure CLI**, **Azure PowerShell**, **Bicep**, **ARM JSON templates**, or the **REST API**, why are governance rules never bypassed by switching from the Portal to CLI?

- A. Because Azure CLI and PowerShell silently open a headless browser session to `portal.azure.com` for every command.
- B. Because every management tool sends authenticated HTTPS requests through the exact same **Azure Resource Manager (ARM)** control-plane API, which uniformly evaluates Entra authentication, RBAC, Azure Policy, and Resource Locks before touching any resource provider.
- C. Because CLI commands execute only inside read-only sandboxes unless approved by Microsoft Support.
- D. Because Bicep files bypass ARM and write directly to hypervisor SQL tables using Kerberos.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Azure Resource Manager (ARM)** is the single, unified deployment and management layer for Azure. All SDKs, Portal blades, `az` CLI commands, `Az` PowerShell cmdlets, and Bicep/ARM templates converge on the exact same ARM REST endpoints, guaranteeing **consistent RBAC, Policy, Lock, and Activity Log enforcement** regardless of client tool.
- **Why Distractors Fail:**
  - *A:* CLI/PowerShell call ARM REST APIs directly with Entra bearer tokens, not a headless Portal browser.
  - *C:* Authorized CLI commands mutate live Azure resources directly.
  - *D:* Bicep transpiles into ARM JSON and deploys strictly through ARM.

</details>


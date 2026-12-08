# AZ-900 Domain 1 Hard MCQs: Describe Cloud Concepts (25 Questions)

- **Exam:** AZ-900 — Microsoft Azure Fundamentals (`AZ900-D1`, 25–30% Weight)
- **Difficulty:** Hard / Trap-Focused (No duplicates from `az900-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Evaluate Underlined Text, Multiple Select, Irreversible Yes/No Series, Hotspot 3-Statement Matrix, Hotspot Dropdown, Drag-and-Drop

---

### Question 1 — Single Choice (Shared Responsibility Boundary Trap)
A logistics firm deploys a custom invoicing web app onto **Azure App Service** (PaaS), stores uploaded PDFs in **Azure Blob Storage**, and authenticates employees via **Microsoft Entra ID**. During a security audit, who is responsible for securing the **application source code against SQL injection**, **configuring TLS 1.2 minimum on the App Service**, and **patching the underlying Windows/Linux host OS**?

- A. Microsoft owns all three responsibilities because App Service is PaaS.
- B. The customer owns SQL injection protection and App Service TLS configuration; Microsoft owns underlying host OS patching.
- C. The customer owns host OS patching and SQL injection protection; Microsoft owns App Service TLS configuration.
- D. Microsoft owns SQL injection protection and host OS patching; the customer owns only Microsoft Entra ID passwords.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Under the **Shared Responsibility Model** for **PaaS**, Microsoft manages the physical hardware, virtualization, and **underlying OS patching**. However, the **customer** remains responsible for **application security** (fixing SQL injection in code), **data/storage configuration**, **identity/access**, and **network/TLS configuration settings** exposed by the PaaS service.
- **Why Distractors Fail:**
  - *A, D:* Microsoft never fixes vulnerabilities inside your custom application code or configures your tenant's TLS settings on your behalf.
  - *C:* In PaaS, the customer has no OS access and does not patch the host OS.

</details>

---

### Question 2 — Evaluate Underlined Text ("No change is needed")
An enterprise uses **Microsoft 365** for email, **Azure Virtual Machines** for its legacy accounting server, and **on-premises VMware ESXi clusters** inside its owned datacenter for classified R&D workloads. This overall IT footprint is an example of a <u>multi-cloud</u> deployment model.

Instructions: Review the underlined text. If it makes the statement correct, select "No change is needed". Otherwise, select the answer choice that makes the statement correct.

- A. No change is needed.
- B. private cloud
- C. hybrid cloud
- D. serverless cloud

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. hybrid cloud**
- **Why Correct:** Combining **on-premises private infrastructure** with **public cloud services (Azure / Microsoft 365)** is a **hybrid cloud** model. **Multi-cloud** specifically refers to using **two or more public cloud providers** (e.g., Azure + AWS + GCP) simultaneously.
- **Why Distractors Fail:**
  - *A:* Only one public cloud provider (Microsoft) is used alongside on-premises servers, so it is hybrid, not multi-cloud.
  - *B:* Public Azure VMs and M365 are included, so it is not purely private.
  - *D:* Serverless is a compute execution model, not a cloud deployment model.

</details>

---

### Question 3 — Single Choice (Consumption Model & Serverless Economics)
A media company runs a nightly image-watermarking script that executes for **4 minutes per day** and sits completely idle for the remaining 23 hours and 56 minutes. Which cloud service model and pricing behavior minimizes cost with **zero idle compute billing**?

- A. Deploying a B-series Azure VM (IaaS) left running 24/7.
- B. Deploying **Azure Functions on a Consumption plan** (serverless), where billing occurs strictly per execution count and gigabyte-seconds of active memory/compute time.
- C. Purchasing a 3-year Azure Reserved VM Instance for a D4s_v5 VM.
- D. Building a private cloud cluster on-premises to avoid cloud metering.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Serverless computing** (Azure Functions Consumption plan) abstracts away server sizing and charges **only during active execution** (4 minutes/day), scaling to **zero** with zero idle compute charges.
- **Why Distractors Fail:**
  - *A, C:* Running a VM 24/7 or committing to a 3-year Reserved Instance charges for 24 hours/day even though the job runs only 4 minutes.
  - *D:* Building an on-prem cluster incurs massive CapEx for hardware sitting idle 99.7% of the time.

</details>

---

### Question 4 — Hotspot: Yes/No 3-Statement Matrix (CapEx, OpEx & Predictability)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. Under a consumption-based model, organizations avoid paying for unused over-provisioned peak capacity during off-peak months. | ○ | ○ |
| 2. Capital expenditure (CapEx) costs appear as immediate, variable monthly utility bills that fluctuate directly with hourly CPU usage. | ○ | ○ |
| 3. Cloud predictability includes both **performance predictability** (autoscaling/load balancing) and **cost predictability** (Pricing Calculator, TCO, Budgets, Reservations). | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. No | 3. Yes**
- **Rationale:**
  1. **Yes:** Consumption-based (pay-as-you-go) billing eliminates paying upfront for peak hardware capacity that sits idle most of the year.
  2. **No:** Variable hourly/monthly usage bills are **OpEx**; **CapEx** is upfront purchase of physical infrastructure amortized over years.
  3. **Yes:** Microsoft Learn explicitly defines Azure **predictability** across both *performance* (consistent SLA/scaling) and *cost* (forecasting/budgets/reservations).

</details>

---

### Question 5 — Multiple Select ("Each correct answer presents a complete solution")
A global bank already runs workloads in **Microsoft Azure** and **Amazon Web Services (AWS)**, and wants to maintain that architecture to avoid single-vendor lock-in and comply with regional data sovereignty rules. Which **two** terms accurately describe this strategy? (Choose two.)

- A. Multi-cloud deployment
- B. Using multiple public clouds simultaneously
- C. Private cloud deployment
- D. Dedicated on-premises CapEx hosting

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Running workloads across two or more distinct public cloud vendors (Azure + AWS) is **multi-cloud** (**A**), i.e., **using multiple public clouds simultaneously** (**B**).
- **Why Distractors Fail:**
  - *C, D:* Neither Azure nor AWS public cloud usage is private on-premises hosting.

</details>

---

### Question 6 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** A startup wants to launch a SaaS CRM portal with minimal IT staff. Their top priority is **eliminating OS patching, runtime upgrades, and application code maintenance** completely so staff only configure user roles, dashboards, and CRM fields.

**Proposed Solution:** They subscribe to **Microsoft Dynamics 365** (SaaS).

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** **Dynamics 365** is **SaaS**—Microsoft maintains the infrastructure, OS, runtime, AND the CRM application code/updates; the customer only configures CRM fields, workflows, and user access.

</details>

---

### Question 7 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same startup requirement (**eliminate OS patching, runtime upgrades, AND application code maintenance**).

**Proposed Solution:** They deploy an open-source CRM PHP codebase onto **Azure App Service** (PaaS).

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** While Azure App Service (PaaS) eliminates OS patching and PHP runtime management, the startup **still owns maintaining, securing, and updating the CRM application code itself**, violating the requirement to eliminate application code maintenance!

</details>

---

### Question 8 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same startup requirement (**eliminate OS patching, runtime upgrades, AND application code maintenance**).

**Proposed Solution:** They purchase a pre-configured CRM virtual appliance image from **Azure Marketplace** and run it on an **Azure Virtual Machine** (IaaS).

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Running a Marketplace image on an **Azure VM** is still **IaaS**—the customer remains responsible for OS patching, runtime updates, and maintaining the VM/application!

</details>

---

### Question 9 — Single Choice (RPO vs. RTO & Disaster Recovery Trap)
A hospital's EHR database must survive a regional natural disaster. Management sets two strict SLAs:
1. No more than **15 minutes** of recent patient transactions may be lost if the primary region fails.
2. Full service must be restored in the secondary region within **60 minutes**.

Which pair of Disaster Recovery metrics accurately describes (1) and (2)?

- A. (1) Recovery Time Objective (RTO) = 15 min; (2) Recovery Point Objective (RPO) = 60 min
- B. (1) Recovery Point Objective (RPO) = 15 min; (2) Recovery Time Objective (RTO) = 60 min
- C. (1) High Availability = 15 min; (2) Elasticity = 60 min
- D. (1) Vertical Scaling = 15 min; (2) Fault Tolerance = 60 min

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **RPO (Recovery Point Objective)** is the **maximum acceptable data loss measured in time** (15 minutes of transactions). **RTO (Recovery Time Objective)** is the **maximum acceptable downtime** until service is restored (60 minutes).
- **Why Distractors Fail:**
  - *A:* Swaps RPO and RTO (very common exam trap!).
  - *C, D:* HA, Elasticity, Scaling, and Fault Tolerance are not data-loss/recovery-time DR metrics.

</details>

---

### Question 10 — Drag-and-Drop Matching (Service Models & Shared Responsibility)
Match each cloud service or task on the left to its correct category on the right.

**Options:** `IaaS` | `PaaS` | `SaaS` | `Customer Responsibility (All Models)` | `Microsoft Responsibility (All Models)`

| Description | Correct Match |
| :--- | :--- |
| 1. You deploy an Azure Virtual Machine and manually install IIS, patch Windows Server, and configure firewall rules. | *(Match)* |
| 2. You deploy an Azure SQL Database and manage schemas and indexes while Microsoft patches the OS and SQL engine. | *(Match)* |
| 3. Physical datacenter badge access, cooling, and server hardware replacement. | *(Match)* |
| 4. Classifying confidential customer data, managing user accounts, and enforcing MFA. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **IaaS**
  2. **PaaS**
  3. **Microsoft Responsibility (All Models)**
  4. **Customer Responsibility (All Models)**

</details>

---

### Question 11 — Evaluate Underlined Text ("No change is needed")
An application consists of three independent components connected in series: an Application Gateway (`99.95%` SLA), an Azure Kubernetes Service control plane (`99.95%` SLA), and an Azure Cosmos DB account (`99.999%` SLA). Because the components depend on each other sequentially, the composite SLA for the overall application is <u>equal to the lowest single component SLA (99.95%)</u>.

- A. No change is needed.
- B. the average of the three SLAs (99.966%)
- C. the product of the three SLAs (`0.9995 × 0.9995 × 0.99999 ≈ 99.90%`)
- D. the highest single component SLA (99.999%)

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. the product of the three SLAs (`0.9995 × 0.9995 × 0.99999 ≈ 99.90%`)**
- **Why Correct:** Composite SLAs for dependent resources in series are calculated by **multiplying** their availability percentages together (`0.9995 * 0.9995 * 0.99999 = 0.99899025 ≈ 99.90%`), which is *lower* than any single component!
- **Why Distractors Fail:**
  - *A, B, D:* You never take the lowest, average, or highest SLA when components depend on one another sequentially.

</details>

---

### Question 12 — Hotspot: Dropdown Completion (Agility, Scalability & Manageability)
Select the correct cloud benefit for each scenario:

1. A startup spins up a global test lab across 3 continents in 10 minutes instead of waiting 4 months for hardware procurement: `[ Agility | Fault tolerance | Geo-redundancy ]`
2. Increasing an Azure SQL Database from 2 vCores to 8 vCores without adding extra database instances: `[ Horizontal scaling (Scale out) | Vertical scaling (Scale up) | Elasticity ]`
3. Managing cloud resources using automated templates ("manageability of the cloud") vs. monitoring resource health and scaling automatically ("manageability in the cloud"): `[ True — Azure distinguishes managing the cloud vs managing in the cloud | False — both mean the same thing ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Agility** (rapidly deploying and iterating IT resources on demand)
  2. **Vertical scaling (Scale up)** (adding CPU/RAM/power to a single existing resource)
  3. **True — Azure distinguishes managing the cloud vs managing in the cloud** (Microsoft Learn AZ-900 curriculum explicitly contrasts *management of the cloud* [auto-scaling, templates, resource health] vs *management in the cloud* [Portal, PowerShell, CLI, Cloud Shell]).

</details>

---

### Question 13 — Multiple Select ("Each correct answer presents part of the solution")
A company moves from an on-premises datacenter to Azure **PaaS** services (`Azure App Service` and `Azure SQL Database`). Which **two** tasks are **eliminated** from the company's internal IT workload? (Choose two.)

- A. Replacing failed physical server power supplies and RAID disks
- B. Scheduling monthly operating system security reboots and OS kernel patches
- C. Assigning least-privilege access to developers and auditors
- D. Configuring database indexes and optimizing slow application queries
- E. Protecting sensitive customer PII stored in the database

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** In **PaaS**, Microsoft handles physical datacenter hardware (**A**) and underlying OS patching/reboots (**B**).
- **Why Distractors Fail:**
  - *C, D, E:* User access/RBAC, application/query optimization, and data protection always remain the customer's responsibility in PaaS.

</details>

---

### Question 14 — Hotspot: Yes/No 3-Statement Matrix (Cloud Reliability & Scalability Traps)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. **High Availability** guarantees zero data loss even if a natural disaster destroys an entire Azure region, without needing multi-region replication. | ○ | ○ |
| 2. **Horizontal scaling (scaling out)** increases capacity by adding more VM or container instances rather than increasing CPU/RAM on a single instance. | ○ | ○ |
| 3. **Serverless computing** removes all customer responsibility for securing application code and managing API access keys. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. No | 2. Yes | 3. No**
- **Rationale:**
  1. **No:** Local/zonal High Availability does *not* survive a **region-wide** disaster unless you design multi-region geo-replication (Disaster Recovery).
  2. **Yes:** Horizontal = adding more instances (`scale out`/`in`); Vertical = bigger/smaller instance (`scale up`/`down`).
  3. **No:** Even in serverless (Azure Functions/Logic Apps), **you** still secure your code, API auth, and data.

</details>

---

### Question 15 — Single Choice (Hard Scenario — Private vs. Public vs. Hybrid Economics)
A company plans to run a volatile analytics pipeline that needs **500 CPU cores for 3 hours every Friday**, and **2 cores** the rest of the week. Why does **Public Cloud** beat an **on-premises Private Cloud** for this workload?

- A. Public Cloud guarantees 100% physical isolation on customer-owned servers inside the company's building.
- B. Public Cloud eliminates upfront CapEx for 500 peak cores that would sit idle 98% of the week, charging only for the 3-hour Friday burst via OpEx elasticity.
- C. Public Cloud requires zero internet connectivity and transfers all data ownership to Microsoft.
- D. Private Cloud cannot run analytics workloads over 100 cores.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Bursting from 2 cores to 500 cores for 3 hours/week is the textbook case for **Public Cloud OpEx + Elasticity**—buying 500 physical cores on-prem (CapEx) leaves 498 cores wasted 98% of the week.
- **Why Distractors Fail:**
  - *A:* Multi-tenant public cloud sits in Microsoft datacenters, not the customer's building.
  - *C:* Public cloud uses network/internet connectivity, and the customer *always* retains data ownership.
  - *D:* Private clouds *can* run 500 cores, just at massive CapEx waste for spiky workloads.

</details>

---

### Question 16 — Drag-and-Drop Matching (Cloud Deployment Models & Multi-Cloud / Community Nuances)
Match each organizational scenario on the left to the exact cloud deployment model on the right.

| Organizational Scenario | Target Deployment Model |
| :--- | :--- |
| 1. Four regional healthcare networks jointly fund and share a dedicated HIPAA-compliant cloud infrastructure governed by a shared board and inaccessible to the general public. | `[ Model A ]` |
| 2. A retailer runs its e-commerce storefront on Azure App Service while running its real-time recommendation engine on Google Cloud BigQuery/Vertex AI to avoid single-vendor lock-in. | `[ Model B ]` |
| 3. A defense contractor hosts classified workloads exclusively inside its own air-gapped on-premises hypervisor cluster operated solely by internal staff. | `[ Model C ]` |
| 4. A bank keeps legacy mainframe customer ledgers in its corporate datacenter while bursting seasonal mortgage risk simulations into Azure Virtual Machine Scale Sets over ExpressRoute. | `[ Model D ]` |

*Choices:* `Public Cloud` | `Private Cloud` | `Hybrid Cloud` | `Multi-Cloud` | `Community Cloud`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Community Cloud`** (NIST deployment model where infrastructure is provisioned for exclusive use by a specific community of organizations sharing regulatory, mission, or security concerns.)
  - **2 → `Multi-Cloud`** (Deliberately running workloads across two or more distinct public cloud providers such as Microsoft Azure + Google Cloud / AWS.)
  - **3 → `Private Cloud`** (Single-tenant cloud infrastructure dedicated to one organization, hosted on-premises or in a dedicated colocation facility.)
  - **4 → `Hybrid Cloud`** (Unified architecture bridging private/on-premises infrastructure with public cloud services via private/VPN connectivity.)
- **Why Distractor (`Public Cloud` alone) Fails:** Pure public cloud involves hosting entirely on a single provider's shared multi-tenant infrastructure without on-premises integration or multi-provider distribution.

</details>

---

### Question 17 — Hotspot: Yes/No 3-Statement Matrix (Azure Marketplace Pricing Models)
An enterprise deploys third-party Independent Software Vendor (ISV) virtual machine appliances from the **Azure Marketplace**. For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. Under the **Total Price** breakdown of a usage-based Marketplace VM offer, the customer pays **both** the Azure infrastructure compute cost ("Price") **and** the publisher's ISV licensing fee ("Software price") on their Azure bill. | ○ | ○ |
| 2. When a customer deploys a **Free Software Trial** Marketplace VM offer and does not delete it before the promotional trial period expires, Azure automatically deallocates the VM so no software charges occur. | ○ | ○ |
| 3. Under a **Bring-Your-Own-License (BYOL)** Marketplace offer, the customer obtains licensing rights directly from the software publisher outside Azure Marketplace and pays zero Azure Marketplace software license fees (paying only for underlying Azure infrastructure). | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. No | 3. Yes**
- **Rationale:**
  1. **Yes:** Azure Marketplace VM cost structure separates **Price** (Azure VM compute), **Software price** (ISV hourly/per-core fee), and **Total price** (combined sum billed on the subscription, though ISV charges are NOT covered by Azure Monetary Credits/Free Credits!).
  2. **No:** Classic exam/billing trap! Upon expiration of a **Free Software Trial**, Azure **automatically converts and bills the deployment at standard paid rates**—it does **not** automatically stop or delete the resource. Also note that **Monthly Fee** Marketplace subscriptions are **not prorated** for mid-month cancellations.
  3. **Yes:** BYOL offers waive Marketplace software fees because the license was purchased directly from the ISV, while standard Azure compute/storage/egress charges still apply.

</details>

---

### Question 18 — Single Choice (Cloud Predictability: Performance vs. Cost Predictability)
Under the **Microsoft Cloud Adoption Framework** tested on AZ-900, cloud **predictability** is divided into **Performance predictability** and **Cost predictability**. Which pairing accurately distinguishes the two?

- A. Performance predictability uses TCO Calculator and Budgets; Cost predictability uses Autoscaling and Load Balancing.
- B. Performance predictability focuses on autoscaling, load balancing, and high-throughput distributed architectures to deliver consistent user experience under variable load; Cost predictability focuses on real-time resource analytics, Cost Management forecasts, budgets, and Pricing Calculator estimates.
- C. Performance predictability guarantees fixed monthly invoices regardless of traffic spikes; Cost predictability guarantees zero network latency globally.
- D. Predictability applies only to 3-year Reserved Instances in IaaS and never to PaaS workloads.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Microsoft AZ-900 explicitly splits **Predictability** into:
  1. **Performance predictability** — knowing what resources and patterns (autoscaling, load balancing, high availability) sustain predictable throughput/latency.
  2. **Cost predictability** — tracking resource consumption in real time, analyzing trends, and forecasting spend with Cost Management + Pricing/TCO Calculators.
- **Why Distractors Fail:**
  - *A:* Swaps the two concepts completely.
  - *C:* Elastic autoscaling during traffic spikes increases consumption cost to preserve performance; invoices are not fixed unless capped, and zero global latency violates physics.
  - *D:* Predictability applies across IaaS, PaaS, and SaaS.

</details>

---

### Question 19 — Evaluate Underlined Text ("No change is needed")
Review the underlined text. If it makes the statement correct, select *"No change is needed"*. If the statement is incorrect, select the answer choice that makes the statement correct.

> In Microsoft's cloud benefits taxonomy, configuring automated VM scale-out rules, deploying preconfigured Bicep templates, and receiving automated health alerts represent <u>management in the cloud</u>.

- A. No change is needed.
- B. management of the cloud
- C. capital expenditure (CapEx) governance
- D. data-plane shared responsibility

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** AZ-900 explicitly contrasts two sides of **Manageability**:
  - **Management *of* the cloud** speaks to **automated platform-driven lifecycle management**: autoscaling resources based on need, deploying via preconfigured templates (ARM/Bicep), monitoring resource health automatically, and receiving real-time alerts.
  - **Management *in* the cloud** speaks to **how you interact with and administer** your cloud environment: via the web portal, CLI, PowerShell, or REST APIs.
- **Why Distractors Fail:**
  - *A:* Confuses *in the cloud* (admin interfaces: Portal/CLI/APIs) with *of the cloud* (automated scaling/templates/health alerts).
  - *C & D:* Unrelated to the manageability taxonomy.

</details>

---

### Question 20 — Single Choice (Serverless vs. Traditional PaaS Billing Boundary)
A developer hosts an HTTP webhook that receives **120 requests per month** (each lasting 200 ms) and sits completely idle the rest of the time. They compare hosting it on **Azure App Service (`Standard S1` plan)** versus **Azure Functions (`Consumption` plan)**. Which statement accurately describes the architectural and billing difference?

- A. Both options bill identically per millisecond of execution and scale to zero cost when idle.
- B. App Service `Standard S1` bills continuously per hour for the allocated App Service Plan compute instance even while idle, whereas Azure Functions `Consumption` scales to zero and bills purely per execution and GB-second of active memory consumption (beyond the monthly free grant).
- C. Azure Functions `Consumption` requires the customer to patch the guest Linux kernel, whereas App Service `Standard S1` is serverless.
- D. App Service `Standard S1` cannot run HTTP webhooks without an Azure Logic App in front of it.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Traditional **PaaS** (App Service on Dedicated Basic/Standard/Premium plans) provisions dedicated VM workers underneath the App Service Plan and charges **hourly while the plan exists**, even at 0 requests/hour. True **Serverless** (`Azure Functions` on Consumption/Flex Consumption, `Azure Logic Apps` Consumption) abstracts server allocation completely, **scales to zero**, and bills strictly on **event executions + execution duration/memory**.
- **Why Distractors Fail:**
  - *A:* App Service Standard does **not** scale to zero cost.
  - *C:* Both abstract OS patching to Microsoft; Functions is serverless.
  - *D:* App Service natively hosts HTTP web apps and APIs/webhooks.

</details>

---

### Question 21 — Drag-and-Drop Matching (5-Way Cloud Terminology Precision Trap)
Match each cloud capability to its exact technical definition.

| Cloud Capability | Definition |
| :--- | :--- |
| 1. High Availability (HA) | `[ Term A ]` |
| 2. Fault Tolerance | `[ Term B ]` |
| 3. Disaster Recovery (DR) | `[ Term C ]` |
| 4. Elasticity | `[ Term D ]` |
| 5. Agility | `[ Term E ]` |

*Choices:*
- `Automatically adding and removing resources dynamically in real time as demand spikes and drops`
- `Rapidly provisioning, testing, and reconfiguring cloud resources in minutes to accelerate innovation`
- `Ensuring a service remains operational and accessible for an agreed percentage of uptime (SLA) during normal and degraded conditions`
- `Surviving component hardware failures with zero interruption via built-in redundant active components`
- `Restoring data and critical business operations in a secondary region after a catastrophic regional outage (governed by RPO and RTO)`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 (High Availability) →** `Ensuring a service remains operational and accessible for an agreed percentage of uptime (SLA) during normal and degraded conditions`
  - **2 (Fault Tolerance) →** `Surviving component hardware failures with zero interruption via built-in redundant active components`
  - **3 (Disaster Recovery) →** `Restoring data and critical business operations in a secondary region after a catastrophic regional outage (governed by RPO and RTO)`
  - **4 (Elasticity) →** `Automatically adding and removing resources dynamically in real time as demand spikes and drops`
  - **5 (Agility) →** `Rapidly provisioning, testing, and reconfiguring cloud resources in minutes to accelerate innovation`
- **Key Exam Trap:** Candidates constantly confuse **Elasticity** (automatic scale-out/scale-in matching load) with **Agility** (speed of provisioning/deploying applications to market), and **HA** (uptime within a site/zone architecture) with **DR** (catastrophic recovery across regions).

</details>

---

### Question 22 — Single Choice (Geo-Distribution & Compliance Benefit)
A media streaming platform headquartered in Chicago acquires millions of new subscribers in Tokyo and Sydney. Which **two** primary benefits does cloud **geo-distribution** directly provide when deploying regional application stamps and edge caches in Japan East and Australia East?

- A. Lower network latency for end users and ability to satisfy local data-residency / compliance mandates
- B. Elimination of all outbound internet bandwidth charges and automatic conversion of OpEx into CapEx
- C. Transfer of application code security responsibility to Microsoft and 100% immunity from application bugs
- D. Single-datacenter hardware consolidation and elimination of DNS resolution

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Deploying workloads into Azure regions geographically close to users reduces round-trip **network latency** and enables organizations to keep regulated customer data inside national/regional borders (**data residency & compliance**).
- **Why Distractors Fail:**
  - *B:* Cross-region replication and internet egress are billed, and cloud spend remains OpEx.
  - *C:* Application code security is always a customer responsibility.
  - *D:* Geo-distribution spreads workloads *across* global datacenters and relies heavily on global DNS/Anycast routing.

</details>

---

### Question 23 — Multiple Select (Cloud Security & Governance Advantages)
Which **two** statements accurately explain how adopting cloud services improves **security and governance** compared to unmanaged on-premises server sprawl? (Choose two.)

- A. Policy-based guardrails (such as allowed regions, required tags, and mandatory encryption) can be enforced declaratively at scale across thousands of resources at creation time.
- B. In PaaS and SaaS models, the cloud provider automatically handles underlying operating system and hypervisor security patching, shrinking the unpatched vulnerability window.
- C. Moving an IaaS Virtual Machine to the public cloud automatically encrypts application-level SQL queries and eliminates the need for identity access controls.
- D. Public cloud providers assume legal liability for any customer who intentionally shares an anonymous public SAS link to confidential data.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Cloud governance enforces **standardized compliance guardrails** across subscriptions via policy (**A**), and PaaS/SaaS shift **hypervisor/OS/runtime patching** to automated provider pipelines (**B**).
- **Why Distractors Fail:**
  - *C:* In IaaS, OS patching, app encryption, and identity RBAC remain customer responsibilities.
  - *D:* Data governance, access permissions, and SAS configuration are strictly the **customer's** responsibility in every cloud model.

</details>

---

### Question 24 — Single Choice (CapEx vs. OpEx Accounting Trap with Upfront Cloud Commitments)
A CFO pre-pays upfront for a **3-year Azure Reserved Virtual Machine Instance** to capture a 55% compute discount instead of monthly pay-as-you-go billing. From an AZ-900 cloud economics standpoint, why is this cloud reservation still categorized differently from traditional **Capital Expenditure (CapEx)** server purchases?

- A. Because purchasing an Azure Reservation transfers physical title and hardware depreciation rights of a specific server blade in Virginia to the customer's balance sheet.
- B. Because the customer is pre-paying for intangible cloud service capacity over a fixed term (Operational Expenditure / prepaid service expense) without owning, housing, maintaining, or depreciating physical hardware assets.
- C. Because upfront Azure Reservations never expire and include free hardware replacement after 10 years.
- D. Because Azure Reservations are refundable in full with interest after 36 months of full usage.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **CapEx** is the upfront purchase of **tangible physical infrastructure** (buildings, servers, SANs, network switches) that sits on the balance sheet and depreciates over time. Even when pre-paid upfront for 1 or 3 years, an Azure Reservation purchases **consumption rights to a managed service** (no physical asset ownership, datacenter power/cooling, or hardware disposal), keeping the cloud model anchored in **service consumption / OpEx** rather than physical asset ownership.
- **Why Distractors Fail:**
  - *A:* Customers never own physical server blades in Azure.
  - *C & D:* Reservations expire strictly at the end of the 1-year or 3-year term ("use-it-or-lose-it" hourly capacity discount) and are not savings deposits.

</details>

---

### Question 25 — Hotspot: Shared Responsibility Matrix Across All 4 Environments
Select who holds responsibility (`Customer Only`, `Shared (Microsoft & Customer)`, or `Microsoft Only`) for each row in a **Platform as a Service (PaaS)** deployment (e.g., Azure SQL Database or Azure App Service).

| Responsibility Layer | Correct Owner in PaaS |
| :--- | :--- |
| 1. Information and Data + Client Endpoints + Account & Access Management | `[ Customer Only / Shared / Microsoft Only ]` |
| 2. Identity & Directory Infrastructure + Application + Network Controls | `[ Customer Only / Shared / Microsoft Only ]` |
| 3. Operating System + Physical Hosts + Physical Network + Physical Datacenter | `[ Customer Only / Shared / Microsoft Only ]` |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Customer Only`** *(Always retained by the customer across On-Prem, IaaS, PaaS, and SaaS!)*
  - **2 → `Shared (Microsoft & Customer)`** *(In Microsoft's official Shared Responsibility diagram, for **PaaS**, the exact three split/shared rows are **Identity & Directory Infrastructure**, **Applications**, and **Network Controls**!)*
  - **3 → `Microsoft Only`** *(In **PaaS**, Microsoft fully manages the **Operating System**, **Physical Hosts**, **Physical Network**, and **Physical Datacenter**; whereas in IaaS, the Operating System belongs to the Customer!)*

</details>


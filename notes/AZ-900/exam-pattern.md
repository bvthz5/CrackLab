# AZ-900 Exam Question Pattern Blueprint

> **Use with CrackLab:** This document captures the official Microsoft AZ-900 exam structure and can also be uploaded into CrackLab's **Resources / Exam Templates** to calibrate AI question generation.

---

## 1. Exam Specifications

| Attribute | Official AZ-900 Profile |
| :--- | :--- |
| **Exam Code & Name** | AZ-900: Microsoft Azure Fundamentals |
| **Difficulty Tier** | Fundamentals (Conceptual breadth & service selection) |
| **Exam Time / Seat Time** | **45 minutes** exam / **65 minutes** total seat time |
| **Question Count** | **40–60 questions** |
| **Passing Score** | **700 / 1000** (scaled) |
| **Open-Book MS Learn** | **No** (Closed-book) |
| **Case Studies / Labs** | **None** |
| **Target Pace** | **~45–55 seconds per question** (finish 40–60 items with ~5–8 min left for flagged review) |

---

## 2. Official Domain Weights

| Code | Domain | Weight |
| :--- | :--- | :---: |
| `AZ900-D1` | Describe cloud concepts | **25–30%** |
| `AZ900-D2` | Describe Azure architecture and services | **35–40%** |
| `AZ900-D3` | Describe Azure management and governance | **30–35%** |

---

## 3. Question Format Distribution & Style

- **Single Choice (~60–65%):** Short, crisp 1–3 sentence scenario asking *which Azure service, pricing model, cloud model, or governance tool best fits*. Always 4 options, 1 best answer.
- **Hot Area — Yes/No Statement Tables (~15–20%):** Three independent statements about Azure concepts (e.g., Availability Zones, CapEx/OpEx, Resource Locks); select **Yes** or **No** for each row. Partial credit applies per row.
- **Drag-and-Drop / Matching (~10–15%):** Match 3–4 Azure tools or cloud concepts to their definitions (e.g., Azure Policy vs RBAC vs Resource Locks; IaaS vs PaaS vs SaaS; Hot vs Cool vs Cold vs Archive).
- **Multiple Select (~5–10%):** Choose 2 or 3 valid characteristics or options (*"Each correct answer presents part of the solution"* or *"a complete solution"*).
- **Build List / Ordering (Occasional):** Order scope hierarchy (`Management Group → Subscription → Resource Group → Resource`) or basic deployment sequence.

---

## 4. High-Frequency AZ-900 Conceptual Traps & Distractors

1. **CapEx vs. OpEx:** Upfront physical hardware = CapEx; pay-as-you-go cloud consumption = OpEx (Consumption-based model).
2. **Shared Responsibility Model:** In **IaaS**, Microsoft manages physical hardware/network/datacenter, while you manage OS patching and network controls. In **PaaS**, Microsoft also manages the OS/runtime. **You always retain responsibility for data, endpoints, accounts, and access management** across all models.
3. **High Availability vs. Disaster Recovery vs. Scalability vs. Elasticity:**
   - *Scalability* = ability to handle increased load (vertical = bigger VM; horizontal = more instances).
   - *Elasticity* = *automatic* scaling up and down dynamically as demand changes.
   - *High Availability* = uptime / fault tolerance during component or zone failure.
   - *Disaster Recovery* = recovering after catastrophic regional failure (RPO/RTO).
4. **Regions vs. Availability Zones vs. Region Pairs:**
   - *Availability Zones (AZs)* protect against **datacenter** failure inside **one region** (minimum 3 physically separate datacenters in AZ-enabled regions).
   - *Region Pairs* provide **geo-redundancy** across regions at least 300 miles apart for regional outages.
5. **Resource Groups & Subscriptions:** A resource can belong to **only one** Resource Group, but resources in a Resource Group can reside in **different regions** and communicate across groups. Deleting a Resource Group deletes all resources inside it.
6. **RBAC vs. Azure Policy vs. Resource Locks:**
   - *RBAC* = **who** can perform **what actions** on resources (permissions).
   - *Azure Policy* = **what properties/configurations** resources must comply with (tags, allowed regions, allowed VM SKUs).
   - *Resource Locks* (`CanNotDelete`, `ReadOnly`) = prevent accidental deletion/modification **even by an Owner** until the lock is removed.
7. **Pricing Calculator vs. TCO Calculator vs. Cost Management:**
   - *Pricing Calculator* = estimate cost of **new Azure resources** you plan to deploy.
   - *TCO (Total Cost of Ownership) Calculator* = compare **on-premises costs vs. migrating to Azure**.
   - *Microsoft Cost Management* = monitor, analyze, and set budgets/alerts on **current/actual Azure spend**.
8. **Azure Advisor vs. Azure Monitor vs. Azure Service Health:**
   - *Azure Advisor* = personalized best-practice recommendations (Cost, Security, Reliability, Operational Excellence, Performance).
   - *Azure Monitor* = collect and analyze telemetry (metrics, logs, alerts) from **your resources**.
   - *Azure Service Health* = personalized alerts about **Microsoft Azure platform outages, planned maintenance, and health advisories** affecting your subscribed services/regions.
9. **Storage Access Tiers:** Hot (frequent access, lowest access cost) → Cool (infrequent, min 30 days) → Cold (infrequent, min 90 days) → Archive (offline/rehydration required, min 180 days, lowest storage cost).
10. **ACI vs. AKS vs. App Service vs. Azure Functions:**
    - *Functions* = serverless event-driven code.
    - *App Service* = managed PaaS web apps/APIs.
    - *ACI* = fast single/isolated containers without orchestration.
    - *AKS* = managed Kubernetes orchestration at scale.

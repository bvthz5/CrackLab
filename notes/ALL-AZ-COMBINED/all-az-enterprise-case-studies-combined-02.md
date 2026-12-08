# All-AZ Certificates Combined Enterprise Case Studies 02 (30 Questions — 5 Case Studies)

- **Scope:** 5 Full Multi-Tab Microsoft Exam Case Studies × 6 Brutal Questions Each (**30 Questions Total**)
- **Certifications Integrated:** **AZ-900 + AZ-104 + AZ-204 + AZ-305 + AZ-400 + AZ-401 + AZ-500 + AZ-700 + AI-900 / SC-900 / DP-900**
- **Real Exam Rule Reminder:** On live Pearson VUE Associate & Expert Azure exams (`AZ-104`, `AZ-204`, `AZ-305`, `AZ-400`, `AZ-401`, `AZ-500`, `AZ-700`), **once you exit a Case Study, you CANNOT return to review or change its answers**! Practice extracting the exact constraint sentence from the tabs below on every item.

---

## Case Study 1: Contoso Global FinTech Modernization (Questions 1–6)
*Certifications Integrated: `AZ-900` · `AZ-104` · `AZ-305` · `AZ-400` · `AZ-500` · `AZ-700`*

### [Tab 1: Overview & Existing Environment]
- **Company:** Contoso Pay operates a high-throughput B2B card-settlement platform currently hosted across an on-premises VMware datacenter in Chicago (`192.168.0.0/16`) connected to Azure `East US` Hub VNet `vnet-hub-eus` (`10.0.0.0/16`) via a **10-Gbps ExpressRoute Standard** circuit and an active-active **Site-to-Site IPsec VPN** backup.
- **Identity:** Hybrid **Active Directory DS** synced via **Microsoft Entra Connect (Password Hash Synchronization)** to `contosopay.com` (**Microsoft Entra ID P2**).
- **Source Control & CI/CD:** 35 microservices stored in **GitHub Enterprise Cloud**, tracked via **Azure Boards**, built with **GitHub Actions**, and packaged into private **Azure Container Registry `acrcontoso.azurecr.io` (`Premium` SKU)**.

### [Tab 2: Technical, Security & Governance Requirements]
1. **Landing Zone Governance:** All `Corp` landing-zone subscriptions (`sub-settlement-prod`, `sub-risk-prod`) sit under Management Group `mg-corp`. **No resource under `mg-corp` may ever be provisioned with a Public IP address**, and **every resource must inherit the `CostCenter` tag** from its parent Resource Group automatically (including existing untagged resources).
2. **Database Tier:** The core settlement ledger (`4.5 TB`, growing to `25 TB`) must migrate from on-premises SQL Server 2019 to a fully managed Azure SQL PaaS tier supporting **up to 100 TB**, **constant-time (~minutes) snapshot backups/restores**, and **3 named read-only replicas** for fraud-analytics readers, with **`RTO < 5 minutes`** automatic DNS listener failover to paired region `West US`.
3. **Compute & Zero-Secret CI/CD:** Microservices run on a **Private AKS Cluster** (`vnet-spoke-aks`: `10.10.0.0/22` — strict IPv4 conservation required for **25,000 pods**!). GitHub Actions must build signed container images and deploy to the **private** AKS API server **with zero stored secrets, zero PATs, and without opening the AKS API server to public IPs**.
4. **Hybrid DNS & Egress Security:** On-premises hosts (`192.168.0.0/16`) must resolve all Azure Private Endpoints (`*.privatelink.database.windows.net`, `*.privatelink.azurecr.io`) **without deploying IaaS DNS forwarder VMs**, and outbound HTTPS calls from AKS pods to third-party card-network URLs (`https://gateway.visanet.example/v3/settle/*` ONLY—blocking `/v3/admin/*`) must undergo **TLS decryption and IDPS signature inspection**.

---

### Question 1 — Case Study 1 `[AZ-900 + AZ-104 + AZ-305]` (Landing Zone Policy & Tag Remediation)
Which combination satisfies **Requirement 1** for `mg-corp` across **both new and pre-existing resources** with minimal administrative effort?

- A. Assign a built-in **Azure Policy (`Deny` effect)** restricting `Microsoft.Network/publicIPAddresses` at `mg-corp`, AND assign the built-in **`Inherit a tag from the resource group if missing` (`Modify` effect)** policy at `mg-corp` with a **Managed Identity** and execute a **Remediation Task** to backfill existing untagged resources!
- B. Apply a `ReadOnly` Resource Lock at `mg-corp` and assume Resource Group tags inherit automatically to child VMs and disks.
- C. Assign `Azure Policy (AuditIfNotExists)` on Public IPs (Audit effects block new Public IP creation at ARM preflight time).
- D. Grant `User Access Administrator` to all developers so they manually tag resources quarterly.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. Blocking creation of a specific resource type (`publicIPAddresses`) across subscriptions requires **Azure Policy (`Deny`)** at the `mg-corp` Management Group scope (*C fails* because `Audit`/`AuditIfNotExists` logs non-compliance **after** allowing creation!).
  2. Tags **never inherit automatically** (*B fails*); Azure Policy's **`Modify` effect** stamps missing tags inline during new `PUT`/`PATCH` requests and updates **pre-existing** resources via a Managed-Identity **Remediation Task**!

</details>

---

### Question 2 — Case Study 1 `[AZ-305 + DP-900]` (Azure SQL 25-TB Scaling + Failover Listener Architecture)
Which Azure SQL architecture satisfies **every single constraint** in **Requirement 2** (`25 TB → 100 TB`, constant-time backup/restore, 3 read-only analytics replicas, and automatic `<5 min` multi-region listener failover without connection-string edits)?

- A. **Azure SQL Database — `Hyperscale` service tier** configured with **3 Named/HA Read-Scale Replicas** in `East US` AND an **Auto-Failover Group** replicating to a geo-secondary `Hyperscale` database in `West US` (applications connect via `<fog-name>.database.windows.net` and `<fog-name>.secondary.database.windows.net`).
- B. Azure SQL Database — `Business Critical` tier (`Business Critical` caps well below 25–100 TB—typically 4 TB to 16 TB max depending on hardware generation—and lacks Hyperscale page-server constant-time 25-TB snapshot restore!).
- C. Azure SQL Managed Instance `General Purpose` (`General Purpose` caps at 16 TB and uses remote storage blobs with size-proportional restore durations).
- D. Azure Table Storage with `RA-GZRS`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Only **`Hyperscale`** supports **up to 100 TB+**, **size-independent snapshot backup/restore in minutes**, and **up to 30 Named Replicas** (isolating fraud-analytics read compute pools!), while **Auto-Failover Groups** provide automatic listener FQDN redirection across `East US ↔ West US`!

</details>

---

### Question 3 — Case Study 1 `[AZ-104 + AZ-305 + AZ-700]` (AKS IPv4 Conservation for 25,000 Pods in a `/22` Subnet)
Under **Requirement 3**, `vnet-spoke-aks` only has a **`/22` subnet (`1,019` usable Azure IPs after 5 reserved IPs)** yet must run **25,000 concurrent Pods** across 250 nodes while routing pod egress through the Hub firewall. Which AKS network plugin must you select?

- A. **Azure CNI Overlay** (`networkPlugin: azure`, `networkPluginMode: overlay`), assigning `/22` VNet IPs **only to the 250 nodes** while allocating the 25,000 pods from a separate private `/16` overlay CIDR!
- B. Traditional flat **Azure CNI Node Subnet** (`networkPlugin: azure` without overlay—which requires >25,000 real VNet IPs from `vnet-spoke-aks` and immediately fails deployment on a `/22` subnet!).
- C. ACI Delegated Subnet (`Microsoft.ContainerInstance/containerGroups`).
- D. Host-network mode (`hostNetwork: true`) on all 25,000 pods colliding on TCP port `8080`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** `250 nodes` fits easily inside `/22` (`1,019` usable IPs), whereas `25,000 pods` would exhaust `/22` 25× over under flat Azure CNI. **Azure CNI Overlay** solves VNet IP exhaustion cleanly while outperforming retired legacy `kubenet`!

</details>

---

### Question 4 — Case Study 1 `[AZ-400 + AZ-401 + AZ-500]` (Zero-Secret GitHub Actions Deployment to a Private AKS Cluster)
How must **GitHub Actions** deploy signed manifests to the **Private AKS Cluster** to satisfy **Requirement 3**?

- A. Deploy **VNet-integrated GitHub-hosted runners** (or ephemeral **Actions Runner Controller [ARC]** pods inside `vnet-spoke-aks` / peered build subnet), authenticate via **Microsoft Entra Workload Identity Federation (`azure/login@v2` OIDC, `id-token: write`)**—**OR** invoke **`az aks command invoke`** over the ARM control plane using OIDC RBAC (`Azure Kubernetes Service RBAC Writer` + `Cluster User` with `--disable-local-accounts`), and verify `Notation`-signed `acrcontoso.azurecr.io` digests via **Ratify + Gatekeeper**!
- B. Temporarily run `az aks update --api-server-authorized-ip-ranges 0.0.0.0/0` on a public cluster and commit the static `clusterAdmin` `.kube/config` client certificate into `.github/workflows/`.
- C. Create a 2-year GitHub PAT and store an Entra `clientSecret` inside GitHub Repository Variables.
- D. Use `pool: server` agentless tasks to run `kubectl apply` locally inside `vnet-spoke-aks`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Notice **both** valid Microsoft-sanctioned paths to deploy to a **Private AKS Cluster** with OIDC:
  1. **VNet-injected GitHub runners / ARC runners** inside a peered VNet resolving the Private AKS FQDN directly, OR
  2. **`az aks command invoke`** (runs `kubectl`/`helm` securely inside the private cluster via the ARM control-plane tunnel authenticated purely by Entra OIDC RBAC without exposing the Kubernetes API publicly!).

</details>

---

### Question 5 — Case Study 1 `[AZ-500 + AZ-700]` (VM-Less Hybrid DNS + Outbound URL-Path TLS Inspection)
Which exact pair of hub services in `vnet-hub-eus` satisfies **Requirement 4**?

- A. **Azure DNS Private Resolver** (with an **Inbound Endpoint** in a dedicated `/28` delegated subnet targeted by on-premises conditional forwarders for `privatelink.*`) + **Azure Firewall `Premium` SKU** (configured with a Key Vault intermediate CA certificate for **TLS Inspection**, **IDPS**, and **Application Rule URL Path Filtering** allowing `gateway.visanet.example/v3/settle/*` while denying `/v3/admin/*`).
- B. Azure DNS Private Resolver Outbound Endpoint alone + Azure Firewall `Standard` SKU (`Standard` SKU cannot decrypt HTTPS to inspect `/v3/settle/*` vs. `/v3/admin/*` URL paths!).
- C. Public Azure DNS Zone `privatelink.database.windows.net` + Network Security Groups.
- D. Two Linux BIND9 VMs + Application Gateway WAF v2 for outbound pod internet egress.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. On-premises → Azure Private DNS without DNS VMs = **Azure DNS Private Resolver Inbound Endpoint**.
  2. Outbound HTTPS URL **path** filtering (`/v3/settle/*` vs `/v3/admin/*`) + **IDPS** = **Azure Firewall `Premium` SKU** with **TLS Inspection**!

</details>

---

### Question 6 — Case Study 1 `[AZ-104 + AZ-700]` (Expanding ExpressRoute Reach After Acquiring a Brazil Subsidiary)
Six months later, Contoso Pay acquires a payment processor in São Paulo (`Brazil South` Azure region — South America geopolitical region) and tries to link `vnet-brazil` (`Brazil South`) to their existing Chicago **ExpressRoute `Standard` SKU** circuit (peered in North America). The VNet link creation **fails**. What single in-place change enables linking `vnet-brazil` to the Chicago ExpressRoute circuit without ordering a brand-new physical fiber circuit?

- A. Upgrade the existing Chicago ExpressRoute circuit SKU in-place from **`Standard` to `Premium`** (enabling **global cross-geopolitical VNet connectivity** across North America ↔ South America and expanding Private Peering BGP route limits from 4,000 to 10,000!).
- B. Downgrade the circuit from `Standard` to `ExpressRoute Local`.
- C. Attach an NSG to `GatewaySubnet` in `Brazil South`.
- D. Enable `FastPath` (FastPath optimizes data-plane gateway bypass; it does not unlock cross-geopolitical region linking on a `Standard` circuit).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **`Standard` ExpressRoute** restricts VNet links to the **same geopolitical region** (North America); upgrading in-place (`Standard → Premium`, reversible only if cross-geo links are removed and routes `<4,000`) unlocks **global cross-continent VNet linking**!

</details>

---

## Case Study 2: Fabrikam HealthTech AI & HIPAA Data Platform (Questions 7–12)
*Certifications Integrated: `AZ-104` · `AZ-204` · `AZ-305` · `AZ-500` · `AI-900` · `DP-900`*

### [Tab 1: Overview & Workloads]
- **Company:** Fabrikam Health builds an AI-powered clinical radiology and billing platform processing **DICOM imaging, scanned PDF insurance claims, live patient vitals telemetry (`80,000 events/sec`), and clinical Q&A over medical guidelines**.
- **Compliance:** Strict **HIPAA** & state medical-board mandates:
  1. **Zero loss of in-flight claim commands:** Submitted insurance-claim processing jobs (`average 180 KB JSON`) must be processed **strictly in FIFO order per `PatientId`**, survive worker pod crashes without losing a single claim, and dead-letter malformed claims automatically after 3 failed attempts.
  2. **SSN & Diagnosis Protection Against DBAs:** Inside the relational `Patients` SQL database, `SSN` and `PrimaryDiagnosisCode` columns **must remain encrypted even against Fabrikam's own `db_owner` SQL DBAs**, while still allowing authorized `.NET` clinical API pods to execute **confidential pattern/range queries (`LIKE`, `BETWEEN`)** on `PrimaryDiagnosisCode`!
  3. **Claims Extraction & Grounded Clinical RAG:** Scanned multi-page insurance claim PDFs must be parsed automatically into structured JSON (`MemberId`, `CPT_Codes` table, `BilledAmount`), and clinicians querying the **Azure OpenAI `gpt-4o`** assistant must receive **citation-grounded answers protected against indirect prompt-injection hidden inside uploaded external referral PDFs**.
  4. **Vitals Real-Time Windowing & Lakehouse Analytics:** `80,000/sec` vitals events must trigger an immediate ICU alert whenever a patient's **rolling 60-second average heart rate evaluated every 10 seconds** exceeds `145 BPM`, while landing zero-copy open **Delta-Parquet** tables into **Microsoft Fabric OneLake** for Power BI `DirectLake` dashboards.

---

### Question 7 — Case Study 2 `[AZ-204 + AZ-305]` (180-KB FIFO Per-Patient Claim Messaging Selection)
Why does **Azure Queue Storage** fail **Requirement 1** on **two** technical limits, and which exact configuration satisfies every constraint?

- A. **Azure Queue Storage** fails because (1) its hard maximum message size is **`64 KB`** (`48 KB` if Base64-encoded—rejecting `180-KB` JSON payloads!) and (2) it offers **no guaranteed per-`PatientId` FIFO session ordering**; instead, deploy **Azure Service Bus (`Standard` or `Premium`) Queue** with **`RequiresSession = true`** (setting `Message.SessionId = PatientId`), **`PeekLock`** receive mode, and **`MaxDeliveryCount = 3`**!
- B. Azure Queue Storage supports `500-KB` messages with strict FIFO sessions when `VisibilityTimeout = 0`.
- C. Deploy **Azure Event Grid** (Event Grid guarantees `PeekLock` FIFO sessions per `PatientId` and holds unprocessed jobs until workers poll).
- D. Use **Service Bus `ReceiveAndDelete` mode** with `RequiresSession = false` (survives pod crashes with zero lost claims).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  - `180 KB` > Queue Storage's **`64 KB` ceiling** (fits inside Service Bus Standard `256 KB` / Premium `100 MB`!).
  - **`RequiresSession = true` (`SessionId = PatientId`)** locks all messages for a given patient onto one active session receiver at a time in **strict FIFO sequence**, while allowing thousands of different patients' sessions to scale out concurrently across pods!

</details>

---

### Question 8 — Case Study 2 `[AZ-500 + AZ-305 + DP-900]` (Confidential SQL Column Queries Hidden Even from `db_owner` DBAs)
Which exact **Azure SQL Database** encryption configuration satisfies **Requirement 2** (protecting `SSN` and `PrimaryDiagnosisCode` against `db_owner` DBAs while still supporting `LIKE` / `BETWEEN` rich confidential queries on `PrimaryDiagnosisCode`)?

- A. **Always Encrypted with Secure Enclaves** (configured with hardware VBS / Intel SGX enclaves, Column Master Key stored in **Azure Key Vault / Managed HSM** where DBAs have **zero** `unwrapKey` permissions, and **Randomized encryption** enabled for confidential enclave `LIKE` / `BETWEEN` computations!).
- B. **Dynamic Data Masking (DDM)** (`db_owner` DBAs see unmasked plaintext by default, and DDM does not encrypt data!).
- C. **Transparent Data Encryption (TDE)** with Customer-Managed Keys (`db_owner` DBAs running `SELECT SSN FROM Patients` see 100% plaintext under TDE!).
- D. Classic Always Encrypted *without* Secure Enclaves using Randomized encryption (Randomized Always Encrypted *without* Secure Enclaves forbids **all** `=`, `JOIN`, `LIKE`, and `BETWEEN` server-side filtering!).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-500 surgical trap! Without **Secure Enclaves**, `Always Encrypted` only allows `=` equality on `Deterministic` columns and **forbids `LIKE` / `BETWEEN` range queries** altogether (*D fails*). **Always Encrypted with Secure Enclaves** evaluates rich comparisons inside an attested hardware enclave completely invisible to host OS admins and `db_owner` DBAs!

</details>

---

### Question 9 — Case Study 2 `[AI-900 + AZ-204 + AZ-500]` (Document Table Extraction + Indirect Prompt Injection Defense)
Which three Azure AI services/features combine to satisfy **Requirement 3**?

- A. **Azure AI Document Intelligence** (prebuilt Health Insurance / Invoice or Custom Neural model extracting structured JSON tables & key-value fields) + **Azure AI Search** (Hybrid Vector + Keyword + Semantic Ranker RAG with document ACL security trimming) + **Azure AI Content Safety (`Prompt Shields` for Indirect Document Attacks + `Groundedness Detection`)** gating inputs and outputs of **Azure OpenAI (`gpt-4o`)**!
- B. Azure AI Custom Vision alone + `temperature = 1.9` without Content Safety.
- C. Azure AI Translator + disabling HTTPS on Azure OpenAI.
- D. Retraining `gpt-4o` base weights from scratch on every uploaded referral PDF.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Maps every piece of Requirement 3 cleanly:
  - Multi-page PDF form/table extraction → **Azure AI Document Intelligence**.
  - Citation-grounded guideline retrieval → **Azure AI Search (RAG)**.
  - Hidden malicious instructions inside external referral PDFs + hallucination check → **Azure AI Content Safety (`Prompt Shields` Indirect Attack detection + `Groundedness Detection`)**!

</details>

---

### Question 10 — Case Study 2 `[DP-900 + AZ-305 + AZ-204]` (Streaming Window Function + OneLake DirectLake Architecture)
In **Requirement 4**, `"rolling 60-second average heart rate evaluated on a fixed schedule every 10 seconds"` corresponds to which exact streaming window function in **Azure Stream Analytics / Fabric Real-Time Intelligence**, and how does Power BI read OneLake with zero dataset import duplication?

- A. **`HoppingWindow(second, 60, 10)`** (window size = `60s`, hop interval = `10s`) ingesting from **Azure Event Hubs / Fabric Eventstream**, landing open **Delta-Parquet** tables into **Microsoft Fabric OneLake** consumed directly by **Power BI `DirectLake` mode**!
- B. `TumblingWindow(second, 60)` (evaluates only once every 60 seconds with zero overlap—missing 10-second updates!).
- C. `SessionWindow` + Power BI `Import` mode scheduled once per week.
- D. Azure Queue Storage + manual Excel `.csv` downloads.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **`HoppingWindow(timeunit, windowsize, hopsize)`** = `HoppingWindow(second, 60, 10)` (fixed overlapping windows advancing every 10s over the trailing 60s), paired with **Fabric OneLake Delta-Parquet + Power BI `DirectLake`**!

</details>

---

### Question 11 — Case Study 2 `[AZ-104 + AZ-500]` (HIPAA Immutable WORM Retention on Raw DICOM Medical Images)
HIPAA retention law mandates that raw DICOM medical images written into Blob container `dicom-records` **must never be modified or deleted by ANY user—including Subscription `Owners`—for 7 years (`2,555` days)**, AND if litigation arises on a patient case, a compliance officer must be able to place an **open-ended hold** preventing deletion even after 7 years until the lawsuit concludes. Which Blob Storage feature set enforces this?

- A. **Immutable Storage for Azure Blobs (WORM — Write Once, Read Many)**: configure a **Locked Time-Based Retention Policy (`2,555` days)** on the container (or version-level WORM policy) **plus** apply **Legal Holds** (with alphanumeric case tags) on litigation-flagged blobs/containers!
- B. A `CanNotDelete` Resource Lock on the Storage Account (`CanNotDelete` locks only block ARM control-plane deletion of the *Storage Account/Container*—they do **NOT** stop data-plane `DeleteBlob` or `PutBlob` overwrites inside the container!).
- C. Blob Soft Delete set to 365 days (`Soft Delete` max retention is 365 days and can be turned off by an `Owner` unless locked immutable WORM!).
- D. Moving blobs to `Cool` tier.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Look at *B*'s classic AZ-104/AZ-500 trap! **ARM `CanNotDelete` Resource Locks do NOT block data-plane `DeleteBlob` API calls!** Only **Immutable Storage (Locked Time-Based WORM Retention + Legal Hold)** enforces SEC 17a-4 / HIPAA tamper-proof data-plane immutability even against Subscription `Owner`!

</details>

---

### Question 12 — Case Study 2 `[SC-900 + AZ-500]` (Detecting Insider Data Exfiltration & Classifying Exported Clinical Reports)
Clinicians occasionally export `.xlsx` summary spreadsheets from the portal to corporate laptops. Security must:
1. Automatically embed persistent encryption + `"HIPAA PHI — DO NOT SHARE EXTERNALLY"` headers into any `.xlsx` file containing `ICD-10` / `SSN` patterns, and
2. Alert privacy officers (with **pseudonymized investigator views by default**) if a departing employee downloads an anomalous volume of patient records prior to their resignation date.

Which two **Microsoft Purview** solutions satisfy 1 and 2?

- A. **Microsoft Purview Information Protection Auto-Labeling (Sensitivity Labels with encryption)** + **Microsoft Purview Insider Risk Management** (with HR connector + default user-name pseudonymization).
- B. Azure Advisor + Azure Cost Management Budgets.
- C. Microsoft Entra Domain Services + Azure Traffic Manager.
- D. Azure Network Watcher + `AzCopy`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Combines **Purview Auto-Labeling Sensitivity Labels** (persistent file encryption) with **Purview Insider Risk Management** (HR resignation signal correlation + privacy-preserving pseudonymization).

</details>

---

## Case Study 3: Litware Global E-Commerce Agentic DevSecOps & Delivery Mesh (Questions 13–18)
*Certifications Integrated: `AZ-104` · `AZ-204` · `AZ-400` · `AZ-401` · `AZ-500` · `AZ-700`*

### [Tab 1: Engineering & Platform State]
- **Company:** Litware operates a global retail platform (`420 developers` across 35 squads) in **Azure DevOps (`Azure Boards` + `Azure Artifacts`)** and **GitHub Enterprise Cloud (`Repos` + `GitHub Actions` + `GHAS` + `GitHub Copilot Enterprise`)**.
- **Current Pain Points:**
  1. **Semantic Merge Skew & Flaky PRs:** On the primary `checkout-monorepo` (`main` branch receiving 90 PR merges/day), two green PRs frequently break `main` when merged back-to-back, and 6 intermittent Playwright UI tests fail randomly on 25% of PRs without code changes.
  2. **Autonomous Agent Guardrails:** Litware enables **GitHub Copilot Coding Agent** and **Azure DevOps MCP Server** so squads delegate tech-debt stories (`AB#xxxx`) to AI agents, but InfoSec requires **strict defense against indirect prompt injection, zero self-approval, block on `GPL-3.0`/`AGPL-3.0` open-source licenses, and pre-receive secret blocking**.
  3. **Zero-Recompile Multi-Region Progressive Rollout:** Microservices run on **Azure Container Apps (`East US`, `West Europe`, `Southeast Asia`)** fronted by **Azure Front Door Standard**, using **Azure App Configuration** feature flags. Every release must **build the container binary ONCE**, promote through `Canary 5% → 25% → 100%` revisions, and **auto-rollback within 60 seconds** if Application Insights `AppRequests` `5xx` error rate breaches `1.5%`!

---

### Question 13 — Case Study 3 `[AZ-400 + AZ-401]` (Eliminating Semantic Merge Skew & Quarantining Flaky Tests)
Which two platform configurations directly solve **Pain Point 1** without forcing all 420 developers to serialize onto 1 manual build per hour?

- A. Enable **GitHub Merge Queue** on `main` (building and testing speculative merge groups combining `main` + ahead queued PRs before landing commits onto `main`), AND enable **Flaky Test Detection & Quarantine** (excluding flagged flaky UI tests from blocking PR pass-rate gates while auto-filing high-priority reliability bugs to fix them and keeping fast deterministic L0/L1 unit + diff-coverage checks mandatory)!
- B. Disable all PR status checks on `main` and run tests once every Sunday night (`always: false`).
- C. Switch from Git to TFVC Exclusive Checkout locks so only 1 developer out of 420 can edit files at a time.
- D. Add `continue-on-error: true` to every compiler and unit-test step so broken code merges green.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **GitHub Merge Queue** solves **semantic merge skew** at scale, while **Flaky Test Quarantine** preserves developer trust in deterministic L0/L1 CI gates without silently ignoring real compiler/unit-test failures (*D*)!

</details>

---

### Question 14 — Case Study 3 `[AZ-400 + AZ-401 + AZ-500]` (Agentic DevSecOps Pre-Receive, License & Review Guardrails)
Which combination enforces **every single security mandate** in **Pain Point 2**?

- A. Enable **GHAS Secret Scanning with Push Protection** (+ Copilot generic password detection), enforce **`actions/dependency-review-action@v4`** with `deny-licenses: ['GPL-3.0', 'AGPL-3.0']` as a required PR status check, require **human `CODEOWNERS` review** in Repository Rulesets (preventing `@copilot` PR self-approval), scope the **Azure DevOps MCP Server** to short-lived per-user Entra OAuth tokens with read/draft-only tools, and configure the **Copilot Agent Firewall** outbound allowlist!
- B. Rely exclusively on `.github/copilot-instructions.md` asking the LLM nicely *"Please never commit secrets, never add GPL-3.0 packages, and never merge your own PRs"* with branch protection disabled.
- C. Disable GHAS Push Protection on `copilot/*` branches so autonomous agents don't hit push errors.
- D. Store a shared Organization Owner PAT inside `.vscode/mcp.json` committed to `checkout-monorepo`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Crucial AZ-401 engineering rule: `.github/copilot-instructions.md` guides code generation quality, **never security enforcement** (*B fails*). Hard security invariants (`Push Protection`, `Dependency Review license gates`, `Repository Ruleset human CODEOWNERS approval`, `Entra OAuth MCP scoping`, `Agent Egress Firewall`) MUST be enforced deterministically by the platform!

</details>

---

### Question 15 — Case Study 3 `[AZ-104 + AZ-204 + AZ-400]` (Build-Once Immutable Promotion + ACA Canary Traffic Splitting)
How should the CI/CD pipeline implement **Pain Point 3** (`Build Once`, progressive `5% → 25% → 100%` Canary on **Azure Container Apps**, and instant rollback)?

- A. Build and scan the container image **once** in CI, push and `Notation`-sign its immutable **`@sha256:<digest>`** into ACR, configure the Azure Container Apps in **`Multiple active revisions` mode**, deploy the new revision by exact `@sha256:<digest>` initially at **`0%` traffic weight** (running smoke tests on its dedicated revision label URL), progressively shift ingress traffic weights **`5% → 25% → 100%`** (`az containerapp ingress traffic set`), and trigger an automated gate rollback shifting **`100%` traffic back to the warm prior revision + toggling off the App Configuration Feature Flag** if `AppRequests` `5xx > 1.5%`!
- B. Configure Container Apps in `Single active revision` mode (`Single` mode immediately shifts 100% traffic and cannot split `5% / 95%`!) and recompile `Dockerfile` from source code separately in `East US`, `West Europe`, and `Southeast Asia`.
- C. Delete the old container image from ACR before deploying `5%` canary so rollback requires a 25-minute rebuild.
- D. Use `AzCopy` to overwrite live `.dll` files inside running Linux containers via SSH.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Combines **OCI `@sha256` immutable artifact promotion**, **Container Apps `Multiple` revision mode + Revision Labels** (zero-traffic pre-flight smoke test URL before shifting `5%`!), **weighted Envoy ingress canary splitting**, and **sub-second revision traffic + feature-flag rollback**!

</details>

---

### Question 16 — Case Study 3 `[AZ-500 + AZ-700]` (Securing Container Apps Public Origins Behind Azure Front Door Standard)
Notice **Pain Point 3** specifies **Azure Front Door `Standard` SKU** (NOT `Premium`) in front of the regional Container Apps endpoints. Because Front Door `Standard` does **not** include Private Link to origins, how must Litware lock down the Container Apps / regional ingress so attackers **cannot bypass Front Door WAF** (including via a rogue Front Door profile in another tenant)?

- A. Configure **IP Security Restrictions** on the regional ingress allowing **ONLY the `AzureFrontDoor.Backend` service tag** (and `AzureMonitor` health probes if needed), **PLUS** inspect/validate the **`X-Azure-FDID` HTTP request header** matching **Litware's exact Front Door Profile ID GUID**!
- B. Enable Private Link Origin directly on Azure Front Door `Standard` SKU without upgrading to `Premium`.
- C. Allow `0.0.0.0/0` inbound on Container Apps and rely on keeping `*.azurecontainerapps.io` FQDNs secret.
- D. Block `AzureFrontDoor.Backend` in IP restrictions.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic SKU-constraint exam precision! When a scenario explicitly pins **Front Door `Standard`** (no Private Link origin), the **exact** zero-bypass origin lockdown pattern is **`Service Tag = AzureFrontDoor.Backend` + `X-Azure-FDID == <Profile-GUID>` header validation**!

</details>

---

### Question 17 — Case Study 3 `[AZ-400 + AZ-204]` (Traceability Between Azure Boards & GitHub PRs Across 35 Squads)
When a developer or Copilot Coding Agent merges a Pull Request in GitHub Enterprise Cloud containing `Fixes AB#7741` in the PR body into `main`, `Work Item 7741` in **Azure Boards** links the commit **but fails to transition from `Active` to `Closed`**, while `Fixes AB#7742` on another squad's repo transitions `7742` cleanly! You verify the **Azure Boards GitHub App** is installed on both repos. What two Azure Boards / GitHub integration nuances explain why `AB#7741` didn't transition state?

- A. State transition via `Fixes AB#<ID>` fires **ONLY when the PR merges into the repository's configured Default Branch** (if the PR targeted a non-default `release/v2` branch, it links *without* closing!), **OR** Work Item `7741`'s custom inherited Azure Boards process workflow has **required fields on `Closed`** (or disabled *"State transition from GitHub"*) blocking automated transition!
- B. `AB#` syntax is case-sensitive and only works if written in lowercase `ab#7741` (`AB#` matching is actually case-insensitive!).
- C. Azure Boards can link at most 10 work items per year across an organization.
- D. GitHub Squash merges strip PR descriptions before Azure Boards reads them.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Exact Microsoft Learn troubleshooting behavior for `Azure Boards + GitHub`:
  1. `Fixes AB#ID` **only transitions state on merges to the repository's Default Branch** (`main`)—merges to non-default branches (`develop`, `release/*`) still attach the PR artifact link for traceability **without** closing the work item!
  2. Custom Boards workflow rules requiring mandatory fields on `Closed` (that aren't populated yet) or toggling off GitHub state transitions in Project Settings → GitHub connections prevent auto-closing while keeping the link!

</details>

---

### Question 18 — Case Study 3 `[AZ-400 + AZ-401]` (Monorepo CI Optimization: Path Filters & Sparse Checkout)
`checkout-monorepo` holds 12 independent services (`/services/cart/**`, `/services/search/**`, `/services/tax/**`, plus shared `/libs/common/**`). Running all 12 Docker builds on a 1-line CSS edit inside `/services/cart/ui/button.css` wastes 140 build-agent minutes per PR. How should the GitHub Actions / Azure Pipelines trigger be structured?

- A. Configure **Path Filters** (`on: pull_request: paths: ['services/cart/**', 'libs/common/**', '.github/workflows/cart.yml']` in GitHub Actions, or `pr: branches: include: [main] paths: include: [...] exclude: ['docs/**']` in Azure Pipelines) combined with `git sparse-checkout` on large repos—ensuring `/services/cart` builds trigger **only** when `services/cart/**`, its shared dependency `libs/common/**`, or its own workflow file changes (and mark path-filtered required checks appropriately via a lightweight aggregator check or GitHub Merge Queue / Path-aware Rulesets so skipped unchanged workflows never deadlock PR merges!).
- B. Exclude `libs/common/**` from all 12 service triggers so breaking changes to shared code merge completely untested.
- C. Put `[skip ci]` on every production commit to `main`.
- D. Delete 11 of the 12 services from source control.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Look at **both** veteran monorepo lessons baked into **A**:
  1. Always include **shared library paths (`libs/common/**`) AND the pipeline YAML file itself** in `paths:` triggers!
  2. In GitHub branch protection, if a required status check workflow is **skipped** by `on.pull_request.paths`, the PR hangs forever in *"Expected — Waiting for status to be reported"* unless you either use **`paths-filter` (`dorny/paths-filter`) + a single final aggregator gate job** OR **Repository Rulesets / Merge Queues** configured for path-conditional workflows!

</details>

---

## Case Study 4: Northwind Defense & Manufacturing Hybrid Arc / IoT Estate (Questions 19–24)
*Certifications Integrated: `AZ-900` · `AZ-104` · `AZ-305` · `AZ-400` · `AZ-500` · `SC-900`*

### [Tab 1: Hybrid & Sovereign Environment]
- **Company:** Northwind Aerospace manufactures precision avionics across:
  - **3 Commercial Factories** in Germany, Texas, and Japan running **350 on-premises Linux & Windows Server machines** and **12 VMware Tanzu Kubernetes clusters** that **must remain physically on-premises** next to CNC milling robots (sub-1ms local loop latency).
  - **1 US Department of Defense (DoD) Program** subject to **ITAR & FedRAMP High / DoD IL5** regulations requiring physical datacenter isolation operated exclusively by screened US persons.
- **Mandates:**
  1. **Unified Control Plane for Factory Servers/K8s:** Govern all 350 on-premises factory servers and 12 Kubernetes clusters from Azure using **Azure Policy OS baselines (`Machine Configuration`)**, **GitOps Flux v2** cluster config deployment, **Azure Monitor Agent (AMA) DCRs**, and **Microsoft Defender for Servers/Containers**—**without** opening any inbound firewall ports into the factories!
  2. **Sovereign Cloud Boundary:** Deploy the DoD IL5 workload in the right Azure environment and design cross-environment CI/CD artifact promotion safely.
  3. **On-Premises File Server Consolidation & Backup:** Consolidate 18 TB of factory CAD shares across the 3 commercial factories onto central **Azure Files** with local LAN-speed caching (`keep 30% free disk space` on each factory Windows Server 2022 host) AND application-consistent local + cloud backup of on-premises **SQL Server & Hyper-V VMs** without buying System Center licenses.

---

### Question 19 — Case Study 4 `[AZ-900 + AZ-104 + AZ-305 + AZ-500]` (Azure Arc Hybrid Governance Without Inbound Ports)
How does **Azure Arc** satisfy **Mandate 1** across the 350 factory servers and 12 on-premises Kubernetes clusters without opening inbound factory firewall ports?

- A. Install the **Azure Connected Machine Agent (`azcmagent`)** on the 350 servers and connect the 12 clusters as **Azure Arc-enabled Kubernetes** (`az connectedk8s connect`): all agents initiate **outbound-only HTTPS (`TCP 443`)** connections (optionally over **Azure Arc Private Link Scope** across ExpressRoute/VPN!), projecting every host/cluster as an ARM resource supporting **Azure Machine Configuration (Policy Guest Config)**, **AMA Data Collection Rules**, **Defender extensions**, and pull-based **Flux v2 GitOps (`Microsoft.KubernetesConfiguration/fluxConfigurations`)**!
- B. Use **Azure Migrate** (Azure Migrate replicates servers to move them permanently off-premises, rather than governing permanent edge/factory servers in place) and open inbound TCP `22`/`3389`/`6443` from `0.0.0.0/0` into every factory.
- C. Deploy Azure Bastion directly onto the factory CNC milling controllers.
- D. Join all 350 Linux factory servers directly to Microsoft Entra Domain Services over the public internet on UDP `389`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Highlights **pull-based Flux v2 GitOps on Arc-enabled Kubernetes** + **`azcmagent` outbound-only `443` (or Arc Private Link Scope)**: your CI/CD pipeline never needs inbound network access into the factory Kubernetes API server because the in-cluster Flux v2 agent **pulls** signed manifests outbound from Git/OCI ACR!

</details>

---

### Question 20 — Case Study 4 `[AZ-900 + AZ-104 + AZ-400 + AZ-500]` (Azure US Government Sovereign Isolation & Cross-Cloud Deployment Trap)
To satisfy **Mandate 2** (ITAR / FedRAMP High / DoD IL5 operated by screened US persons), where must the DoD workload deploy, and what authentication boundary trap affects CI/CD pipelines deploying from commercial GitHub / Azure DevOps into it?

- A. Deploy into **Azure Government (`US Gov Virginia` / `US Gov Arizona` / DoD regions)**, which uses a **completely isolated Microsoft Entra authority (`login.microsoftonline.us`), separate ARM endpoint (`management.usgovcloudapi.net`), and separate Portal (`portal.azure.us`)**—meaning commercial Entra tenant Managed Identities cannot cross-authenticate directly; pipelines must target the **`AzureUSGovernment` cloud environment** (`az cloud set --name AzureUSGovernment`) authenticating against a dedicated Entra identity inside the **Azure Government Entra tenant** (using hardened ITAR-compliant runners)!
- B. Deploy into commercial `East US` Availability Zone 3 with a `Department=DoD` tag (commercial Azure regions do not meet ITAR screened-US-persons DoD IL5 physical sovereign isolation).
- C. Deploy into `Azure China operated by 21Vianet`.
- D. Use the same commercial `management.azure.com` ARM Service Connection without switching cloud endpoints.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Bridges AZ-900 Sovereign Cloud concepts with real AZ-104/AZ-400/AZ-500 operations: **Azure Government** has an air-gapped control plane (`management.usgovcloudapi.net` + `login.microsoftonline.us`), so CLI/Bicep/Terraform/OIDC configurations must explicitly set the **`AzureUSGovernment` (`usgov`) cloud environment**!

</details>

---

### Question 21 — Case Study 4 `[AZ-104 + AZ-305]` (Azure File Sync Multi-Site Topology & Cloud Tiering Free-Space Math)
Under **Mandate 3**, you sync the 3 factory Windows Server 2022 file servers (`D:\CAD`) to one central **Azure Files** share using **Azure File Sync**, setting **Cloud Tiering**:
- **Volume Free Space Policy = `30%`**, and
- **Date Policy = `14 days`** (tier files not accessed in 14 days).

Note that the Texas factory server also hosts a **second Server Endpoint** (`D:\Manuals` synced to another share) on that **same `D:` volume**, where Endpoint 2 has **Volume Free Space Policy = `45%`**. How much free space does Azure File Sync enforce across `D:\` on the Texas server, and how do files tiered to Azure Files appear to factory CAD workstations?

- A. When multiple Server Endpoints share the **same local volume (`D:`)**, **the MOST conservative (HIGHEST) Volume Free Space percentage wins (`45%` free space maintained across `D:`)**! Tiered cold files remain visible in place as **NTFS reparse-point stub pointers** (`Offline` attribute) that seamlessly recall/stream bytes on-demand over SMB/HTTPS the instant a CAD engineer opens them!
- B. The lowest percentage (`30%`) wins, and tiered files disappear from `D:\CAD` Windows Explorer listings until an admin runs `AzCopy`.
- C. A single Sync Group can contain 3 Cloud Endpoints and 1 Server Endpoint (`Actual rule: EXACTLY ONE Cloud Endpoint [Azure file share] and up to 100 Server Endpoints per Sync Group!`).
- D. Cloud Tiering works on the Windows OS boot volume (`C:\Windows\System32` system files tier to the cloud).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic brutal AZ-104 Domain 2 multi-endpoint Cloud Tiering trap!
  1. **Same local volume, multiple Server Endpoints:** **Largest `Volume Free Space %` (`max(30%, 45%) = 45%`) governs the entire volume**!
  2. **Sync Group cardinality (*C*):** **1 Cloud Endpoint** + **many Server Endpoints** (never multiple Cloud Endpoints in one Sync Group!).
  3. **System volume restriction (*D*):** Cloud Tiering is **not supported on the Windows OS system boot volume (`C:`)**!

</details>

---

### Question 22 — Case Study 4 `[AZ-104 + AZ-305]` (Application-Aware On-Premises SQL & Hyper-V Backup Selection)
Which **Azure Backup** component satisfies the second half of **Mandate 3** (*application-consistent local disk + cloud backup of on-premises SQL Server databases and Hyper-V VMs without purchasing System Center licenses*)?

- A. **Microsoft Azure Backup Server (`MABS`)** deployed on-premises with local staging disk volumes (D2D) replicated to a Recovery Services Vault (D2D2C).
- B. **MARS Agent (`Microsoft Azure Recovery Services`)** alone (`MARS` backs up Windows files, folders, and System State ONLY—it **cannot** perform application-aware SQL Server or Hyper-V VM backups!).
- C. Azure Disk Snapshot (`az snapshot create` works only on Azure Managed Disks, not on-premises physical servers).
- D. System Center Data Protection Manager (`DPM`) (requires paid System Center licensing, violating the *"without buying System Center licenses"* constraint!).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Textbook AZ-104 & AZ-305 decision boundary between **MARS** (files/folders/System State only), **MABS** (app-aware SQL/Hyper-V/VMware/SharePoint/Exchange + Linux, **no System Center license needed**, no tape support), and **System Center DPM** (adds physical tape library backup, requires System Center licensing)!

</details>

---

### Question 23 — Case Study 4 `[AZ-500 + SC-900]` (Detecting Lateral Movement on Factory Active Directory Domain Controllers)
Each of the 3 commercial factories runs local read/write **Active Directory Domain Controllers** (`DC-DE01`, `DC-TX01`, `DC-JP01`). SOC analysts must detect real-time **Kerberos Golden Ticket, Pass-the-Hash, NTLM relay, and LDAP reconnaissance attacks** targeting those on-premises Domain Controllers and correlate incidents automatically into **Microsoft Defender XDR** and **Microsoft Sentinel**. Which lightweight sensor must be installed directly on those Domain Controllers?

- A. **Microsoft Defender for Identity** sensor (formerly Azure ATP—inspecting Domain Controller network packets & Windows Security ETW events without requiring an agent on every unmanaged CNC IoT device!).
- B. Microsoft Defender for Office 365 Safe Attachments.
- C. Azure Storage Malware Scanning.
- D. Application Insights JavaScriptRUM SDK.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Microsoft Defender for Identity** installs directly on **AD DS Domain Controllers (and AD FS / AD CS servers)** to detect on-premises identity lateral movement (`Pass-the-Hash`, `Pass-the-Ticket`, `Golden Ticket`, `DCSync`) and feeds directly into **Defender XDR + Sentinel Fusion**!

</details>

---

### Question 24 — Case Study 4 `[AZ-104 + AZ-400 + AZ-500]` (Centralizing Multi-Cloud & Factory Linux Audit Logs via AMA Data Collection Rules)
To minimize ingestion noise from the 350 Arc-enabled Linux factory servers, Northwind wants **Azure Monitor Agent (AMA)** to collect `authpriv` (`LOG_AUTHPRIV`) at `INFO` and above, drop noisy `cron` debug lines **at ingestion transformation time before billing**, and write filtered records to `Syslog` in Log Analytics. Where is both the **facility/severity filter** AND the **ingestion-time KQL `transformKql` filter** configured?

- A. Inside an **Azure Monitor Data Collection Rule (`DCR`)** associated with the Arc-enabled servers (defining the `Syslog` data source facilities/log levels AND an ingestion-time **`transformKql`: `source | where ProcessName != "CRON"`** inside `dataFlows`, cutting billed Log Analytics ingestion!).
- B. Inside legacy `~/.omsagent/omsadmin.conf` (`MMA/OMS` is retired and lacked DCR `transformKql`!).
- C. Inside an Alert Processing Rule (Alert Processing Rules only suppress notification actions after logs are already ingested and billed!).
- D. Inside Azure DNS Forwarding Rulesets.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Data Collection Rules (`DCR`)** with **ingestion-time KQL transformations (`transformKql`)** scrub PII and drop noisy rows **before** records hit Log Analytics storage—reducing monthly `/GB` ingestion charges directly!

</details>

---

## Case Study 5: Woodgrove Bank Zero-Trust Disaster Recovery & M&A Merger (Questions 25–30)
*Certifications Integrated: `AZ-900` · `AZ-104` · `AZ-305` · `AZ-400` · `AZ-500` · `AZ-700`*

### [Tab 1: M&A Merger Topology]
- **Company:** Woodgrove Bank (`woodgrove.com`, Entra Tenant A) acquires Tailwind Credit (`tailwind.com`, Entra Tenant B).
- **Networking Overlap Crisis:** Both banks independently deployed core production VNets using the **exact same overlapping IPv4 CIDR `10.20.0.0/16`**:
  - Woodgrove Core Banking VNet (`vnet-wg-core`, `10.20.0.0/16` in `East US`)
  - Tailwind Loan Origination VNet (`vnet-tw-loans`, `10.20.0.0/16` in `East US`) — Re-IPing `vnet-tw-loans` will take 9 months due to hardcoded legacy mainframe integrations, yet Woodgrove's Web Portal inside `vnet-wg-core` **must call Tailwind's TCP Loan Scoring API inside `vnet-tw-loans` privately over the Azure backbone within 2 weeks**!
- **Governance, Identity & DR Mandates:**
  1. **Cross-Tenant Partner Access Without Subscription Transfer Yet:** For the first 6 months (before Tenant B subscriptions migrate), 25 Woodgrove SREs in **Tenant A** must administer resources inside Tailwind's **Tenant B** subscriptions using Azure RBAC & Azure Policy from Woodgrove's single Portal view—**without** creating 25 duplicate member accounts in Tenant B!
  2. **Ransomware-Proof Backup Across Subscriptions:** Production Recovery Services Vaults must enforce **Multi-User Authorization (`Resource Guard`)** so no single compromised Tenant B `Owner` can disable soft delete or shorten backup retention.
  3. **Zero-Downtime CI/CD Database & App Cutover:** Woodgrove's multi-stage **Azure Pipelines** workflow deploys Bicep + `.NET` apps across 4 stages (`Build → Staging → Canary → Prod`) requiring an automated **ServiceNow Change Request approval gate** checking that the ServiceNow CR window is currently `Implement / Approved` **every 10 minutes** without burning build-agent minutes!

---

### Question 25 — Case Study 5 `[AZ-305 + AZ-700]` (Connecting Two Overlapping `10.20.0.0/16` VNets Privately Within 2 Weeks)
Why do **VNet Peering** and standard **Virtual WAN** both immediately **fail** to connect `vnet-wg-core` (`10.20.0.0/16`) and `vnet-tw-loans` (`10.20.0.0/16`), and which native Azure solution connects Woodgrove's Web Portal privately to Tailwind's Loan Scoring API **despite identical overlapping `10.20.0.0/16` CIDRs and across two different Entra tenants**?

- A. Both VNet Peering and Virtual WAN strictly forbid overlapping CIDR address spaces; instead, place Tailwind's Loan Scoring API behind a **Standard Internal Load Balancer** in `vnet-tw-loans`, attach an **Azure Private Link Service (PLS)** (using dedicated PLS NAT IPs), and deploy an **Azure Private Endpoint** inside `vnet-wg-core` pointing to Tailwind's Private Link Service Resource ID / Alias (**Private Link natively supports BOTH overlapping `10.20.0.0/16` CIDRs AND cross-Entra-tenant private connections over the Azure backbone**)!
- B. Force VNet Peering with `--allow-overlapping-cidr true` in Azure CLI.
- C. Expose Tailwind's Loan Scoring API on an unauthenticated Public IP over HTTP port `80`.
- D. Place both VNets into the same Availability Set.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic Expert-level (`AZ-305` + `AZ-700`) M&A merger saver! **Private Link Service + Private Endpoint** works across **overlapping IPv4 CIDRs** (via PLS NAT IP translation) AND **across completely different Microsoft Entra tenants** (via Private Link Alias + manual approval workflow) while staying 100% on the private Microsoft backbone! *(Note: for bidirectional arbitrary subnet-to-subnet routing across overlapping CIDRs, **Azure VPN Gateway with Ingress/Egress NAT Rules** is the L3 network-NAT alternative; for unidirectional client → API consumption, **Private Link Service** is cleaner, faster, and higher-throughput!)*

</details>

---

### Question 26 — Case Study 5 `[AZ-104 + AZ-305 + AZ-500]` (Cross-Tenant Resource Management Without Transferring Subscriptions: Azure Lighthouse)
Which Azure service satisfies **Mandate 1** (allowing Woodgrove's 25 SREs in **Tenant A** to view, govern with Azure Policy, query in Log Analytics, and manage resources inside Tailwind's **Tenant B** subscriptions from a single portal view using their native Tenant A group memberships)?

- A. **Azure Lighthouse** (delegating Tenant B subscriptions/Resource Groups via an ARM template mapping Tenant A's `Woodgrove-SRE-Group` Object ID to least-privilege RBAC roles like `Contributor` + `Managed Services Registration Assignment Delete Role` via **Logical Projection**!).
- B. Azure Arc (Arc projects *non-Azure* servers/clusters into ARM, not cross-tenant Azure subscriptions!).
- C. Transferring Tenant B's subscriptions into Tenant A temporarily every morning and back every night (which permanently wipes all RBAC assignments!).
- D. Sharing one `tailwind-admin@tailwind.com` password in a spreadsheet across 25 SREs.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Whenever an AZ-104 / AZ-305 / AZ-500 scenario involves **MSP multi-customer administration OR M&A cross-Entra-tenant Azure resource management from a single control plane without moving subscriptions**, the answer is **Azure Lighthouse**!

</details>

---

### Question 27 — Case Study 5 `[AZ-104 + AZ-500]` (Cross-Tenant Multi-User Authorization [Resource Guard] Placement)
To satisfy **Mandate 2** against a compromised `Owner` inside Tailwind's Tenant B subscription, where **must** the **Resource Guard** resource for Tailwind's Recovery Services Vaults be deployed?

- A. Deploy the **Resource Guard** inside **Woodgrove's separate security subscription in Tenant A** (accessible cross-tenant via **Azure Lighthouse**!)—or an isolated security-team subscription in Tenant B—where Tailwind's workload Subscription `Owners` hold **zero** write/MUA permissions on the Resource Guard!
- B. Deploy the Resource Guard inside the **exact same Resource Group and Subscription** in Tenant B where the workload `Owner` already holds `Owner` (`An Owner on the subscription holding the Resource Guard can grant themselves Backup MUA Admin and approve their own destructive actions!`).
- C. Replace Resource Guard with an Azure Tag `Ransomware=Blocked`.
- D. Disable Vault Soft Delete and rely on `Standard_LRS`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Resource Guard** actually supports **cross-tenant protection via Azure Lighthouse** (or separate-subscription isolation)—guaranteeing true two-person / cross-team cryptographic separation of duties even if a workload subscription `Owner` is compromised!

</details>

---

### Question 28 — Case Study 5 `[AZ-400 + AZ-401]` (Zero-Agent-Cost Automated ServiceNow Change Management Gate in YAML Pipelines)
Which **Azure Pipelines** configuration implements **Mandate 3** (automatically polling ServiceNow every 10 minutes before `Prod` starts until the Change Request reaches `Implement / Approved`, consuming **0 agent minutes**)?

- A. Add the **ServiceNow Change Management** check (or **`Invoke REST API` / `Invoke Azure Function`** check configured with a **10-minute re-evaluation interval** and timeout) directly under **Environments → `prod` → Approvals and checks** (which executes **agentlessly on the Azure DevOps server** prior to allocating any deployment agent!).
- B. Run a PowerShell `while ($true) { Invoke-RestMethod ...; Start-Sleep 600 }` loop inside a `ubuntu-latest` build job (burning hours of paid parallel agent concurrency!).
- C. Hardcode ServiceNow admin passwords inside `.gitignore`.
- D. Export Classic Release Gates XML into `package.json`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Environment Approvals and checks** (`ServiceNow Change Management`, `Invoke REST API`, `Invoke Azure Function`, `Query Azure Monitor alerts`, `Business Hours`, `Exclusive Lock`, `Required Template`) ALL evaluate **server-side (agentlessly)** **before** the `deployment:` job acquires an agent from the pool!

</details>

---

### Question 29 — Case Study 5 `[AZ-400 + AZ-104]` (Preventing Concurrent Pipeline Runs From Clobbering `Prod` Infrastructure State)
During a busy release afternoon, Release Run `#501` and Release Run `#502` both finish `Canary` within 3 minutes of each other and both try to enter the `Prod` Environment deployment stage simultaneously. You want **at most ONE run deploying to `Prod` at a time**—and if `#502` and `#503` both queue up waiting while `#501` finishes deploying, you want **`#502` superseded/canceled automatically so only the latest `#503` deploys next**! Which two Azure Pipelines settings enforce this?

- A. Enable the **`Exclusive Lock`** check on the `prod` **Environment**, AND set **`lockBehavior: sequential`** (to run every queued deploy in order) **OR `lockBehavior: runLatest` (default when Exclusive Lock is present—which automatically cancels superseded intermediate queued runs like `#502` and deploys only the latest `#503` once `#501` releases the lock!)**.
- B. Set `maxParallel: 99` on the deployment job.
- C. Delete the `prod` Environment and use 3 parallel cron triggers.
- D. Set `condition: canceled()` on the `Prod` stage.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-400 YAML concurrency precision!
  - **`Exclusive Lock` check** on an Environment guarantees **only 1 run accesses the Environment at a time**.
  - **`lockBehavior: runLatest`** cancels intermediate superseded runs (`#502`) and runs only the newest (`#503`)—ideal for stateless full-snapshot app/Bicep deployments! (Whereas if deployments carry incremental sequential DB deltas that cannot be skipped, set **`lockBehavior: sequential`** explicitly in YAML!)

</details>

---

### Question 30 — Case Study 5 `[AZ-900 + AZ-104 + AZ-305 + AZ-500]` (Final Post-Merger Tenant Consolidation Checklist)
Six months later, Woodgrove is ready to permanently transfer Tailwind's `sub-tw-loans` Azure Subscription from **Entra Tenant B** into **Woodgrove's Entra Tenant A**. Place the **4 mandatory migration survival actions** in exact chronological order (`Before Transfer → During → Immediately After Transfer`) so production services do not suffer extended identity/encryption outages:

**Candidate Actions:**
1. **Pre-Transfer Export & Key Vault Prep:** Export all existing Azure RBAC role assignments, custom role JSONs, and Policy assignments in `sub-tw-loans`; temporarily remove CMK dependencies or prepare scripts to re-bind Key Vault `tenantId` & Managed Identities (since CMK-encrypted storage/SQL loses Key Vault token resolution until Key Vault `tenantId` + Managed Identities are re-established!).
2. **Execute Directory Transfer (`Change directory`):** Ensure the executing account is a billing/Service Admin in Tenant B and a valid user in Tenant A, then transfer `sub-tw-loans` to Tenant A.
3. **Re-Bind Identities & Key Vault `tenantId`:** Immediately recreate/toggle **System-Assigned and User-Assigned Managed Identities** on compute/storage/SQL resources so they register inside Tenant A, and update every **Azure Key Vault's `properties.tenantId`** GUID to Tenant A's tenant ID + re-apply Key Vault RBAC roles!
4. **Re-Apply Governance Baseline:** Move `sub-tw-loans` under Woodgrove's target CAF Management Group (`mg-corp`) so Management Group Azure Policies and Tenant A PIM/RBAC group assignments take effect, and verify health probes & Application Insights telemetry.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Correct:** Brings our 30-question Cross-Certification Case Study bank full circle—uniting Entra Identity, Key Vault CMK cryptography, Managed Identities, ARM RBAC, and CAF Landing Zone governance into one battle-tested enterprise runbook!

</details>

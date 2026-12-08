# AZ-305 Brutal MCQs: Designing Microsoft Azure Infrastructure Solutions (20 Questions)

- **Exam:** AZ-305 — Microsoft Certified: Azure Solutions Architect Expert (Pairs with AZ-104)
- **Domains Covered:** Identity, Governance & Monitoring (`25–30%`), Data Storage (`20–25%`), Business Continuity (`15–20%`), Infrastructure Solutions (`30–35%`)
- **Formats Included:** Single Choice, Multiple Select, Hotspot Architecture Matrices, Build List, Drag-and-Drop

---

### Question 1 — Single Choice (Azure SQL Architecture Selection: SQL DB vs. Elastic Pool vs. Managed Instance vs. SQL on VM)
A healthcare SaaS vendor is migrating two distinct SQL Server workloads to Azure:
- **Workload 1:** A legacy COTS hospital billing database that relies heavily on **SQL Server Agent jobs, cross-database transactions across 4 databases, `xp_cmdshell` / CLR assemblies, and native `.bak` restores from URL**, where leadership demands **fully managed PaaS patching and automated HA** without managing Windows Server OS updates.
- **Workload 2:** **450 single-tenant customer databases** where each clinic's database averages only 3 DTUs/vCores over 24 hours, yet random clinics spike unpredictably to **80 DTUs** for 15 minutes during morning check-in (**uncorrelated spiky multi-tenant SaaS load**).

Which exact Azure SQL deployment targets should you design for Workload 1 and Workload 2?

- A. **Workload 1:** **Azure SQL Managed Instance** (near-100% SQL Server engine surface compatibility including SQL Agent, cross-database queries, CLR, native `.bak` restore, and VNet injection); **Workload 2:** **Azure SQL Database Elastic Pool** (sharing a single pooled eDTU/vCore budget across hundreds of uncorrelated spiky single-tenant databases for massive cost savings!).
- B. **Workload 1:** Single Azure SQL Database Serverless; **Workload 2:** 450 separate SQL Server on Azure IaaS `E16ds_v5` VMs.
- C. **Workload 1:** Azure Table Storage; **Workload 2:** Azure Synapse Dedicated SQL Pool.
- D. **Workload 1:** Azure Cosmos DB for PostgreSQL; **Workload 2:** Azure SQL Database Hyperscale (450 separate 100-TB Hyperscale instances).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic #1 AZ-305 data-platform decision tree:
  - Need **OS/SSRS/SSAS/third-party Windows agents/SQL 2012 pinned legacy version** → **SQL Server on Azure VMs (IaaS)**.
  - Need **PaaS + instance-scoped features** (**SQL Agent, cross-DB transactions, Linked Servers, Service Broker, DB Mail, native `.bak` restore**) → **Azure SQL Managed Instance**.
  - Need **many databases with unpredictable, non-overlapping usage spikes** → **Azure SQL Database Elastic Pool**.

</details>

---

### Question 2 — Drag-and-Drop Matching (Azure SQL Service Tiers: General Purpose vs. Business Critical vs. Hyperscale vs. Serverless)
Match each workload requirement to the optimal **Azure SQL Database** vCore service tier.

| Workload Requirement | Azure SQL Service Tier |
| :--- | :--- |
| 1. Mission-critical trading OLTP database (`3 TB`) requiring **sub-2ms local NVMe SSD I/O latency**, zone-redundant **Always On synchronous replicas**, and a built-in **free Read-Scale replica** for offloading real-time reporting queries. | `[ Tier A ]` |
| 2. Rapidly growing telemetry relational database expected to reach **65 TB** requiring **constant-time (~minutes) database backups & restores regardless of DB size**, rapid scale-out up to **4 named read replicas**, and decoupled page-server storage architecture. | `[ Tier B ]` |
| 3. Line-of-business HR application (`120 GB`) used strictly Monday–Friday 09:00–17:00 that must **auto-pause compute billing completely ($0 compute, storage-only)** after 1 hour of inactivity and auto-resume on the next SQL connection. | `[ Tier C ]` |
| 4. Steady 24×7 internal inventory database (`250 GB`) needing predictable 99.99% SLA with remote Azure Premium Storage separation at the lowest baseline 24×7 vCore cost. | `[ Tier D ]` |

*Choices:* `Business Critical` | `Hyperscale` | `General Purpose — Serverless` | `General Purpose — Provisioned`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Business Critical`** *(Local SSDs on every Always On replica, highest IOPS/lowest latency, includes 1 built-in read-only secondary replica at no extra license fee; max size 4 TB–16 TB.)*
  - **2 → `Hyperscale`** *(Supports up to **100 TB+**, snapshot-based nearly instantaneous backup/restore independent of size, decoupled log service + page servers, up to 4 HA + 30 named read replicas!)*
  - **3 → `General Purpose — Serverless`** *(Per-second vCore billing between `min` and `max` vCores + optional **auto-pause delay** [1 hour to 7 days] dropping compute cost to zero!)*
  - **4 → `General Purpose — Provisioned`**

</details>

---

### Question 3 — Single Choice (Multi-Region Business Continuity: Active-Geo Replication vs. Failover Groups for Azure SQL)
An architect designs multi-region Disaster Recovery (`East US` → `West US`) for a microservice suite backed by **6 related Azure SQL Databases** that must always fail over together as a single unit **without updating or redeploying connection strings** in 40 consuming applications. Why should you recommend an **Auto-Failover Group** instead of standalone **Active Geo-Replication**?

- A. **Auto-Failover Groups** group multiple databases onto shared **`<fog-name>.database.windows.net` (read-write) and `<fog-name>.secondary.database.windows.net` (read-only) DNS listener endpoints** that automatically repoint during automatic or manual failover with **zero application connection-string changes**, whereas standalone Active Geo-Replication fails over individual databases without listener DNS redirection!
- B. Auto-Failover Groups guarantee synchronous zero-data-loss (`RPO = 0 seconds`) replication across 3,000 miles on standard failover policies even during unscheduled regional power loss.
- C. Standalone Active Geo-Replication supports only 1 secondary replica, whereas Auto-Failover Groups support 12 simultaneous regions per group.
- D. Auto-Failover Groups work across two completely different Microsoft Entra tenants without VNet/firewall rules.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Crucial AZ-305 Business Continuity trade-off!
  - **Auto-Failover Groups:** Provide automatic policy-driven failover (`GracePeriodWithDataLossHours`), **multi-database atomic failover**, and **immutable read-write & read-only listener FQDNs**!
  - Look at why *B* & *C* are traps: Cross-region geo-replication is **asynchronous** (`RPO ~ 5 seconds` under normal load—only **planned/friendly manual failover** synchronizes `RPO = 0` before switching; forced unplanned failover during `GracePeriod` can lose up to 5s of unshipped log!), and **Active Geo-Replication supports up to 4 readable secondaries** (including chaining), whereas an Auto-Failover Group pairs primary ↔ 1 secondary server.

</details>

---

### Question 4 — Hotspot: RPO & RTO Multi-Region Architecture Tiering Matrix
Match each enterprise tier's strict **RPO (Recovery Point Objective — max data loss)** and **RTO (Recovery Time Objective — max downtime)** target to the minimum-cost viable Azure architecture:

```text
1. Tier-0 Payments Core (`RPO ≈ 0s within region / <5s global`, `RTO < 60 seconds`):
   [ Active-Active Multi-Region Azure Front Door + Zone-Redundant Container Apps/AKS + Cosmos DB Multi-Region Writes (or SQL Failover Group) / Backup & Restore from GRS Vault / Pilot Light cold VMs ]

2. Tier-2 Internal Claims Portal (`RPO = 15 minutes`, `RTO = 2 hours`, IaaS VMs + SQL on VM, minimize idle secondary-region compute spend):
   [ Azure Site Recovery (ASR) Warm-Standby / Pilot-Light (replicating disks continuously to paired-region Storage at zero VM compute cost until failover boots VMs!) / Full 24x7 Active-Active doubled VM fleet / Nightly Azure Backup only ]

3. Tier-3 Archival Reporting System (`RPO = 24 hours`, `RTO = 12 hours`, lowest possible monthly DR cost):
   [ Daily Azure Backup with Geo-Redundant Vault + Cross-Region Restore (CRR) + IaC Bicep redeploy on demand / Active-Active AKS across 3 continents / Synchronous Ultra Disk Metro Cluster ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`Active-Active Multi-Region Azure Front Door + Zone-Redundant Compute + Cosmos DB Multi-Region Writes`** *(Sub-minute RTO requires pre-provisioned hot compute in Region B behind global health-probed Anycast/DNS routing.)*
  2. **`Azure Site Recovery (ASR)`** *(Sweet spot for `RPO ~ 5–15 min` and `RTO ~ 1–2 hours`: pays only ASR per-instance license + target replication storage/egress, with **$0.00 secondary VM compute** until failover!)*
  3. **`Daily Azure Backup with Geo-Redundant Vault + Cross-Region Restore (CRR) + IaC Bicep redeploy`** *(Lowest monthly cost when 24h RPO and multi-hour RTO are acceptable.)*

</details>

---

### Question 5 — Single Choice (Cloud Adoption Framework [CAF] Enterprise-Scale Landing Zone Architecture)
Under Microsoft's **Cloud Adoption Framework (CAF) Enterprise-Scale Landing Zone** reference architecture, a global bank is structuring its Management Groups and Subscriptions. Why does Microsoft strongly recommend **Subscription Democratization** (placing `Platform` services like Connectivity Hub, Identity, and Management in dedicated Platform Subscriptions while separating business workloads into `Application Landing Zone` Subscriptions under `Corp` vs. `Online` Management Groups) rather than putting the entire bank inside one mega-subscription?

- A. Azure Subscriptions serve as the primary **unit of scale/quota limits** (e.g., VMs, NICs, ARM API request throttling limits per subscription), **billing/cost boundary**, and **blast-radius / RBAC + Policy autonomy boundary**—allowing platform teams to govern guardrails centrally via Management Group policies (`Deny` public IPs under `Corp` MG while permitting WAF-fronted public endpoints under `Online` MG) while product teams self-serve inside their landing zone subscription!
- B. A single Azure Subscription cannot hold more than 5 Resource Groups or 2 Virtual Networks.
- C. Resources in different subscriptions can never communicate over VNet Peering or Private Link.
- D. Management Groups cannot inherit Azure Policy down to multiple subscriptions.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Directly tests the canonical **CAF Enterprise-Scale Landing Zone** hierarchy tested on AZ-305:
  - **`Platform` MG:** `Identity` sub (AD DS DCs / Entra Connect), `Management` sub (central Log Analytics / Sentinel / Automation), `Connectivity` sub (Virtual WAN / Hub VNet / ExpressRoute / Firewall / Private DNS Zones).
  - **`Landing Zones` MG:** **`Corp`** (internal/hybrid-connected apps; Policy denies public IPs!) vs. **`Online`** (internet-facing apps behind Front Door/WAF), **`Sandboxes`** MG, and **`Decommissioned`** MG.

</details>

---

### Question 6 — Single Choice (Microservices Compute Architecture: Stateless vs. Stateful Service Fabric vs. AKS vs. ACA)
An engineering VP evaluates container and microservice platforms on Azure for two distinct workloads (referencing modern Azure architecture as well as classic Service Fabric concepts):
- **Workload A:** Ultra-low-latency multiplayer financial order-matching engine written in `.NET` using the **Reliable Actors / Reliable Collections** programming model where **mutable authoritative state must stay co-located in memory/local NVMe disk directly inside partitioned compute replicas** without external cache/queue hops.
- **Workload B:** Event-driven polyglot containerized microservices (Go, Node.js, Python) needing KEDA scale-to-zero on Kafka/Service Bus topics with **zero Kubernetes control-plane or node-pool cluster administration**.

Which compute platforms map cleanly to Workload A and Workload B?

- A. **Workload A:** **Azure Service Fabric** (stateful microservices & Reliable Actors co-locating partitioned state + compute); **Workload B:** **Azure Container Apps (ACA)**.
- B. **Workload A:** Azure Static Web Apps; **Workload B:** Azure Batch.
- C. **Workload A:** Azure Container Instances (ACI); **Workload B:** Classic Cloud Services Web Roles.
- D. **Workload A:** Azure Logic Apps Consumption; **Workload B:** Dedicated Host raw VMs.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Bridges the stateful vs. stateless microservices concept (also highlighted in your uploaded interview PDF Q48!) into modern AZ-305 decision matrices: **Azure Service Fabric** uniquely provides first-class **stateful partitioned microservices (`IReliableDictionary` / Reliable Actors)** co-locating state and compute (powers Azure SQL DB & Cosmos DB internally!), whereas **Azure Container Apps** is the premier serverless KEDA/Dapr container platform when teams don't need direct Kubernetes control-plane/API access.

</details>

---

### Question 7 — Multiple Select (Azure Data Lake Storage Gen2 [ADLS Gen2] Hierarchical Namespace Architecture)
A data engineering architect is designing a petabyte-scale medallion (`bronze / silver / gold`) data lake for **Azure Databricks** and **Azure Synapse / Microsoft Fabric** shortcuts. Why must **Hierarchical Namespace (`isHnsEnabled = true`)** be enabled on the GPv2 Storage Account **at creation time** (converting Blob Storage into **ADLS Gen2**)? (Choose three.)

- A. **Atomic O(1) directory operations:** Renaming or moving a directory containing 500,000 Parquet files executes as a **single atomic metadata operation** in milliseconds (whereas flat-namespace Blob Storage must copy and delete all 500,000 virtual-prefix blobs one by one!).
- B. **POSIX-compliant Access Control Lists (ACLs):** Supports fine-grained **file-level and directory-level `rwx` Access & Default ACLs** bound to Microsoft Entra users, groups, and service principals (evaluated alongside Azure RBAC).
- C. **ABFS (`abfss://`) driver optimization:** Enables high-throughput big-data analytics query pruning and Hadoop-compatible file semantics for Spark, Databricks, Synapse, and Fabric.
- D. Enabling Hierarchical Namespace automatically includes free synchronous multi-continent SQL T-SQL stored procedures inside the storage account.
- E. Hierarchical Namespace can be freely toggled ON and OFF every afternoon with a zero-downtime checkbox without validation.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B, C**
- **Why Correct:** The three foundational pillars of **ADLS Gen2 (`HNS = true`)**: **True atomic directories (O(1) rename)** (**A**), **POSIX file/folder ACLs + Entra RBAC** (**B**), and **`abfss://` Spark/analytics throughput optimization** (**C**). Once `HNS` is enabled, **it cannot be disabled back to flat Blob Storage** (*E is false*)!

</details>

---

### Question 8 — Drag-and-Drop Matching (Data Integration, ETL/ELT & Stream Processing Architecture)
Match each data pipeline pattern to the best Azure analytics service.

| Data Pipeline Requirement | Azure Service |
| :--- | :--- |
| 1. Code-free / low-code enterprise **orchestration & hybrid data movement** copying data across 90+ SaaS/on-premises connectors (via Self-Hosted Integration Runtime behind corporate firewalls) into ADLS Gen2 on tumbling-window schedules. | `[ Service A ]` |
| 2. Real-time **complex event processing (CEP)** querying live IoT Hub / Event Hubs JSON streams using declarative **SQL windowing functions** (`TumblingWindow`, `HoppingWindow`, `SlidingWindow`, `SessionWindow`) with sub-second anomaly output to Power BI. | `[ Service B ]` |
| 3. Collaborative **Apache Spark + Delta Lake** lakehouse platform for Python/Scala distributed ML feature engineering, Unity Catalog governance, and petabyte-scale PySpark transformations. | `[ Service C ]` |
| 4. Massive time-series log & telemetry exploratory analytics engine handling billions of append-only IoT/observability records queried interactively in seconds using **KQL**. | `[ Service D ]` |

*Choices:* `Azure Data Factory (ADF)` | `Azure Stream Analytics` | `Azure Databricks` | `Azure Data Explorer (ADX / Kusto)`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Azure Data Factory (ADF)`** *(Note: On-premises private sources without VPN/ExpressRoute exposure use the **Self-Hosted Integration Runtime [SHIR]** making outbound HTTPS `443` connections only!)*
  - **2 → `Azure Stream Analytics`** *(Declarative SQL streaming windows over Event Hubs / IoT Hub.)*
  - **3 → `Azure Databricks`**
  - **4 → `Azure Data Explorer (ADX / Kusto)`**

</details>

---

### Question 9 — Single Choice (Identity Architecture: Hybrid Sync Options — PHS vs. PTA vs. AD FS Federation)
A multinational bank is choosing its hybrid authentication method connecting on-premises **Active Directory DS** to **Microsoft Entra ID**. Their CISO defines three hard requirements:
1. Users **must still be able to sign into Microsoft 365 and Azure SaaS apps even if the bank's on-premises datacenter WAN links or domain controllers suffer a total power outage**,
2. Compromised credentials leaked on the dark web must be detected automatically via **Microsoft Entra ID Protection Leaked Credentials reporting**, and
3. No on-premises DMZ WAP/federation server farm should be maintained.

Which hybrid authentication method is the **ONLY** option satisfying all three requirements?

- A. **Password Hash Synchronization (PHS)** with Seamless SSO (note: Entra syncs a per-user salted SHA-256 hash—**of the NTLM hash**, iterated 1,000× PBKDF2-HMAC-SHA256, non-reversible to plaintext—enabling cloud-independent sign-in during on-prem outages AND unlocking **Leaked Credentials** detection!).
- B. **Pass-Through Authentication (PTA)** alone without PHS enabled (PTA depends on live outbound on-prem agents reaching on-prem Domain Controllers on every sign-in!).
- C. **Active Directory Federation Services (AD FS)** without PHS backup (requires high-availability AD FS + Web Application Proxy DMZ infrastructure and fails if on-prem AD FS goes offline!).
- D. Disabling directory sync and maintaining separate passwords manually in the cloud.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-305 & AZ-500 decision matrix!
  - **PHS** survives total on-premises AD outages, requires zero inbound firewall ports or DMZ servers, and is **strictly required for Entra ID Protection *Leaked Credentials* detection** (even organizations that require PTA for instant on-prem AD account-hour enforcement or AD FS for custom third-party smartcards are advised by Microsoft to **enable PHS alongside PTA/AD FS** as break-glass disaster failover + leaked-credential intelligence!).

</details>

---

### Question 10 — Single Choice (Enterprise App Modernization: Accessing Legacy On-Premises Intranet Web Apps Without VPN)
An enterprise hosts 18 internal IIS intranet web apps on-premises using **Integrated Windows Authentication (Kerberos Constrained Delegation — KCD)**. Remote employees and B2B partners on unmanaged tablets need secure HTTPS browser access to those apps **with Microsoft Entra Conditional Access MFA and Single Sign-On**, **without** deploying a client VPN, opening **any inbound firewall ports** into the corporate DMZ, or rewriting the IIS apps. Which service solves this?

- A. **Microsoft Entra Application Proxy** (deploying lightweight outbound-only Connector agents on Windows Servers inside the corporate network that make outbound TCP `443` connections to Azure, perform Entra pre-authentication + Conditional Access MFA at the edge, and obtain Kerberos tickets via **KCD** on-premises!).
- B. Azure Public DNS CNAME pointing directly to `10.10.5.25` RFC1918 private IP.
- C. Azure Bastion Basic SKU exposed directly to unauthenticated internet tablets.
- D. Azure File Sync.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Bridges question #22 from your uploaded interview PDF directly into AZ-305/AZ-500 architecture: **Microsoft Entra Application Proxy** publishes internal HTTP/HTTPS web apps externally with **Entra pre-authentication, Conditional Access, zero inbound firewall holes (outbound `443` connector), and KCD SSO translation** from Entra cloud tokens to on-premises Active Directory Kerberos tickets!

</details>

---

### Question 11 — Hotspot: Azure Storage Redundancy Durability & Regional Outage Matrix
Select the exact minimum **Azure Storage Redundancy SKU** (`LRS`, `ZRS`, `GRS`, `GZRS`, `RA-GZRS`) that satisfies each architectural SLA & failure domain requirement at **minimum cost**:

```text
1. Survive a whole physical datacenter building fire (Availability Zone failure) inside `East US` with zero data loss (`RPO = 0` synchronous 3-zone write) when cross-region pairing is NOT required by compliance:
   [ ZRS (12 nines durability) / LRS (11 nines) / GRS ]

2. Survive BOTH a single Availability Zone failure in `East US` (`RPO = 0`) AND a catastrophic region-wide hurricane destroying all of `East US` (`16 nines` durability), WITHOUT needing read access to the secondary region prior to Microsoft/customer failover:
   [ GZRS / RA-GZRS / ZRS ]

3. Survive zone + region disasters AND allow global mobile apps to immediately fail over read queries to `<account>-secondary.blob.core.windows.net` the instant their own client health check detects `East US` degradation—without waiting for storage failover:
   [ RA-GZRS / GZRS / LRS ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`ZRS`** *(3 synchronous copies across 3 physically separate Availability Zones in primary region = `99.9999999999%` [12 nines]; cheaper than `GZRS`, whereas `GRS` uses `LRS` inside the primary region and does NOT protect in-region against a single-zone datacenter outage without failing over cross-region!)*
  2. **`GZRS`** *(Combines primary-region `ZRS` + asynchronous `LRS` in the paired region = `16 nines` at lower cost than `RA-GZRS` when secondary pre-failover read endpoints aren't required.)*
  3. **`RA-GZRS`** *(Exposes the active read-only `-secondary` endpoint right away for application-managed read failover!)*

</details>

---

### Question 12 — Single Choice (High-Performance Computing [HPC] & Shared POSIX File Storage Selection)
A semiconductor firm migrates a Linux EDA chip-simulation cluster (400 Linux compute VMs in `East US` orchestrated by **Azure CycleCloud / Azure Batch**) that requires a **shared POSIX-compliant NFSv4.1 / NFSv3 filesystem** delivering **sub-millisecond (`< 1 ms`) latency and 4.5 GB/s sustained throughput** for millions of small concurrent file operations. Standard Azure Files (`Standard_GRS`) maxed out and bottlenecked the simulation. Which first-party Azure storage service meets these extreme POSIX/NFS latency and throughput specs?

- A. **Azure NetApp Files (`Ultra` or `Premium` service level)** injected via a delegated VNet subnet (`Microsoft.NetApp/volumes`).
- B. Azure Table Storage.
- C. Azure Archive Blob Storage mounted via `AzCopy`.
- D. Standard `LRS` Queue Storage.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Whenever an AZ-305 question asks for **bare-metal sub-millisecond (`<1 ms`) enterprise NAS performance**, **NFSv3/NFSv4.1 + SMB dual-protocol**, **SAP HANA certified shared volumes**, or **4,500+ MiB/s (`Ultra` tier: 128 MiB/s per provisioned TiB)**, the canonical answer is **Azure NetApp Files (ANF)**! (For extreme 100+ GB/s transient HPC scratch caching in front of Blob/NAS, **Azure Managed Lustre** is the parallel HPC filesystem companion.)

</details>

---

### Question 13 — Multiple Select (AKS Network Architecture: Azure CNI Overlay vs. Azure CNI Node Subnet vs. Kubenet)
An enterprise platform team is deploying a **1,500-node, 60,000-pod Azure Kubernetes Service (AKS)** cluster inside a corporate VNet where **on-premises RFC1918 IPv4 address space is severely exhausted** (only a `/22` = `1,024` usable VNet IPs can be allocated to the cluster subnet). Which **two** statements accurately explain why **Azure CNI Overlay** is the recommended AKS networking model here? (Choose two.)

- A. In **Azure CNI Overlay**, **only the AKS worker nodes** consume IP addresses from the corporate VNet subnet (`/22`), while **Pods** receive IPs from a logically isolated private overlay CIDR (e.g., `192.168.0.0/16`) that **can even be reused identically across multiple separate AKS clusters**—preventing corporate VNet IP exhaustion!
- B. Traditional **Azure CNI (Node Subnet / Flat VNet IP per Pod)** pre-allocates or assigns **a real VNet subnet IP to every single Pod** (`60,000` VNet IPs needed!), which would instantly exhaust a `/22` subnet.
- C. Azure CNI Overlay prevents pods from ever making outbound calls to private VNet endpoints like Azure SQL Private Endpoints (even via node SNAT).
- D. Azure CNI Overlay is limited to single-node clusters of maximum 10 pods.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Modern AKS networking favorite on AZ-305 & AZ-700!
  - **Azure CNI Overlay** gives high-scale clusters (up to **5,000 nodes / hundreds of thousands of pods**) direct Azure SDN performance without burning VNet IPs per pod (**A**)—outbound traffic from pods to VNet resources (like Private Endpoints) or on-premises simply **SNATs to the AKS node's VNet IP** (*C is false*)!

</details>

---

### Question 14 — Single Choice (Governance & Cost Architecture: Azure Reservations vs. Azure Savings Plan for Compute)
Over the next 3 years, an enterprise is refactoring workloads iteratively: Year 1 runs **Windows/Linux IaaS VMs (`D-series` in `East US`)**, Year 2 migrates them into **Azure App Service `Premium v3` & Azure Container Apps**, and Year 3 expands compute dynamically into **`West Europe` and `Southeast Asia`**. Leadership wants committed-use discounts without paying penalty/exchange limitations when compute families, regions, and PaaS form factors shift each year. Which financial commitment model fits best?

- A. **3-Year Azure Savings Plan for Compute** (commits to a fixed `$/hour` compute spend across **all regions globally, any VM instance family, App Service Premium v3/Isolated v2, Azure Container Apps, Azure Functions Premium, and Dedicated Hosts** automatically!).
- B. 3-Year Reserved Virtual Machine Instances (`Standard_D4s_v5` pinned to `East US` with `Instance Size Flexibility = Off`).
- C. Azure Spot VMs for stateful production SQL databases.
- D. Visual Studio Dev/Test subscription in production (violates licensing terms—Dev/Test rates disallow production customer workloads!).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  - **Reserved VM Instances (RIs)** deliver slightly deeper max discount (~72%) *if* your **VM series + region** never change for 3 years—but RIs do **NOT** cover Container Apps / Functions Premium or automatic cross-region shifts!
  - **Azure Savings Plan for Compute** (~65% max discount) applies dynamically across **regions, VM families, Container Apps, Functions Premium, and App Service Premium v3** up to your hourly `$` commitment!

</details>

---

### Question 15 — Build List / Sequence Ordering (Zero-Downtime Enterprise Database Migration to Azure SQL Managed Instance)
Place the **4 architectural phases** in exact order to migrate an on-premises `4-TB` production **SQL Server 2019** database over ExpressRoute to **Azure SQL Managed Instance** with **near-zero cutover downtime (`< 5 minutes`)**:

**Candidate Phases:**
1. Run **Azure Migrate / Azure SQL Migration extension for Azure Data Studio** assessment & SKU recommender to validate target SQL Managed Instance compatibility, vCore sizing, and remediation blockers.
2. Take a full `.bak` backup + initial transaction log backups to an **Azure Blob Storage** container accessible via Managed Identity / SAS, and start an **Online Migration** in **Azure Database Migration Service (DMS) / SQL Migration extension** (which restores the full backup and **continuously tails & applies new `.trn` transaction log backups** asynchronously while on-prem stays live!).
3. During the brief cutover window, stop incoming writes to the on-premises SQL Server, let DMS ingest and apply the **final tail-log backup**, and click **Complete cutover** to bring the SQL Managed Instance database `ONLINE` (`READ_WRITE`).
4. Repoint application connection strings / Private DNS records to the SQL Managed Instance endpoint and validate production traffic.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Correct:** **Online Migration via Log Shipping (`Azure DMS` / ADS Azure SQL Migration extension)** decouples the multi-hour `4-TB` full backup transfer from the cutover window—reducing production downtime to just the few minutes needed to apply the final tail-log backup!

</details>

---

### Question 16 — Single Choice (Securing PaaS Multi-Tier Web Architecture Against Data Exfiltration)
An architect designs a 3-tier PaaS application:
`Internet Clients → Azure Front Door Premium (WAF) → Azure App Service (Web API) → Azure SQL Database & Azure Key Vault`.
Security mandates **zero public network exposure** on App Service, SQL Database, and Key Vault—traffic from Front Door to App Service, and from App Service to SQL/Key Vault, **must never traverse public endpoints**, and even a compromised App Service process must be network-blocked from connecting out to unauthorized external internet IPs. Which complete network design meets **all** mandates?

- A. Disable public network access on App Service, SQL Database, and Key Vault; connect **Azure Front Door Premium** to App Service via a managed **Private Link origin** (approved on App Service Private Endpoint connections); enable **Regional VNet Integration** (`vnetRouteAllEnabled = true`) on App Service into `snet-app-int` with a UDR (`0.0.0.0/0` → Azure Firewall denying unauthorized internet egress); and deploy **Private Endpoints** (`snet-pe` + Private DNS Zones) for Azure SQL and Key Vault!
- B. Keep `Public network access = Enabled` on SQL Database with *"Allow Azure services and resources to access this server"* (`0.0.0.0` firewall rule—which allows **any Azure tenant's** VM in Azure to reach your SQL port and attempt login!).
- C. Use Azure Front Door Standard SKU (Standard SKU does NOT support Private Link origins!) with public App Service IPs.
- D. Place App Service, SQL, and Key Vault inside `AzureBastionSubnet`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Hits three major AZ-305 / AZ-500 / AZ-700 architecture traps:
  1. **Front Door Private Link to Origin** requires **Azure Front Door `Premium` SKU** (*C fails!*).
  2. App Service uses **Private Endpoint / Front Door Private Link for INBOUND** traffic, and **Regional VNet Integration for OUTBOUND** traffic to Private Endpoints (`SQL` / `Key Vault`) and `0.0.0.0/0` Azure Firewall egress filtering!
  3. Look at *B*'s infamous trap: *"Allow Azure services and resources to access this server"* creates firewall rule `0.0.0.0 → 0.0.0.0`, opening network reachability from **every customer's Azure subscription**, not just yours!

</details>

---

### Question 17 — Drag-and-Drop Matching (NoSQL & Non-Relational Database Selection on Azure)
Match each workload's exact data model and protocol requirement to the right Azure database service.

| Data Model & Protocol Requirement | Azure Service |
| :--- | :--- |
| 1. Globally distributed multi-region active-active JSON document catalog requiring `<10 ms` p99 read/write SLA backed by financially guaranteed latency SLAs and native **Vector Search** for RAG embeddings. | `[ Service A ]` |
| 2. Fraud-ring and supply-chain relationship traversal engine running multi-hop **Apache TinkerPop `Gremlin`** vertex/edge graph queries (`g.V().out('paid').out('shared_device')`). | `[ Service B ]` |
| 3. Lift-and-shift of an open-source **Apache Cassandra** wide-column CQL v4 telemetry workload requiring zero cluster node management while keeping existing CQL drivers. | `[ Service C ]` |
| 4. Ultra-low-cost single-region key-attribute metadata lookup (`< 1 MB` per row, single `PartitionKey` + `RowKey` index, no secondary indexes or global active-active needed) at a fraction of Cosmos DB RU cost. | `[ Service D ]` |

*Choices:* `Azure Cosmos DB for NoSQL` | `Azure Cosmos DB for Apache Gremlin` | `Azure Cosmos DB for Apache Cassandra (or Managed Instance for Cassandra)` | `Azure Table Storage`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Azure Cosmos DB for NoSQL`** *(Native core API—always recommended for greenfield JSON + Vector workloads.)*
  - **2 → `Azure Cosmos DB for Apache Gremlin`**
  - **3 → `Azure Cosmos DB for Apache Cassandra`**
  - **4 → `Azure Table Storage`** *(Crucial cost-optimization rule on AZ-305: if single-region, single-index `PartitionKey+RowKey`, no multi-region active-active or <10ms SLA is required, **Azure Table Storage** costs dramatically less than Cosmos DB for Table!)*

</details>

---

### Question 18 — Single Choice (Azure VM Storage Architecture: Ultra Disk vs. Premium SSD v2 vs. Premium SSD)
A financial risk database on an `E64bds_v5` Azure VM needs a `4-TB` data disk capable of **60,000 IOPS and 1,100 MB/s throughput** during 3-hour end-of-day risk runs, dropping back down to **3,000 IOPS and 125 MB/s** for the remaining 21 hours of the day to save costs—**without detaching the disk, rebooting the VM, or over-provisioning a 32-TB `P80` disk just to get high IOPS**. Which Managed Disk types support **independent, dynamic online scaling of Disk Size, IOPS, and Throughput**?

- A. **Azure Premium SSD v2** or **Azure Ultra Disk** (with **Premium SSD v2** offering flexible sub-millisecond enterprise DB performance without requiring separate Ultra Disk reservation/enablement fees when sub-80,000 IOPS / 1,200 MB/s suffices!).
- B. Standard HDD (`S30`), which delivers 60,000 IOPS dynamically.
- C. Classic Premium SSD v1 (`P50` — where baseline IOPS/throughput tiers are coupled directly to provisioned disk size GiB, and bursting is credit/on-demand rather than decoupled custom IOPS provisioning across arbitrary small disk capacities).
- D. Unmanaged Page Blobs inside a GPv1 account (capped at 20,000 IOPS across the entire storage account).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Both **Premium SSD v2** (`up to 80,000 IOPS / 1,200 MB/s`) and **Ultra Disk** (`up to 160,000–400,000 IOPS / 4,000–10,000 MB/s`) **decouple Capacity (GiB), IOPS, and Throughput (MB/s)** so you can dial IOPS up at 17:00 and dial IOPS back down at 20:00 online via CLI/Automation Runbook! *(Note AZ-305 limitation trap on both: neither Premium SSD v2 nor Ultra Disk can currently be used as an **OS boot disk**—they are **data disks only**!)*

</details>

---

### Question 19 — Single Choice (API Gateway vs. Load Balancer vs. Event Broker Integration Pattern)
An enterprise acquires 3 subsidiaries exposing disparate backend order systems: Subsidiary 1 exposes legacy **SOAP/XML WCF services**, Subsidiary 2 exposes internal **gRPC / REST microservices on AKS**, and Subsidiary 3 uses **Logic Apps workflows**. External B2B mobile partners require a **single unified developer portal**, self-service subscription keys / OAuth2 scopes, per-tier **rate-limiting quotas (`1,000 calls/min` Silver vs. `50,000 calls/min` Gold)**, and transparent **REST JSON-to-SOAP XML payload transformation** without touching legacy WCF code. Which single Azure platform delivers all of these capabilities?

- A. **Azure API Management (APIM)** (using `Developer`/`Standard v2`/`Premium` tiers with `<liquid>` / `<xsl-transform>` / JSON-to-SOAP import policies, Products, Subscriptions, `<rate-limit-by-key>`, `<quota-by-key>`, and the managed **Developer Portal**).
- B. Azure Application Gateway WAF v2 (Application Gateway is a Layer-7 reverse proxy/WAF—it has **no** developer portal, subscription keys, JSON-to-SOAP body transformation, or per-customer API monetization quotas!).
- C. Azure Service Bus Topics.
- D. Azure Standard Load Balancer.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-305 comparison: **Application Gateway / Front Door** = reverse proxy, TLS termination, URL routing, WAF; **Azure API Management (APIM)** = full API lifecycle management (Developer Portal, Products/Subscriptions, `<rate-limit-by-key>`, `<validate-jwt>`, mock responses, **REST ↔ SOAP XML transformation**, and backend abstraction).

</details>

---

### Question 20 — Multiple Select (Monitoring & SIEM Architecture: Log Analytics Workspace Design Strategy)
A global enterprise operating across **EU (`West Europe` — strict GDPR data residency)** and **US (`East US`)** with 85 subscriptions is designing its **Log Analytics Workspace** topology for **Azure Monitor** and **Microsoft Sentinel**. According to Microsoft's CAF / Well-Architected Monitoring design guidance, which **two** principles define the optimal workspace topology? (Choose two.)

- A. **Minimize workspace sprawl ("as few workspaces as regulatory, regional egress, and billing boundaries permit")**—deploying **regional central workspaces** (e.g., 1 EU workspace in `West Europe` to honor GDPR residency + avoid cross-continent egress charges, and 1 US workspace in `East US`) using **Resource-Context RBAC** (`Use resource or workspace permissions`) rather than creating 85 fragmented per-application workspaces!
- B. Use **Microsoft Sentinel Cross-Workspace Queries (`workspace('...')`)** to correlate global SOC security incidents across the EU and US workspaces without violating EU data residency.
- C. Create 1 separate Log Analytics Workspace for every single Virtual Machine (`1,200` workspaces) because KQL cannot filter by `_ResourceId` and Cross-Workspace queries support unlimited 1,200-workspace joins (`cross-workspace joins cap at 100 workspaces!`).
- D. Store all GDPR EU personal audit logs inside a single `East US` workspace because Log Analytics automatically replicates subsets back to Germany without storing them in Virginia.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Microsoft's official **"Centralized / Few-Workspaces Regional Hub"** design pattern:
  - Too many workspaces (*C*) breaks correlation, hits the **100-workspace limit on cross-workspace KQL queries**, and complicates DCR/Sentinel management.
  - Only split workspaces for **hard boundaries**: (1) **Data sovereignty/residency (GDPR)** + avoiding cross-region data transfer egress costs, (2) distinct retention/RBAC isolation where Table-level RBAC / Resource-Context RBAC cannot satisfy compliance (**A & B**).

</details>

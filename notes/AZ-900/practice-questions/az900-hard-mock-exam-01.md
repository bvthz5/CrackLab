# AZ-900 Hard Exam-Pattern Mock Bank 01 (35 Questions)

- **Certification:** AZ-900 — Microsoft Azure Fundamentals
- **Difficulty:** Hard / Trap-Focused (Zero soft giveaways; tests subtle boundaries & modern 2026 specs)
- **Domain Distribution:**
  - **Domain 1 — Cloud Concepts (25–30%):** Q1–Q10 (10 questions)
  - **Domain 2 — Azure Architecture & Services (35–40%):** Q11–Q23 (13 questions)
  - **Domain 3 — Azure Management & Governance (30–35%):** Q24–Q35 (12 questions)
- **Exam Rules Simulation:** **45-minute** target pace (~75s/question in drill), **Closed-book** (no Microsoft Learn), **700/1000** passing threshold, irreversible **Yes/No Series**.

---

## Domain 1: Describe Cloud Concepts (Q1–Q10)

### Question 1 — Single Choice (Hard Scenario)
A retail company operates an internal payroll portal on-premises due to strict local banking regulations, while running its seasonal customer loyalty web platform on Azure App Service. During the holiday week, traffic spikes 12x and automatically scales back down on January 2 without manual intervention. Which combination of cloud deployment model and cloud benefit **best** describes this setup?

- A. Private cloud and High Availability
- B. Hybrid cloud and Elasticity
- C. Public cloud and Vertical Scalability
- D. Hybrid cloud and Fault Tolerance

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Hybrid cloud and Elasticity**
- **Why Correct:** Combining on-premises infrastructure (payroll) with public cloud (Azure App Service) is a **Hybrid cloud**. Automatically scaling out for a 12x spike and **scaling back down** as demand drops is **Elasticity** (dynamic, automated resource adjustment).
- **Why Distractors Fail:**
  - *A:* Payroll is on-prem, but the loyalty app runs in public Azure, making the overall architecture Hybrid, not purely Private; High Availability prevents downtime, it doesn't auto-shrink capacity.
  - *C:* It is not purely Public cloud, and Vertical Scalability means resizing a single node manually/upward rather than automated elastic out-and-in scaling.
  - *D:* Fault Tolerance keeps systems running when a component fails; it does not describe auto-scaling down after traffic drops.

</details>

---

### Question 2 — Evaluate Underlined Text ("No change is needed")
An organization migrates its legacy ERP servers to Azure Virtual Machines (IaaS). Under the Azure Shared Responsibility Model, <u>Microsoft is responsible for patching the guest operating system and configuring network security group (NSG) rules</u> for those virtual machines.

Instructions: Review the underlined text. If it makes the statement correct, select "No change is needed". Otherwise, select the choice that makes it correct.

- A. No change is needed.
- B. the customer is responsible for patching the guest operating system and configuring NSG rules
- C. Microsoft is responsible for patching the guest operating system, while the customer configures NSG rules
- D. the customer is responsible only for data classification, while Microsoft manages guest OS patching and NSGs

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. the customer is responsible for patching the guest operating system and configuring NSG rules**
- **Why Correct:** In **IaaS** (Azure VMs), Microsoft manages the physical datacenter, physical network, and hypervisor host, while **the customer** owns the guest OS, OS patching, middleware, runtime, applications, data, and network controls (NSG/firewall rules).
- **Why Distractors Fail:**
  - *A / C:* Microsoft does **not** patch your IaaS guest OS (that happens in PaaS/SaaS, or only if you explicitly enable Azure Update Manager/automated patching as a customer-configured tool).
  - *D:* Customers always own data, accounts, endpoints, and IaaS OS/network configuration.

</details>

---

### Question 3 — Evaluate Underlined Text ("No change is needed")
A company plans to eliminate upfront hardware refresh cycles and avoid depreciating physical servers over five years by moving workloads to an Azure pay-as-you-go subscription, which shifts spending from <u>operational expenditure (OpEx) to capital expenditure (CapEx)</u>.

- A. No change is needed.
- B. capital expenditure (CapEx) to operational expenditure (OpEx)
- C. consumption-based pricing to fixed-capacity licensing
- D. economies of scale to dedicated host depreciation

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. capital expenditure (CapEx) to operational expenditure (OpEx)**
- **Why Correct:** Buying physical hardware upfront is **CapEx**; paying monthly/hourly based on cloud consumption is **OpEx**.
- **Why Distractors Fail:**
  - *A:* The direction is reversed—cloud moves CapEx *to* OpEx.
  - *C / D:* Consumption-based pricing *is* the OpEx model, and economies of scale is a provider cost benefit, not the expenditure shift described.

</details>

---

### Question 4 — Multiple Select ("Each correct answer presents part of the solution")
A healthcare startup runs an Azure web application backed by Azure SQL Database (PaaS) and stores patient PDFs in Azure Blob Storage. Which **two** security responsibilities remain **solely** with the customer regardless of using PaaS? (Choose two.)

- A. Securing physical datacenter perimeter access
- B. Managing Microsoft Entra ID user accounts and conditional access policies
- C. Patching the underlying SQL Server database engine OS
- D. Classifying and encrypting sensitive patient data inside the application and storage
- E. Replacing failed storage drives in the Azure datacenter

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **B, D**
- **Why Correct:** Across **all** cloud models (IaaS, PaaS, SaaS), **Accounts & Identities (B)** and **Information & Data (D)** are always 100% the customer's responsibility.
- **Why Distractors Fail:**
  - *A, E:* Physical datacenter security and hardware replacement belong strictly to Microsoft in all cloud models.
  - *C:* In Azure SQL Database (PaaS), Microsoft manages and patches the underlying OS and database engine.

</details>

---

### Question 5 — Hotspot: Yes/No 3-Statement Matrix (Cloud & Hybrid Rules)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. To implement a hybrid cloud model, an organization must first decommission its on-premises datacenter. | ○ | ○ |
| 2. A private cloud hosted in an on-premises datacenter still requires the customer to pay upfront CapEx for physical hardware. | ○ | ○ |
| 3. Public cloud providers achieve lower per-unit compute costs primarily through economies of scale. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. No | 2. Yes | 3. Yes**
- **Rationale:**
  1. **No:** Hybrid cloud **integrates** on-premises/private infrastructure with public cloud—decommissioning your datacenter turns it into a pure Public cloud.
  2. **Yes:** On-premises private clouds require purchasing, powering, and maintaining physical servers and storage (CapEx).
  3. **Yes:** Microsoft buys hardware, power, and cooling at global hyperscale, passing lower unit costs to customers (**economies of scale**).

</details>

---

### Question 6 — Drag-and-Drop Matching (Cloud Benefits)
Match each cloud characteristic on the left to its exact operational scenario on the right. Each option may be used once, more than once, or not at all.

**Options:** `Fault tolerance` | `Disaster recovery` | `Elasticity` | `Vertical scaling` | `Low latency`

| Scenario | Correct Match |
| :--- | :--- |
| 1. An application automatically adds 8 App Service instances during a flash sale and removes them two hours later. | *(Match)* |
| 2. A database fails over instantaneously between Availability Zones with zero manual intervention when one datacenter loses power. | *(Match)* |
| 3. A secondary region copy of backups is restored 600 miles away after a hurricane destroys the primary region. | *(Match)* |
| 4. An administrator upgrades a VM from 4 vCPUs to 16 vCPUs to handle heavier nightly batch jobs. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Elasticity** (automatic scale-out and scale-in matching demand)
  2. **Fault tolerance** (continuing service seamlessly despite component/datacenter failure)
  3. **Disaster recovery** (restoring operations in a distant region after a catastrophic outage)
  4. **Vertical scaling** (scaling up an existing single instance's CPU/RAM rather than adding instances)

</details>

---

### Question 7 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** This question is part of a 3-question series with the same scenario. Once you answer, you **cannot** return to it.

**Scenario:** Your company is migrating all workloads to Azure. Corporate architecture policy mandates that **ONLY Platform as a Service (PaaS)** offerings may be deployed—no IaaS virtual machines or OS-level management is permitted.

**Proposed Solution:** You deploy the web tier using **Azure App Service** and host the relational database on **Azure SQL Database**.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** Both **Azure App Service** and **Azure SQL Database** are managed **PaaS** services—Microsoft manages the OS, patching, and infrastructure while your team manages only the application code and database schema/data.

</details>

---

### Question 8 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same PaaS-only migration policy (no IaaS or OS-level management permitted).

**Proposed Solution:** You deploy the web tier using **Azure App Service** and deploy a **SQL Server 2022 image on Azure Virtual Machines** using Azure Hybrid Benefit.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** SQL Server on **Azure Virtual Machines** is **IaaS**—you are responsible for the VM OS, patching, and SQL Server instance maintenance, which violates the PaaS-only mandate (regardless of Hybrid Benefit licensing).

</details>

---

### Question 9 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same PaaS-only migration policy (no IaaS or OS-level management permitted).

**Proposed Solution:** You deploy **Azure Functions** (Consumption plan) for backend APIs and **Azure Cosmos DB** for application state.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** Both **Azure Functions** (serverless PaaS) and **Azure Cosmos DB** (managed NoSQL PaaS) require zero OS management and satisfy the PaaS-only constraint. *(Exam reminder: Never assume a 3-item Yes/No series must have two "No"s and one "Yes"—evaluate every solution strictly against the rules!)*

</details>

---

### Question 10 — Multiple Select ("Each correct answer presents a complete solution")
A SaaS vendor needs to lower operational overhead compared to maintaining an on-premises server room. Which **two** characteristics accurately distinguish **SaaS** from **IaaS**? (Choose two.)

- A. The customer configures application settings and user permissions without patching the OS or deploying application binaries.
- B. The customer retains full root/administrator access to the underlying operating system.
- C. Software updates and underlying infrastructure uptime are managed entirely by the cloud provider.
- D. The customer must manually provision virtual networks and subnets before users can sign in.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, C**
- **Why Correct:** In **SaaS** (e.g., Microsoft 365, Dynamics 365), the provider owns infrastructure, OS, runtime, and application updates (**C**), and the customer simply administers tenant users, data, and app settings (**A**).
- **Why Distractors Fail:**
  - *B, D:* OS admin access and managing virtual networks/subnets are **IaaS** responsibilities, not SaaS.

</details>

---

## Domain 2: Describe Azure Architecture and Services (Q11–Q23)

### Question 11 — Single Choice (Hard Scenario)
An e-commerce company deploys two Linux VMs (`vm-1`, `vm-2`) into a single Azure region and places both into the **same Availability Set** with Premium SSD OS disks. A cooling failure takes out one physical datacenter building within that Azure region. What happens to the VMs and what SLA applies?

- A. Both VMs remain protected by a 99.99% SLA because Availability Sets span physically separate datacenters.
- B. Both VMs could be offline during the datacenter outage because an Availability Set distributes VMs across racks within a single datacenter (99.95% SLA).
- C. `vm-2` automatically fails over to the paired Azure region within 60 seconds.
- D. Only the VM with the lower update domain ID goes offline; Availability Sets guarantee 99.99% uptime across datacenters.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Both VMs could be offline during the datacenter outage because an Availability Set distributes VMs across racks within a single datacenter (99.95% SLA).**
- **Why Correct:** An **Availability Set** protects against rack/hardware/maintenance failures (fault domains and update domains) inside **one datacenter** (`99.95%` SLA). To survive an entire **datacenter failure** (`99.99%` SLA), you must deploy 2+ VMs across **2+ Availability Zones**.
- **Why Distractors Fail:**
  - *A, D:* Physically separate datacenters and `99.99%` SLA apply to **Availability Zones**, not Availability Sets.
  - *C:* Availability Sets never fail over VMs across regions automatically.

</details>

---

### Question 12 — Hotspot: Yes/No 3-Statement Matrix (Regions & Availability Zones)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. Every Azure region globally supports Availability Zones. | ○ | ○ |
| 2. Availability Zones are designed to protect workloads if an entire Azure region experiences a catastrophic outage. | ○ | ○ |
| 3. Regional pairs are separated by at least 300 miles (where geography permits) and receive platform updates sequentially rather than simultaneously. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. No | 2. No | 3. Yes**
- **Rationale:**
  1. **No:** Not all Azure regions support Availability Zones (only AZ-enabled regions have 3+ separate zones).
  2. **No:** Availability Zones protect against a **single datacenter** failure *within* one region. A **region-wide** disaster requires **geo-redundancy across Region Pairs**.
  3. **Yes:** Azure Region Pairs sit ≥ 300 miles apart when possible and stagger updates so both paired regions aren't patched simultaneously.

</details>

---

### Question 13 — Single Choice (Hard Scenario)
A financial platform requires a globally distributed database capable of **multi-region active-active writes** with single-digit millisecond latency and native **JSON document** storage. Which Azure service should you recommend?

- A. Azure SQL Database with Active Geo-Replication
- B. Azure Table Storage with RA-GRS
- C. Azure Cosmos DB
- D. Azure Synapse Analytics

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. Azure Cosmos DB**
- **Why Correct:** **Azure Cosmos DB** natively supports **multi-region writes** (concurrent writes in multiple regions), guaranteed single-digit-millisecond SLAs, and JSON document storage (NoSQL API).
- **Why Distractors Fail:**
  - *A:* Azure SQL Database Active Geo-Replication provides readable secondaries, not active-active multi-region writes, and is relational, not JSON-native.
  - *B:* RA-GRS Table Storage gives read-only access to the secondary region; writes go only to the primary region.
  - *D:* Synapse Analytics is an enterprise data warehouse/analytics platform, not a low-latency transactional JSON database.

</details>

---

### Question 14 — Hotspot: Dropdown Completion (Cross-Platform Tools & Storage)
Select the correct option for each statement:

1. A DevOps engineer using **Ubuntu Linux** needs to create an Azure Storage account directly from a browser without installing local tools. They should use: `[ Azure Cloud Shell (Bash or PowerShell) | Windows PowerShell ISE | Azure Storage Explorer only | Remote Desktop ]`
2. To mount a persistent **shared network drive** accessed simultaneously over SMB 3.0 by Windows 11 desktops and Azure VMs, you should create: `[ Azure Blob Storage (Hot tier) | Azure Files | Azure Queue Storage | Managed Disks ]`
3. Data stored in the Azure Blob **Archive access tier** `[ can be read immediately via AzCopy | can only be read by Azure Backup | must be rehydrated before it can be read | is automatically replicated across 3 regions ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Azure Cloud Shell (Bash or PowerShell)** — Browser-based, works on Linux/macOS/Windows/ChromeOS with both `az` CLI and `Az` PowerShell preinstalled.
  2. **Azure Files** — Provides fully managed cloud SMB/NFS file shares mountable as a network drive across Windows, macOS, and Linux.
  3. **must be rehydrated before it can be read** — Archive is an **offline** tier; blobs must be rehydrated to Hot, Cool, or Cold before read access is possible.

</details>

---

### Question 15 — Single Choice (Hard Scenario)
An application team wants to decouple an order-intake web app from a payment-processing backend. Their strict requirements are:
- Guaranteed **strict FIFO** message ordering
- Built-in **Dead-Letter Queue (DLQ)** for poison messages after 5 failed deliveries
- Support for **200 KB** message payloads

Which Azure messaging service should you deploy?

- A. Azure Queue Storage
- B. Azure Service Bus Queue
- C. Azure Event Grid
- D. Azure Table Storage

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Azure Service Bus Queue**
- **Why Correct:** **Service Bus Queues** support **strict FIFO** (via sessions), built-in **Dead-Letter Queues** (`MaxDeliveryCount`), and message sizes up to **256 KB (Standard)** / **100 MB (Premium)**—covering the 200 KB requirement.
- **Why Distractors Fail:**
  - *A:* **Azure Queue Storage** has a hard **64 KB** max message size, does **not** guarantee strict FIFO, and has **no** built-in DLQ.
  - *C:* Event Grid is an event-routing pub/sub service (not a FIFO transactional queue with DLQ-per-delivery-count semantics like Service Bus).
  - *D:* Table Storage is a NoSQL key-attribute datastore, not a message queue.

</details>

---

### Question 16 — Multiple Select ("Each correct answer presents part of the solution")
A company has an on-premises Active Directory domain and wants employees to connect to Azure resources and sign in using their existing corporate passwords with **Single Sign-On (SSO)**, plus block sign-ins coming from anonymous Tor IP addresses automatically. Which **two** capabilities/tools should you include? (Choose two.)

- A. Microsoft Entra Connect Sync (syncing on-prem AD identities to Microsoft Entra ID)
- B. Azure Key Vault
- C. Microsoft Entra ID Protection (risk-based Conditional Access)
- D. Azure DDoS Protection
- E. Azure Bastion

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, C**
- **Why Correct:** **Microsoft Entra Connect Sync** synchronizes on-premises AD accounts and password hashes/SSO into Microsoft Entra ID (**A**). **Microsoft Entra ID Protection** detects risky sign-ins (like anonymous IP addresses) and automatically enforces MFA or password changes (**C**).
- **Why Distractors Fail:**
  - *B:* Key Vault stores app secrets, keys, and certificates—not user sign-in synchronization or risk detection.
  - *D:* DDoS Protection defends L3/L4 network endpoints against volumetric flooding attacks.
  - *E:* Azure Bastion provides browser-based RDP/SSH to VMs inside a VNet, not identity synchronization or anonymous-IP sign-in blocking.

</details>

---

### Question 17 — Single Choice (Hard Scenario)
An organization wants to isolate three database VMs so they can **never** receive direct internet traffic and can **only** accept SQL port `1433` connections from the web-tier subnet inside the same Virtual Network. Which Azure feature enforces this rule at the subnet/NIC level?

- A. Separate Resource Groups for the web and database VMs
- B. Network Security Group (NSG)
- C. Azure Traffic Manager
- D. Azure Service Health

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Network Security Group (NSG)**
- **Why Correct:** An **NSG** filters inbound/outbound Layer 3/4 traffic (source/destination IP/subnet/ASG, port, protocol) at the subnet or VM NIC level.
- **Why Distractors Fail:**
  - *A:* Resource Groups are logical/management boundaries only—resources in different RGs on the same VNet communicate freely by default.
  - *C:* Traffic Manager is a global **DNS-based** load balancer, not an internal VNet packet filter.
  - *D:* Service Health reports Azure platform incidents and maintenance; it does not filter traffic.

</details>

---

### Question 18 — Evaluate Underlined Text ("No change is needed")
An enterprise deploys a single storage account containing two Blob containers and needs to rotate its **Primary Access Key** without causing downtime to production apps reading the blobs. Because Azure Storage accounts provide only <u>one active access key at a time</u>, the team must schedule a maintenance window before regenerating the key.

- A. No change is needed.
- B. two active access keys (`key1` and `key2`) so apps can switch to the secondary key while the primary is regenerated
- C. automatic key rotation every 24 hours without updating connection strings
- D. Microsoft Entra ID user passwords stored in Key Vault

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. two active access keys (`key1` and `key2`) so apps can switch to the secondary key while the primary is regenerated**
- **Why Correct:** Azure Storage provides **two active keys** specifically so applications can be switched to the secondary key (`key2`) while the primary (`key1`) is regenerated with **zero downtime**.
- **Why Distractors Fail:**
  - *A:* There are two keys, not one, and no maintenance downtime is needed.
  - *C:* Updating a regenerated key requires pointing apps to the other key (or using Entra ID / Managed Identities instead of static keys).
  - *D:* Key Vault does not hold personal Entra ID user passwords for storage access.

</details>

---

### Question 19 — Drag-and-Drop Matching (Azure Compute & Messaging Services)
Match each Azure service to its primary purpose. Each option may be used once, more than once, or not at all.

**Options:** `Azure Container Instances (ACI)` | `Azure Kubernetes Service (AKS)` | `Azure Functions` | `Azure App Service`

| Requirement | Correct Match |
| :--- | :--- |
| 1. Run an event-driven C# function for 3 seconds every time a blob is uploaded, paying only per execution. | *(Match)* |
| 2. Run an isolated Docker container quickly for a short-lived batch job without managing VMs or an orchestrator. | *(Match)* |
| 3. Host a managed multi-container microservices platform requiring automated rolling upgrades and Kubernetes orchestration. | *(Match)* |
| 4. Host an enterprise ASP.NET web app with built-in deployment slots, custom domains, and autoscale. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Azure Functions** (serverless event-driven compute)
  2. **Azure Container Instances (ACI)** (serverless single/group container execution without orchestration overhead)
  3. **Azure Kubernetes Service (AKS)** (managed Kubernetes container orchestration)
  4. **Azure App Service** (managed PaaS web/API hosting with staging slots)

</details>

---

### Question 20 — Single Choice (Hard Scenario)
An Azure Virtual Network `vnet-hub` has an **Azure ExpressRoute** circuit connecting an on-premises datacenter to Azure. Over the course of a month, the company uploads **15 TB** of backups *into* Azure and downloads **4 TB** of analytics exports *back* to on-premises. Which statement accurately describes the **data transfer charges**?

- A. Both the 15 TB inbound and 4 TB outbound transfers incur per-GB ExpressRoute data transfer fees.
- B. The 15 TB inbound transfer is free; outbound data transfer (4 TB) is billed (unless on an Unlimited Data plan).
- C. The 4 TB outbound transfer is free; only the 15 TB inbound transfer is billed.
- D. Neither inbound nor outbound transfers incur charges when using ExpressRoute Metered Data.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. The 15 TB inbound transfer is free; outbound data transfer (4 TB) is billed (unless on an Unlimited Data plan).**
- **Why Correct:** Across Azure (including VPN Gateway and ExpressRoute Metered Data), **inbound data transfer (ingress) is always FREE**, whereas **outbound data transfer (egress) from Azure** is billed.
- **Why Distractors Fail:**
  - *A, C, D:* Inbound data is never billed; outbound data is billed on Metered plans (this is a classic flip-trap from older dumps).

</details>

---

### Question 21 — Single Choice (Hard Scenario)
A company operates **50 virtual machines** across three VNets and needs to provide browser-based RDP/SSH access to administrators **without assigning any public IP addresses to the VMs** and **without exposing ports 3389/22 to the internet**. Which Azure service meets this requirement?

- A. Azure Bastion
- B. Azure Traffic Manager
- C. Azure ExpressRoute
- D. Azure Load Balancer (Standard)

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Azure Bastion**
- **Why Correct:** **Azure Bastion** deploys into a dedicated subnet (`AzureBastionSubnet`) and lets admins connect over **TLS (port 443)** through the Azure Portal directly to VMs using private IPs—no VM public IPs or open 3389/22 internet ports required.
- **Why Distractors Fail:**
  - *B:* Traffic Manager routes DNS globally, not private RDP/SSH sessions.
  - *C:* ExpressRoute is private WAN connectivity from on-premises, not a browser-based jump host.
  - *D:* A Standard Load Balancer forwards network traffic and would require exposing NAT ports publicly if used from the internet.

</details>

---

### Question 22 — Hotspot: Yes/No 3-Statement Matrix (Storage Limits & Redundancy)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. Locally Redundant Storage (LRS) maintains three synchronous copies of your data across three separate Availability Zones. | ○ | ○ |
| 2. Zone-Redundant Storage (ZRS) keeps data available even if an entire single datacenter in the primary region goes offline. | ○ | ○ |
| 3. Geo-Redundant Storage (GRS) replicates data asynchronously to a paired region hundreds of miles away, but secondary-region reads are disabled unless you use RA-GRS or fail over. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. No | 2. Yes | 3. Yes**
- **Rationale:**
  1. **No:** **LRS** stores 3 copies inside a **single datacenter** (single physical location). **ZRS** stores 3 copies across 3 **Availability Zones**.
  2. **Yes:** Because ZRS spans 3 separate Availability Zones, losing one datacenter leaves 2 zones online.
  3. **Yes:** **GRS** writes to secondary asynchronously; read access to the secondary endpoint requires **RA-GRS** (Read-Access GRS) or customer-managed failover.

</details>

---

### Question 23 — Single Choice (Hard Scenario)
A developer deploys an **Azure Virtual Machine** inside `rg-dev`, an **App Service** inside `rg-web`, and an **Azure SQL Database** inside `rg-data`. The developer needs the App Service to query the SQL Database and also needs the SQL Database to belong to both `rg-data` and `rg-web` for billing visibility. Which statement is **true**?

- A. The App Service cannot communicate with the SQL Database across different Resource Groups; both must be moved to `rg-web`.
- B. A single Azure resource can exist in only one Resource Group at a time, so use **Tags** across RGs for shared billing attribution.
- C. Both resources can be placed in a nested Resource Group inside `rg-data`.
- D. Putting the App Service and SQL Database in different Resource Groups doubles the outbound data transfer cost between them.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. A single Azure resource can exist in only one Resource Group at a time, so use Tags across RGs for shared billing attribution.**
- **Why Correct:** An Azure resource belongs to **exactly one Resource Group**; Resource Groups cannot be nested; resources across different RGs interact freely; and **Tags** enable cross-RG billing/chargeback reports.
- **Why Distractors Fail:**
  - *A:* Resource Groups do not block inter-resource communication.
  - *C:* Resource Groups **cannot** be nested inside other Resource Groups.
  - *D:* Resource Group boundaries have zero impact on data transfer pricing (region/zone boundaries affect bandwidth pricing, not RGs).

</details>

---

## Domain 3: Describe Azure Management and Governance (Q24–Q35)

### Question 24 — Single Choice (Hard Scenario)
A company already has an Azure Virtual Network named `vnet-legacy` running inside resource group `rg-prod`. An administrator assigns a built-in **Azure Policy** with effect **`Deny`** stating that `Microsoft.Network/virtualNetworks` is **not** an allowed resource type in `rg-prod`. What happens immediately to `vnet-legacy`?

- A. `vnet-legacy` is automatically deleted by Azure Resource Manager within 15 minutes.
- B. `vnet-legacy` is converted to read-only and drops all VM traffic.
- C. `vnet-legacy` continues operating normally and is marked **Non-compliant** in Azure Policy; only *new* VNet creations in `rg-prod` are blocked.
- D. `vnet-legacy` is automatically moved to a quarantine resource group.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. `vnet-legacy` continues operating normally and is marked Non-compliant in Azure Policy; only *new* VNet creations in `rg-prod` are blocked.**
- **Why Correct:** An Azure Policy `Deny` effect **never deletes or disables existing resources**—it prevents *new* deployments or updates that violate the rule and flags existing violations as **Non-compliant**. *(Note: This explicitly corrects a famous wrong answer in older third-party dumps!)*
- **Why Distractors Fail:**
  - *A, B, D:* Azure Policy `Deny` does not delete, freeze traffic on, or move existing resources.

</details>

---

### Question 25 — Single Choice (Hard Scenario)
An administrator creates resource group `rg-shared` to host virtual networks and App Services, and wants to **prevent anyone (including Owners) from deploying Virtual Machines** inside `rg-shared` while still allowing VNet and App Service creation. Which governance feature should be used?

- A. A `CanNotDelete` Resource Lock on `rg-shared`
- B. A `ReadOnly` Resource Lock on `rg-shared`
- C. An Azure Policy assignment (`Not allowed resource types`) on `rg-shared`
- D. Assigning the `Contributor` RBAC role on `rg-shared`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. An Azure Policy assignment (`Not allowed resource types`) on `rg-shared`**
- **Why Correct:** **Azure Policy** enforces rules on **which resource types, SKUs, or regions** are allowed. **Resource Locks** cannot filter by resource type. *(Another critical correction vs. older sample PDFs!)*
- **Why Distractors Fail:**
  - *A:* `CanNotDelete` only blocks *deletion*, not creating new VMs.
  - *B:* `ReadOnly` blocks *all* writes/creations in `rg-shared` (including VNets and App Services!).
  - *D:* `Contributor` *grants* full creation rights for VMs, VNets, and App Services.

</details>

---

### Question 26 — Evaluate Underlined Text ("No change is needed")
An administrator needs to find out **which specific user deleted a production Virtual Machine** three days ago. To investigate this control-plane audit record, the administrator should review <u>Azure Service Health</u>.

- A. No change is needed.
- B. Azure Activity Log
- C. Azure Advisor
- D. Azure Pricing Calculator

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Azure Activity Log**
- **Why Correct:** The **Azure Activity Log** records subscription-level control-plane operations (*who* created, modified, stopped, or deleted a resource, and *when*).
- **Why Distractors Fail:**
  - *A:* **Azure Service Health** reports Microsoft platform outages and planned maintenance, not user audit actions.
  - *C:* **Azure Advisor** provides optimization recommendations (Cost, Security, Reliability, Performance, Operational Excellence).
  - *D:* **Pricing Calculator** estimates future Azure spend.

</details>

---

### Question 27 — Evaluate Underlined Text ("No change is needed")
A company plans to migrate 80 on-premises physical and VMware servers to Azure and wants a financial report comparing their **current 3-year on-premises hardware, power, cooling, and IT labor costs** against running those workloads in Azure. They should use the <u>Azure Pricing Calculator</u>.

- A. No change is needed.
- B. Total Cost of Ownership (TCO) Calculator
- C. Microsoft Cost Management Budgets
- D. Azure Advisor Cost Recommendations

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Total Cost of Ownership (TCO) Calculator**
- **Why Correct:** The **TCO Calculator** specifically compares **on-premises ownership costs** (servers, storage, networking, power, cooling, datacenter space, IT labor) against estimated Azure cloud costs.
- **Why Distractors Fail:**
  - *A:* The **Pricing Calculator** estimates the cost of *new Azure services* only—it does not model on-premises power/cooling/server depreciation.
  - *C, D:* Cost Management and Advisor track/optimize **existing active Azure spend**, not pre-migration on-premises TCO.

</details>

---

### Question 28 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** Your company's Azure bill spiked unexpectedly last month. The subscription currently contains the following unused/idle items:
- 25 unused Microsoft Entra ID user accounts
- 8 unused Microsoft Entra ID security groups
- 12 unused static Public IP addresses (unattached)
- 10 unattached Network Interfaces (NICs)
- 4 Azure VMs that were shut down via `shutdown /s` inside Windows (power state: **`Stopped`**, **not** `Deallocated`)

**Proposed Solution:** You delete the 25 unused Microsoft Entra ID user accounts and 8 unused security groups.

Does this meet the goal of reducing Azure monthly compute/infrastructure charges?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Standard Microsoft Entra ID users and groups do **not** incur per-object consumption charges (Microsoft Entra ID Free is free; paid P1/P2 licenses are billed per assigned license, not unused free accounts/groups). Deleting them does not reduce infrastructure resource spend.

</details>

---

### Question 29 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same unused resources (`25 Entra users`, `8 Entra groups`, `12 static Public IPs`, `10 unattached NICs`, `4 VMs in Stopped [not Deallocated] state`).

**Proposed Solution:** You delete the **10 unattached Network Interfaces (NICs)**.

Does this meet the goal of reducing Azure charges?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Azure does **not** charge for virtual Network Interfaces (NICs). Deleting unattached NICs cleans up clutter, not billing.

</details>

---

### Question 30 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same unused resources (`25 Entra users`, `8 Entra groups`, `12 static Public IPs`, `10 unattached NICs`, `4 VMs in Stopped [not Deallocated] state`).

**Proposed Solution:** You **deallocate** the 4 `Stopped` VMs from the Azure Portal and delete the **12 unused Public IP addresses**.

Does this meet the goal of reducing Azure charges?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** Both **Public IP addresses** and VMs in the **`Stopped` (still allocated)** state incur hourly charges! Deallocating the VMs (`Stopped (deallocated)`) halts compute billing, and deleting unused Public IPs stops IP charges immediately.

</details>

---

### Question 31 — Hotspot: Yes/No 3-Statement Matrix (Resource Groups, Tags & RBAC)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. When you apply a tag `CostCenter=Finance` to a Resource Group, every existing and future resource in that Resource Group automatically inherits the tag by default. | ○ | ○ |
| 2. When you assign an RBAC role (e.g., `Reader`) at the Resource Group scope, all resources inside that Resource Group inherit the permission. | ○ | ○ |
| 3. Even a user with the `Owner` RBAC role cannot delete a resource protected by a `CanNotDelete` lock until the lock is explicitly removed. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. No | 2. Yes | 3. Yes**
- **Rationale:**
  1. **No:** **Tags do NOT inherit automatically** from Resource Groups or Subscriptions (you must configure an Azure Policy `Modify`/`Append` rule to copy tags down).
  2. **Yes:** **Azure RBAC** permissions inherit top-down: `Management Group → Subscription → Resource Group → Resource`.
  3. **Yes:** **Resource Locks** enforce control-plane restrictions across *all* users, including `Owner` (an `Owner` or `User Access Administrator` must remove the lock first).

</details>

---

### Question 32 — Hotspot: Dropdown Completion (SLA Calculation & Azure Portal Tools)
Select the correct option for each item:

1. An application depends sequentially on two services: an App Service (`99.95%` SLA) and an Azure SQL Database (`99.99%` SLA). The **composite SLA** for the application is: `[ 99.99% | 99.95% | 99.94% | 99.97% ]`
2. To compute the **Monthly Uptime Percentage** in an Azure SLA, select the correct numerator and denominator:
   - Numerator: `[ Downtime in Minutes | Maximum Available Minutes − Downtime in Minutes | Total Support Tickets ]`
   - Denominator: `[ 60 | 1,440 | Maximum Available Minutes ]`
3. When Microsoft plans to retire a generally available Azure service that has **no successor service**, under the Modern Lifecycle Policy Microsoft provides at least `[ 30 days | 90 days | 6 months | 12 months ]` advance notice.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **99.94%** ($0.9995 \times 0.9999 = 0.99940005 \approx 99.94\%$)
  2. Numerator: **Maximum Available Minutes − Downtime in Minutes**; Denominator: **Maximum Available Minutes** (then multiplied by `100`)
  3. **12 months**

</details>

---

### Question 33 — Hotspot: Yes/No 3-Statement Matrix (Previews, Free Accounts & Subscriptions)
For each statement below, select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. Azure services in **Public Preview** are covered by the standard 99.9% production SLA. | ○ | ○ |
| 2. Two separate Azure subscriptions can be merged into a single subscription by opening an Azure support ticket. | ○ | ○ |
| 3. An Azure Free Account includes a hard spending limit by default so you are not charged automatically when your \$200 introductory credit expires. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. No | 2. No | 3. Yes**
- **Rationale:**
  1. **No:** Public Preview features are provided *"AS-IS"* and are **excluded from SLAs** (never deploy preview-only features for SLA-backed production workloads).
  2. **No:** Two subscriptions **cannot be merged**. You can only **move supported resources** between subscriptions or transfer ownership/billing.
  3. **Yes:** Azure Free Accounts have an automatic **spending limit** that suspends resources when the credit runs out unless you explicitly upgrade to Pay-As-You-Go.

</details>

---

### Question 34 — Drag-and-Drop Matching (Monitoring, Governance & Compliance Tools)
Match each Azure tool to its exact capability. Each option may be used once, more than once, or not at all.

**Options:** `Azure Advisor` | `Azure Service Health` | `Azure Monitor` | `Microsoft Purview` | `Microsoft Defender for Cloud`

| Capability | Correct Match |
| :--- | :--- |
| 1. Provides personalized recommendations on Cost, Reliability, Security, Performance, and Operational Excellence (e.g., downsizing idle VMs). | *(Match)* |
| 2. Displays planned Azure platform maintenance events and regional service outages affecting your specific subscriptions. | *(Match)* |
| 3. Collects CPU metrics, Log Analytics KQL queries, and fires alert rules when your VM memory exceeds 90%. | *(Match)* |
| 4. Unified data governance service for data discovery, classification, lineage, and sensitive-data labeling. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Azure Advisor**
  2. **Azure Service Health**
  3. **Azure Monitor**
  4. **Microsoft Purview**

</details>

---

### Question 35 — Multiple Select ("Each correct answer presents part of the solution")
A global enterprise has 8 independent departments, each needing its own **payment method / billing invoice** and separated resource limits, while centrally enforcing compliance rules (such as restricting allowed Azure regions to EU only) across **all** departments with minimal administrative effort. Which **two** Azure governance structures should they combine? (Choose two.)

- A. Create a separate **Azure Subscription** for each department
- B. Create a separate **Microsoft Entra ID Tenant** for each department
- C. Organize all department subscriptions under an **Azure Management Group** hierarchy and assign **Azure Policy** at the Management Group level
- D. Place all 8 departments inside one single Resource Group and use Resource Locks
- E. Assign `Owner` at the tenant root to every developer

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, C**
- **Why Correct:** Billing, payment options, and subscription quotas operate at the **Subscription** boundary (**A**). **Management Groups** sit above subscriptions, letting you assign **Azure Policy** and RBAC once and inherit across all 8 subscriptions automatically (**C**).
- **Why Distractors Fail:**
  - *B:* Multiple Entra tenants split identity/SSO and massively increase administrative overhead—one Entra tenant can host many subscriptions.
  - *D:* Resource Groups cannot separate payment options or subscription quotas, and Resource Locks don't restrict Azure regions.
  - *E:* Granting `Owner` to every developer violates least privilege and allows users to remove locks and alter RBAC.

</details>

# AZ-104 Domain 5 Brutal MCQs: Monitor and Maintain Azure Resources (25 Questions)

- **Exam:** AZ-104 — Microsoft Azure Administrator Associate (`AZ104-D5`, 10–15% Weight)
- **Difficulty:** Brutal / AMA, DCR, KQL, Alerts, Backup & Site Recovery Edge Cases (No duplicates from `az104-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Multiple Select, Irreversible Yes/No Series, Hot Area (KQL / DCR / Alert Rules), Build List, Drag-and-Drop

---

### Question 1 — Single Choice (Alert Processing Rules vs. Suppressing Maintenance Alerts)
Every Sunday from `02:00` to `04:00 UTC`, automated OS patching reboots 30 production VMs, causing dozens of *"VM Heartbeat Missing"* alert notifications to wake up on-call engineers. You want to **suppress notifications during that 2-hour weekly maintenance window** while keeping the Alert Rules active and recorded in Azure Monitor. What should you configure?

- A. Disable all Alert Rules manually every Saturday night.
- B. Create an **Alert Processing Rule** scoped to the Resource Group/Subscription with Action type **`Suppress notifications`** scheduled recursively for Sundays `02:00–04:00 UTC`.
- C. Delete the Action Group every Sunday.
- D. Change the Log Analytics workspace pricing tier to Basic.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Alert Processing Rules** intercept fired alerts at scale—allowing you to **suppress notifications** during planned maintenance windows (or add extra action groups) without touching individual alert rules, and alerts still log in Azure Monitor!
- **Why Distractors Fail:**
  - *A, C:* Manual toggling/deleting Action Groups is error-prone and leaves alerts unlogged/unmonitored if forgotten.
  - *D:* Log Analytics tier affects query/ingestion pricing, not alert maintenance suppression.

</details>

---

### Question 2 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** You configure **Azure Backup** for `vm-sql-01` (running SQL Server inside Windows) using a Standard VM backup policy in Recovery Services Vault `rsv-east`. You need to restore **3 individual `.xlsx` files** from yesterday's recovery point onto `vm-sql-01` **without shutting down or overwriting `vm-sql-01`**.

**Proposed Solution:** You select **Restore VM → Replace existing → Restore disks**.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** **Replace disks** stops `vm-sql-01` and overwrites the entire managed disk—violating both "individual files only" and "without shutting down/overwriting"!

</details>

---

### Question 3 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same requirement (**restore 3 individual `.xlsx` files from yesterday's VM recovery point onto `vm-sql-01` without downtime**).

**Proposed Solution:** You open the Backup Item → **File Recovery**, select yesterday's recovery point, **Download Executable** (Windows iSCSI mount script), run it on `vm-sql-01`, copy the 3 `.xlsx` files from the mounted recovery volume, and click **Unmount Disks** in the Portal.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** Azure Backup **File Recovery** generates a time-limited, password-protected iSCSI mount executable/script that mounts the recovery snapshot locally over TLS (port `3260`/iSCSI tunnel) for up to 12 hours so you copy specific files with **zero VM downtime**!

</details>

---

### Question 4 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same requirement (**restore 3 individual `.xlsx` files from yesterday's VM recovery point onto `vm-sql-01` without downtime**).

**Proposed Solution:** You run **Azure Site Recovery Test Failover** on `vm-sql-01`.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** ASR **Test Failover** spins up an isolated DR replica VM in a test VNet from recent replication points—it does not pull yesterday's Azure Backup file-level recovery point onto the live VM.

</details>

---

### Question 5 — Single Choice (Diagnostic Settings vs. Azure Monitor Agent [AMA])
A security team must archive **Azure Key Vault audit logs** (`AuditEvent`) and **Azure SQL Database query/audit logs** for 7 years in immutable Blob Storage, AND simultaneously stream them into Log Analytics `law-sec` for real-time KQL queries. Should you install **Azure Monitor Agent (AMA)** on the Key Vault and SQL Database?

- A. Yes, AMA is required for all Azure PaaS services.
- B. **No** — PaaS services like Key Vault and Azure SQL have no accessible OS; configure **Diagnostic Settings** on each PaaS resource targeting both `law-sec` and the immutable Storage Account.
- C. Configure a Data Collection Rule (DCR) for `Perf` counters on Key Vault.
- D. Use Network Watcher Packet Capture on Key Vault.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Diagnostic Settings** collect **Platform/Resource Logs & Metrics** directly from Azure PaaS services (`Key Vault`, `SQL DB`, `NSG`, `App Service`, `Activity Log`) and route them simultaneously to Log Analytics, Storage Account, and/or Event Hubs. **AMA + DCR** is for **Guest OS telemetry** on VMs/Arc servers!
- **Why Distractors Fail:**
  - *A, C, D:* You cannot install VM agents, DCRs, or Packet Capture extensions onto PaaS Key Vaults.

</details>

---

### Question 6 — Hotspot: KQL Query & Metric/Log Alert Parameters
Complete this KQL query to find the **average CPU utilization (`% Processor Time`) per VM in 5-minute buckets** over the last 1 hour from Azure Monitor Agent `Perf` data, and configure a **Stateful Log Search Alert**:

```kql
Perf
| where TimeGenerated > [ Dropdown 1 ]
| where ObjectName == "Processor" and CounterName == "% Processor Time"
| [ Dropdown 2 ] AvgCPU = avg(CounterValue) by Computer, [ Dropdown 3 ](TimeGenerated, 5m)
| where AvgCPU > 90
```

- **Dropdown 1:** `ago(1h)` | `now(-1h)` | `last(1h)`
- **Dropdown 2:** `project` | `summarize` | `extend`
- **Dropdown 3:** `bin` | `group` | `window`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `ago(1h)` (standard KQL relative time helper)
  - **Dropdown 2:** `summarize` (aggregates `avg(CounterValue)` by dimensions)
  - **Dropdown 3:** `bin` (`bin(TimeGenerated, 5m)` rounds timestamps into 5-minute time buckets!)

</details>

---

### Question 7 — Multiple Select (Azure Monitor Metrics vs. Log Analytics Retention)
An auditor asks how long Azure Monitor stores **native Platform Metrics** by default versus **Log Analytics Workspace** table data. Which **two** statements are **true**? (Choose two.)

- A. **Azure Monitor Platform Metrics** (numerical time-series) are retained for **93 days** by default (with Guest OS metrics in Log Analytics following workspace retention).
- B. **Log Analytics Workspaces** retain `Analytics` table data for **30 days** by default (90 days for Microsoft Sentinel), configurable up to **730 days** interactive + up to **12 years** total in **Long-term Archive** tier.
- C. Native Platform Metrics are deleted after 24 hours unless you pay extra.
- D. Log Analytics Workspaces store data permanently forever for free.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Standard Azure Monitor **Platform Metrics = 93 days** (**A**); **Log Analytics = 30 days default** (90 if Sentinel enabled), configurable up to **730 days** interactive and **12 years** archived (**B**).
- **Why Distractors Fail:**
  - *C, D:* Metrics last 93 days (not 24 hours), and Log Analytics retention beyond 30 days incurs per-GB retention/archive billing.

</details>

---

### Question 8 — Single Choice (Recovery Services Vault vs. Backup Vault)
You need to configure centralized backup for **two** very different resources:
1. 25 **Azure Virtual Machines** (`Azure Backup`)
2. 4 **Azure PostgreSQL Flexible Servers** and **Azure Managed Disks** (`Disk Backup`)

Which Azure vault type(s) must you deploy?

- A. One **Recovery Services Vault** covers all three natively.
- B. A **Recovery Services Vault** for the **Azure VMs**, and a **`Backup Vault`** (`Microsoft.DataProtection/backupVaults`) for **Azure Disks & PostgreSQL Flexible Server**!
- C. An **Azure Key Vault** for PostgreSQL backups.
- D. One **Backup Vault** handles Azure VMs and SQL in VM.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Classic AZ-104 vault distinction! **Recovery Services Vault** protects **Azure VMs, SQL/SAP HANA in VMs, Azure Files, and MARS**. The newer **Backup Vault** (`DataProtection`) protects **Azure Managed Disks, Azure Blobs, PostgreSQL Flexible Server, and AKS**!
- **Why Distractors Fail:**
  - *A, C, D:* You cannot back up Azure Managed Disks/PostgreSQL into a Recovery Services Vault, nor back up Azure VMs into a Backup Vault, and Key Vault stores secrets/keys, not database backups.

</details>

---

### Question 9 — Build List / Sequence Ordering (Azure Site Recovery Test Failover)
Before annual DR audit sign-off, you must run a **non-disruptive Test Failover** for a replicated VM `vm-erp` in **Azure Site Recovery** from `East US` to `West US`. Place the **4 steps** in exact order (leaving distractors out):

**Pool:**
1. Create an **isolated test Virtual Network** (`vnet-asr-test`) in `West US` (not peered to production `West US` or `East US` VNets) so the test VM causes no IP/DNS collisions.
2. In the West US Recovery Services Vault → **Replicated items** → `vm-erp` → click **Test Failover**, choose the latest **Recovery Point**, and select `vnet-asr-test`.
3. Connect to the test-failed-over VM in `vnet-asr-test` and validate that the ERP app boots and passes smoke tests.
4. Click **Cleanup test failover** (mandatory step to delete the test VM/disks and clear test state).
5. *(Distractor)* Click **Commit** and **Re-protect** immediately during a Test Failover.
6. *(Distractor)* Delete `vm-erp` in `East US` before starting Test Failover.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Distractors Fail:** *Commit / Re-protect* belong to an **actual planned/unplanned failover**, not a Test Failover (`Cleanup test failover` closes a Test Failover), and Test Failover never stops or deletes the live source VM in `East US`!

</details>

---

### Question 10 — Single Choice (Dynamic Thresholds vs. Static Metric Alerts)
An e-commerce app experiences predictable **10x traffic spikes every Monday morning** and near-zero traffic at `03:00` AM. A static alert `Requests > 5000` misses anomalies at `03:00` AM (when 1,000 failed requests is catastrophic) while firing false alarms every Monday morning. Which Azure Monitor Alert threshold type solves this?

- A. Static Threshold with 1-minute evaluation frequency
- B. **Dynamic Thresholds** (Machine-learning-trained baseline sensitive to daily/weekly seasonality with High/Medium/Low sensitivity)
- C. Activity Log Alert on `Microsoft.Compute/virtualMachines/write`
- D. Resource Health Alert

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Dynamic Thresholds**
- **Why Correct:** **Dynamic Thresholds** analyze historical metric patterns (hourly/daily/weekly seasonality) and dynamically adjust upper/lower bands so Monday peaks don't false-alarm while `03:00` AM anomalies trigger immediately.
- **Why Distractors Fail:**
  - *A:* Static thresholds cannot adapt to seasonal baselines.
  - *C, D:* Activity Log and Resource Health alerts don't evaluate time-series request telemetry.

</details>

---

### Question 11 — Hotspot: Azure Backup Instant Restore & Cross-Region Restore (CRR)
Complete these Azure Backup architectural facts:

1. When an Azure VM backup runs using a **Standard** or **Enhanced** policy, recovery snapshots remain locally in the VM's resource group for **2–5 days** (configurable `1–5` days, or up to `30` days on Enhanced) for rapid recovery without vault download. What is this feature called?
   `[ Instant Restore | Cross-Region Restore | Soft Delete ]`
2. You need to restore an Azure VM from the **paired secondary region** (`West US`) *even when the primary region (`East US`) is NOT offline* (e.g., for DR drills). What must be enabled on the Recovery Services Vault?
   `[ LRS Redundancy | Cross-Region Restore (CRR) with GRS/RA-GRS | ZRS Redundancy ]`
3. Once **Cross-Region Restore (CRR)** is enabled on a GRS Recovery Services Vault, can you switch the vault's redundancy back to `LRS` later?
   `[ No — enabling CRR is irreversible (cannot revert GRS → LRS) | Yes — anytime ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Instant Restore**
  2. **Cross-Region Restore (CRR) with GRS/RA-GRS**
  3. **No — enabling CRR is irreversible (cannot revert GRS → LRS)** *(Brutal AZ-104 exam trap! Enabling Cross-Region Restore permanently locks the vault into GRS/CRR!)*

</details>

---

### Question 12 — Multiple Select (Data Collection Rules [DCR] & Managed Identity Permissions)
You deploy **Azure Monitor Agent (AMA)** via Azure Policy across 50 VMs inside `rg-prod`. The VMs must authenticate securely when writing logs to Log Analytics `law-prod` without legacy workspace keys. Which **two** requirements are mandatory for AMA + DCRs? (Choose two.)

- A. Each VM must have a **System-Assigned (or User-Assigned) Managed Identity** enabled so AMA can authenticate to Azure Monitor Ingestion.
- B. A **Data Collection Rule (DCR)** must be explicitly **associated** with the target VMs (a DCR sitting unassociated collects nothing!).
- C. You must paste the legacy Workspace Primary Key into `/etc/opt/microsoft/omsagent/`.
- D. Every VM must have a Public IP address attached to its NIC.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Unlike the deprecated MMA/OMS agent that used static Workspace Keys (**C**), **AMA uses Managed Identity** (**A**) and only streams logs defined in an **associated DCR** (**B**).
- **Why Distractors Fail:**
  - *C:* `omsagent` / Workspace keys apply to the deprecated legacy MMA agent.
  - *D:* AMA can report via private links (AMPLS) or NAT/outbound without per-VM Public IPs.

</details>

---

### Question 13 — Drag-and-Drop Matching (Backup Tools & VM Insights)
Match each monitoring or backup requirement to the exact Azure tool.

**Options:** `MARS Agent` | `Azure Backup Server (MABS)` | `VM Insights` | `Application Insights` | `Activity Log Alert`

| Requirement | Correct Match |
| :--- | :--- |
| 1. Back up **files, folders, and System State** directly from an on-premises Windows 11/Server machine to Azure with **no local Hyper-V/VMware server** needed. | *(Match)* |
| 2. Back up **on-premises VMware VMs and Hyper-V SQL databases** to local disk first and then replicate to Azure. | *(Match)* |
| 3. Visualize CPU/memory/disk IOPS **AND live TCP network process-dependency maps** across a cluster of Azure VMs inside Azure Monitor. | *(Match)* |
| 4. Send an immediate alert email whenever anyone deletes an Azure Key Vault or Network Security Group in the subscription. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **MARS Agent** (Microsoft Azure Recovery Services agent — lightweight file/folder/system state only)
  2. **Azure Backup Server (MABS)** (supports application-aware Hyper-V/VMware/SQL/Exchange + local disk cache)
  3. **VM Insights** (provides Performance charts + Service Map TCP dependency visualization via AMA + Dependency Agent)
  4. **Activity Log Alert** (triggers on ARM control-plane `write`/`delete` events)

</details>

---

### Question 14 — Single Choice (Azure Site Recovery: Planned vs. Unplanned Failover & Re-Protect)
West US suffered a real outage, so you executed an **Unplanned Failover** of `vm-web` from `East US` to `West US` via Azure Site Recovery, and verified `vm-web` is now running healthy in `West US`. Three hours later, `East US` recovers. What are the exact **next two steps** in ASR before you can fail `vm-web` back to `East US`?

- A. **Commit** the failover in `West US` → **Re-protect** `vm-web` (reversing replication `West US → East US`) → then run **Planned Failover** back to `East US`.
- B. Immediately click **Delete Replicated Item** and recreate `vm-web` in `East US` manually.
- C. Click **Test Failover** in `East US`.
- D. Do nothing; ASR automatically moves `vm-web` back to `East US` as soon as `East US` recovers.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** ASR failover lifecycle is strictly **`Failover → Commit → Re-protect (reverse replication) → Failback (Planned Failover back to primary) → Commit → Re-protect`**! You cannot fail back until you **Commit** and **Re-protect** in the reverse direction.
- **Why Distractors Fail:**
  - *B, C, D:* ASR never auto-fails back without admin action, and deleting replication loses reverse delta sync.

</details>

---

### Question 15 — Single Choice (Stateful vs. Stateless Activity Log & Log Search Alerts)
You configure an **Activity Log Alert** to notify SecOps whenever a storage account key is regenerated (`Microsoft.Storage/storageAccounts/listKeys/action` or `regenerateKey/action`). Why does the Activity Log Alert portal form **NOT** allow you to configure an *Auto-resolve* / *Stateful* threshold window?

- A. Activity Log Alerts are stateless by design—they fire immediately when a matching control-plane event occurs and do not automatically resolve on a schedule (unlike Metric/Stateful Log alerts).
- B. Activity Log Alerts only run once per month.
- C. You must pay for Sentinel P2 to fire Activity Log Alerts.
- D. Activity Log Alerts only monitor guest OS Windows Event IDs.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Activity Log Alerts** and **Service Health Alerts** are **stateless** event triggers (no resolved state/evaluation frequency slider). Metric Alerts and Stateful Log Search Alerts evaluate conditions periodically and auto-resolve when the metric drops back below threshold.
- **Why Distractors Fail:**
  - *B, C, D:* Activity Log Alerts are near-real-time, free/standard Azure Monitor features for ARM control-plane events (not guest OS events).

</details>

---

### Question 16 — Hotspot: Azure Monitor Insights Trio (VM Insights, Storage Insights & Network Insights)
An AZ-104 administrator enables **Azure Monitor Insights** across compute, storage, and networking. Complete the technical architecture below:

```text
1. Agent Combination Required to Render Live Process-to-Process TCP Connection Topology in **VM Insights Map** Feature: [ Azure Monitor Agent (AMA) + Dependency Agent extension (with Data Collection Rule enabling Map) / Legacy Log Analytics MMA agent alone without Dependency Agent / Azure Network Watcher Packet Capture agent ]
2. Diagnostic Capability Delivered Out-of-the-Box by **Azure Monitor Storage Insights** Without Writing Custom KQL First: [ Unified multi-account workbook showing capacity, availability, transaction volume, and end-to-end vs. server latency (`SuccessE2ELatency` vs. `SuccessServerLatency`) / Automatic ransomware rollback of deleted blobs / Block-level BitLocker encryption ]
3. Primary Advantage of **Azure Monitor Network Insights**: [ Zero-config visual topology, health, metrics, and connectivity dependency view across all deployed network resources (Gateways, Firewalls, Load Balancers, NVAs, Private Endpoints) / Replaces ExpressRoute BGP routers / Modifies NSG rules automatically ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`Azure Monitor Agent (AMA) + Dependency Agent extension (with Data Collection Rule enabling Map)`** *(Performance guest counters require AMA + VM Insights DCR; the **Map** TCP process/port dependency graph additionally requires the **Dependency Agent** VM extension!)*
  2. **`Unified multi-account workbook showing capacity, availability, transaction volume, and end-to-end vs. server latency (SuccessE2ELatency vs. SuccessServerLatency)`** *(Tip: High `SuccessE2ELatency` with low `SuccessServerLatency` proves the bottleneck is **client/network transit**, NOT Azure Storage backend throttling!)*
  3. **`Zero-config visual topology, health, metrics, and connectivity dependency view across all deployed network resources`**

</details>

---

### Question 17 — Single Choice (Network Watcher Connection Monitor via AMA)
You need continuous, synthetic 30-second **TCP port `1433` and HTTP `200 OK` reachability, round-trip latency, and hop-by-hop packet-loss monitoring** between **on-premises Windows/Linux servers** in Chicago and **Azure VMs** across `East US` and `West US`, firing an Azure Monitor alert whenever packet loss exceeds 2%. Which unified tool should you deploy?

- A. **Azure Network Watcher Connection Monitor** (using the **Network Watcher Extension** on Azure VMs and **Azure Arc + AMA / Network Watcher extension** on on-premises machines, storing results in a Log Analytics Workspace).
- B. Network Watcher `IP Flow Verify` scheduled via a Windows Task Scheduler batch file.
- C. Application Insights Classic URL Ping Test (which can probe private `10.x.x.x` TCP `1433` SQL ports inside isolated VNets).
- D. Azure Advisor Performance blade.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Unified **Connection Monitor** (replacing legacy classic Connection Monitor and Network Performance Monitor [NPM]) monitors continuous synthetic **ICMP, TCP, and HTTP(S)** connectivity, latency, and hop topology across **Azure VMs, Scale Sets, and Arc-enabled on-premises hosts**!
- **Why Distractors Fail:**
  - *B:* `IP Flow Verify` is an on-demand NSG rule simulator, not continuous latency/loss synthetic probing.
  - *C:* Public Application Insights availability PoPs **cannot** probe private RFC1918 SQL `1433` endpoints inside isolated VNets.

</details>

---

### Question 18 — Drag-and-Drop Matching (Azure Backup Agent & Architecture Matrix)
Match each backup scenario to the exact **Azure Backup** deployment method.

| Backup Scenario | Azure Backup Method |
| :--- | :--- |
| 1. Take application-consistent daily backups of an Azure IaaS Windows/Linux VM directly from host storage snapshots without deploying an on-premises backup server. | `[ Method A ]` |
| 2. Back up specific `D:\Accounting` folders and System State directly from a standalone on-premises Windows Server 2022 branch server to a Recovery Services Vault (up to **3 times per day**, files/folders only—not application-aware for SQL/Exchange). | `[ Method B ]` |
| 3. Provide **application-aware granular recovery** for on-premises **SQL Server databases, Hyper-V VMs, VMware VMs, and SharePoint** using a free Microsoft-provided local disk-cache backup server (D2D2C) without System Center licenses. | `[ Method C ]` |
| 4. Manage vaulted/operational backups for **Azure Blobs, Azure Disks, and Azure Database for PostgreSQL Flexible Server** using modern RBAC/Managed Identity integration. | `[ Method D ]` |

*Choices:* `Azure VM Backup Extension (VMSnapshot)` | `MARS Agent (Microsoft Azure Recovery Services)` | `MABS (Microsoft Azure Backup Server)` | `Azure Backup Vault`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Azure VM Backup Extension (VMSnapshot)`** *(Uses VSS on Windows / `fsfreeze` pre/post scripts on Linux into Recovery Services Vault.)*
  - **2 → `MARS Agent (Microsoft Azure Recovery Services)`** *(Direct-to-vault Windows-only file/folder & System State agent, max 3 schedules/day, **no** Linux and **no** app-aware SQL/Exchange DB backup!)*
  - **3 → `MABS (Microsoft Azure Backup Server)`** *(Local staging disk D2D + cloud vault D2D2C; supports Linux/VMware/Hyper-V/SQL/Exchange/SharePoint without requiring paid System Center DPM licenses, though MABS omits tape backup.)*
  - **4 → `Azure Backup Vault`** *(Modern vault entity distinct from Recovery Services Vault, required for Azure Disks, Blob Backup, AKS Backup, and PostgreSQL Flexible Server!)*

</details>

---

### Question 19 — Single Choice (Configuring & Interpreting Azure Backup Reports and Alerts)
A compliance auditor requires centralized historical **Backup Reports** across **18 Recovery Services Vaults and 6 Backup Vaults** spanning 4 subscriptions and multiple regions, plus **centralized alert notifications** via existing Azure Monitor **Action Groups** whenever any backup job fails or backup soft-delete settings are tampered with. How must you configure this?

- A. Configure **Diagnostic Settings** on every vault to send **`AddonAzureBackupJobs` / `CoreAzureBackup` (`AzureDiagnostics` or Resource-Specific tables)** to a central **Log Analytics Workspace** (queried by **Backup Reports** Azure Monitor Workbooks), AND enable **Built-in Azure Monitor Alerts for Azure Backup** routed to Action Groups.
- B. Rely exclusively on per-vault Classic Backup Alerts (which natively aggregate across 24 vaults in one KQL workbook without Log Analytics).
- C. Enable Storage Insights on `stdiag01`; Recovery Services Vaults cannot stream logs to Log Analytics in different regions.
- D. Export each vault's `.bkp` catalog manually every Friday via `WAImportExport`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Directly tests AZ-104 Domain 5's explicit objective *"Configure and interpret reports and alerts for backups"*:
  1. **Backup Reports** workbooks query vault diagnostic data streamed into a **Log Analytics Workspace** (and unlike the vault-to-VM backup placement rule, a vault's Diagnostic Settings **CAN** stream to a Log Analytics Workspace in **any region**!).
  2. **Azure Monitor Alerts for Backup** replace legacy per-vault classic email notifications, unifying job-failure and security alerts (such as disabling soft delete) across subscriptions via **Action Groups**.

</details>

---

### Question 20 — Single Choice (Ransomware Hardening: Immutable Vaults, Soft Delete & Multi-User Authorization [Resource Guard])
An attacker compromises an administrator account holding **`Owner`** on Subscription `sub-prod` and attempts to destroy all VM backups in Recovery Services Vault `rsv-prod` before encrypting the live VMs. Which combination of **Azure Backup security features** prevents **even a compromised Subscription `Owner`** from purging recovery points or lowering backup retention?

- A. Lock **Soft Delete** to *Always On* (minimum 14 days, extendable up to 180 days), lock **Vault Immutability (WORM)**, AND enable **Multi-User Authorization (MUA)** backed by a **Resource Guard** deployed in a **separate security subscription or separate Microsoft Entra tenant** where the `sub-prod` `Owner` does NOT have `Contributor`/`Backup MUA Admin` rights on the Resource Guard.
- B. Place a `CanNotDelete` resource lock on `rsv-prod` inside `sub-prod` (an `Owner` on `sub-prod` can never delete a lock in `sub-prod`).
- C. Set the backup schedule to 3 times per day using Enhanced Policy.
- D. Move `rsv-prod` into a different Resource Group in `sub-prod`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Why does *B* fail against a compromised Subscription `Owner`? Because a Subscription `Owner` has `Microsoft.Authorization/locks/delete` inside `sub-prod` and can delete a local lock in 2 seconds! In contrast:
  - **Locked Vault Immutability + Always-On Soft Delete** make recovery points irreversible during their retention period, and
  - **Multi-User Authorization (MUA) via Resource Guard** placed in an **isolated subscription or separate Entra tenant** requires explicit cross-subscription/cross-tenant RBAC authorization on the `Resource Guard` resource before critical destructive operations (stopping protection with delete-data, modifying policies to shorten retention, disabling MUA) are allowed by ARM!

</details>

---

### Question 21 — Build List / Sequence Ordering (Azure Site Recovery [ASR] Multi-Tier Recovery Plan Execution)
You replicate a 3-tier e-commerce application (`vm-sql-db`, `vm-mid-api`, `vm-web-fe`) from `East US` to `West US` using **Azure Site Recovery (ASR)**. During regional failover, the database tier must finish booting first, then an **Azure Automation Runbook** must update connection strings and attach a Public Load Balancer in `West US` before the API and Web tiers boot. Place the **4 Recovery Plan groups/actions** in exact ASR configuration sequence:

**Candidate Steps:**
1. Create an ASR **Recovery Plan** placing `vm-sql-db` in **Group 1**, `vm-mid-api` in **Group 2**, and `vm-web-fe` in **Group 3** (since VMs within the same group fail over in parallel, while numbered groups execute strictly sequentially!).
2. Insert a **Post-Action** script step (calling the Azure Automation Runbook) on **Group 1** (or Pre-Action on Group 2) to update connection strings / Public IP / Load Balancer bindings once `vm-sql-db` is online.
3. Run a non-disruptive **Test Failover** into an **isolated DR test VNet** in `West US` to validate end-to-end 3-tier boot order and Runbook execution without impacting live `East US` production, then click **Cleanup test failover**.
4. During an actual `East US` outage, execute **Failover → Commit**, and once validated, run **Re-protect** in `West US` so changes replicate back toward `East US` for eventual failback.
5. *(Distractor)* Place all three VMs into Group 1 so they boot simultaneously in random order.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Correct:** Tests complete end-to-end ASR mastery:
  - **Recovery Plans** sequence multi-tier boot order: **Groups run sequentially (`Group 1 → Group 2 → Group 3`)**, while VMs inside the same group start concurrently.
  - **Azure Automation Runbooks** or manual pause steps attach as pre/post group steps.
  - **Test Failover** MUST always target an **isolated non-production VNet** (never a VNet peered back to prod with overlapping IPs!) followed by **Cleanup test failover**.
  - After live **Failover + Commit**, replication stops until you explicitly execute **Re-protect**!

</details>

---

### Question 22 — Single Choice (Log Analytics Table Plans: Analytics vs. Basic vs. Auxiliary & Retention)
A Kubernetes platform team ingests 2 TB/day of verbose Envoy container access logs into a **Log Analytics Workspace**. Those verbose logs are **never** used in scheduled Azure Monitor Alert Rules or multi-table dashboards—they are queried strictly ad-hoc once a month during forensic incident investigations, and must be archived cheaply for **7 years** for regulatory compliance. How should that specific table be configured in Log Analytics to minimize ingestion and storage costs?

- A. Set that specific table's plan to **`Basic` (or `Auxiliary`) Logs** for low-cost ingestion (accepting single-table ad-hoc KQL constraints and no scheduled alerting), and configure **Long-Term Retention (Archive)** up to **12 years** (setting total retention to `2555` days / 7 years).
- B. Keep the table on the full `Analytics` plan and set a Workspace **Daily Cap** of `1 GB` (which drops 99.95% of all security and production logs across the entire workspace after 1 GB!).
- C. Store 7 years of logs inside **Azure Monitor Metrics** (93-day fixed retention).
- D. Stream the logs to the **Azure Activity Log** (fixed 90-day control-plane log).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. Log Analytics supports per-table plans: **`Analytics`** (full KQL, alerts, dashboards, 31/90 days free interactive retention, extendable interactive up to 2 years) vs. **`Basic` / `Auxiliary` Logs** (dramatically lower `/GB` ingestion cost for high-volume verbose debugging logs that **do not need Alert Rules**).
  2. Total table retention (Interactive + low-cost **Long-Term Archive** restored via Search Jobs) scales up to **12 years (4,383 days)**!

</details>

---

### Question 23 — Multiple Select (Action Groups: Rate Limiting, Secure Webhooks & Alert Processing Rules)
Which **two** statements accurately describe **Action Groups** and **Alert Processing Rules** in Azure Monitor? (Choose two.)

- A. An **Action Group** automatically enforces SMS/Voice/Email **rate limiting** (e.g., max 1 SMS every 5 minutes per phone number) to prevent notification storms, and supports **Secure Webhook** actions authenticating outbound HTTP POST payloads with a **Microsoft Entra ID OAuth bearer token**.
- B. **Alert Processing Rules** (formerly Action Rules) modify **fired alerts** *after* an alert rule triggers—allowing you to either **suppress** notifications during a planned Sunday 02:00–04:00 maintenance window or dynamically **add Action Groups** across an entire Resource Group/Subscription without editing 200 individual alert rules, while still logging the fired alert record in Azure Monitor!
- C. Suppressing an alert via an Alert Processing Rule prevents the alert rule from evaluating metrics and hides the alert from the Azure Portal Alerts history blade.
- D. A single Alert Rule can invoke at most one Action Group, and an Action Group cannot live in a different region (`Global`) from the monitored VM.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:**
  - **A:** Built-in SMS/Voice/Email throttling + Entra-authenticated **Secure Webhooks** are core Action Group capabilities.
  - **B (vs. C):** Crucial AZ-104 distinction! An **Alert Processing Rule** with `Suppress notifications` **still evaluates the alert condition and writes the fired alert instance into the Alerts dashboard** (tagged as suppressed)—it simply suppresses firing the outbound Action Group notifications!
  - *D is false:* An Alert Rule can invoke **multiple** Action Groups, and Action Groups are normally `Global` (or regional for data residency).

</details>

---

### Question 24 — Single Choice (Activity Log 90-Day Limit & Export Destinations)
Where are ARM control-plane operations (such as *who deleted NIC `nic-01` 140 days ago*) stored by default, why would querying the default **Azure Activity Log** portal blade fail at day 140, and what are the **three supported Diagnostic Settings destinations** to retain Activity Logs beyond 90 days?

- A. The Azure Activity Log retains events for **90 days** for free by default; to retain events longer (or forward to SIEMs), configure **Subscription-level Diagnostic Settings** (`Export Activity Logs`) targeting **1) a Log Analytics Workspace**, **2) an Azure Storage Account**, and/or **3) Azure Event Hubs**.
- B. The Azure Activity Log retains events for 365 days by default and requires deploying the Azure Monitor Agent (AMA) onto the Subscription object.
- C. Activity Logs capture inside-VM Windows Security Event ID `4625` failed RDP logins and retain them for 7 years automatically.
- D. Activity Logs can only be exported via `AzCopy` from `$logs` container.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  - **Azure Activity Log** = subscription control-plane audit log (**90 days** default retention—free!).
  - **AMA / DCR** = guest OS inside-VM logs (Event ID `4625` / `syslog`)—never subscription Activity Logs!
  - **Diagnostic Settings** (`Log Analytics Workspace`, `Storage Account`, `Event Hubs` + Partner Integrations) export Activity Logs for long-term retention and SIEM streaming.

</details>

---

### Question 25 — Single Choice (File-Level Item Recovery `iSCSI` Mount vs. Disk/VM Restore in Azure Backup)
A finance director accidentally deleted three `.xlsx` spreadsheets from `E:\Reports` on a live 4-TB production Windows VM `vm-fin-01` 6 hours ago. You must recover **only those three `.xlsx` files within 5 minutes** without rebooting `vm-fin-01`, without restoring a full 4-TB replacement VM, and without overwriting other files modified on `E:\` in the past 6 hours. Which **Azure Backup** capability accomplishes this?

- A. Use **File Recovery** (`Item-level recovery`) on `vm-fin-01`'s recovery point in the Recovery Services Vault—downloading and running the time-limited, password-protected **executable Python/PowerShell `iSCSI` mount script** directly on `vm-fin-01` (or a compatible recovery machine) to mount the recovery point volumes locally as read-only drive letters, copy the 3 `.xlsx` files, and click **Unmount disks**.
- B. Run **Replace existing** VM restore on `vm-fin-01` (which overwrites the entire 4-TB disk back to 6 hours ago and reboots the server).
- C. Enable **Cross-Region Restore (CRR)** to `West US` (which spins up a full 4-TB VM in the paired region over 45+ minutes).
- D. Query `Heartbeat` in Log Analytics KQL to reconstruct binary `.xlsx` file contents.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Azure Backup File Recovery (ILR)** generates a short-lived (12-hour) authenticated `iSCSI` connection script that mounts the vaulted/instant-restore recovery-point disks directly as local drive volumes in seconds—allowing surgical drag-and-drop copy of individual files without provisioning a 4-TB VM or rolling back live production writes! *(Note: for **ADE [BitLocker/DM-Crypt] encrypted VMs**, Item-Level File Recovery is **unsupported**—encrypted VMs require Disk/New-VM restore!)*

</details>


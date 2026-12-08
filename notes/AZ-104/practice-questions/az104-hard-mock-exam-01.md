# AZ-104 Brutal Exam-Pattern Mock Bank 01 (35 Questions)

- **Certification:** AZ-104 — Microsoft Azure Administrator Associate
- **Difficulty:** Brutal / Production Troubleshooting & Edge-Case Precision
- **Domain Distribution (35 Questions Total):**
  - **D1 — Manage Azure identities & governance (20–25%):** 8 questions
  - **D2 — Implement & manage storage (15–20%):** 6 questions
  - **D3 — Deploy & manage compute (20–25%):** 8 questions
  - **D4 — Implement & manage virtual networking (15–20%):** 7 questions
  - **D5 — Monitor & maintain Azure resources (10–15%):** 6 questions
- **Exam Rules Simulation:** **100-minute** target pace, **Open-book (Microsoft Learn only — ≤ 60s per lookup)**, **700/1000** passing score, irreversible **Case Study** & **Yes/No Series**.

---

## Section A: Enterprise Case Study — Contoso FinTech Hybrid Migration (Q1–Q6)

> **Navigation Lock Notice:** In the live AZ-104 exam, once you leave a Case Study section, you **cannot return** to review or change your answers. Read each requirement carefully against the Existing Environment tables.

### Case Study Tabs

#### Overview
Contoso FinTech is migrating its core loan-processing platform from an on-premises datacenter in Frankfurt to **West Europe** and **North Europe**. The platform requires strict network isolation, least-privilege administration, zero downtime for web frontends, and automated disaster recovery.

#### Existing Environment

| Resource | Subscription | Region | Resource Group | Configuration / SKU / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `vnet-hub` | `sub-connectivity` | West Europe | `rg-network` | Address space `10.0.0.0/16`; contains `GatewaySubnet`, `AzureFirewallSubnet` |
| `vnet-prod-app` | `sub-prod` | West Europe | `rg-prod-net` | Address space `10.1.0.0/16`; subnets: `snet-web` (`10.1.1.0/24`), `snet-app` (`10.1.2.0/24`), `snet-pe` (`10.1.3.0/24`) |
| `vm-legacy-01` | `sub-prod` | West Europe | `rg-prod-vm` | Standalone `Standard_D4s_v5` VM (not in Availability Set or Zone); attached to `snet-app`; 1 Premium SSD OS disk + 1 Data disk |
| `asp-loan-web` | `sub-prod` | West Europe | `rg-prod-web` | App Service Plan using **`Basic (B2)`** tier; hosts `app-loan-portal` |
| `stcontosodocs` | `sub-prod` | West Europe | `rg-prod-data` | General-purpose v2 Storage Account, **`Standard_LRS`**, Shared Key access **enabled**; hosts `contracts` blob container and `accounting` file share |
| `rsv-westeu` | `sub-prod` | West Europe | `rg-prod-bkp` | Recovery Services Vault in West Europe |

#### Planned Changes & Technical Requirements
1. **Identity & Governance:** Junior admin `adm-ops@contoso.com` must manage **network interfaces and NSGs** in `rg-prod-net` and assign **Reader** access on `rg-prod-data`, but must **not** be able to delete `stcontosodocs` or modify virtual network peerings.
2. **Storage:** `stcontosodocs` must survive an entire **datacenter outage** in West Europe without losing availability, and audit logs older than 90 days must automatically move to Cool, then to Archive after 365 days.
3. **Web Tier:** `app-loan-portal` must support **staging deployment slots** for zero-downtime swap testing and scale out automatically to 5 instances.
4. **Compute SLA:** `vm-legacy-01` must be moved into **Availability Zone 1** and paired with a second VM in **Availability Zone 2** to achieve the `99.99%` VM SLA.
5. **Networking:** Traffic from `snet-app` to `stcontosodocs` must traverse **only a private IP** inside `snet-pe`, with public network access disabled on `stcontosodocs`.
6. **Disaster Recovery:** `vm-legacy-01` must be replicated to **North Europe** using **Azure Site Recovery** for regional failover.

---

### Question 1 — Case Study (D1: Identities & Governance)
To meet **Requirement 1** for `adm-ops@contoso.com` using built-in Azure RBAC roles and Resource Locks with **least privilege**, which configuration should you implement?

- A. Assign `Contributor` on `rg-prod-net` and `Owner` on `rg-prod-data`, and place a `ReadOnly` lock on `stcontosodocs`.
- B. Assign a custom role allowing only `Microsoft.Network/networkInterfaces/*` and `Microsoft.Network/networkSecurityGroups/*` on `rg-prod-net`, assign `User Access Administrator` scoped to `Reader` (via RBAC conditions) or `User Access Administrator` on `rg-prod-data`, and apply a **`CanNotDelete`** lock on `stcontosodocs`.
- C. Assign `Network Contributor` on `rg-prod-net` and `Storage Account Contributor` on `rg-prod-data`.
- D. Assign `Contributor` on `sub-prod` and apply a `CanNotDelete` lock on `rg-prod-net`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** `Network Contributor` includes permissions to modify VNet peerings (`Microsoft.Network/virtualNetworks/virtualNetworkPeerings/*`), violating Requirement 1—so a **custom role** scoped only to NICs and NSGs satisfies least privilege. `User Access Administrator` allows assigning roles (not modifying data/resources), and a **`CanNotDelete` lock** protects `stcontosodocs` from deletion while still letting apps write blobs/files.
- **Why Distractors Fail:**
  - *A:* `ReadOnly` lock on `stcontosodocs` blocks **all data-plane/control-plane writes**, breaking blob uploads and SAS/key operations; `Owner` grants deletion/full control.
  - *C:* `Network Contributor` permits VNet peering changes, and `Storage Account Contributor` cannot assign RBAC roles (`Reader`).
  - *D:* `Contributor` at subscription level grants full VNet peering modification and cannot assign RBAC roles.

</details>

---

### Question 2 — Case Study (D2: Storage)
To meet **Requirement 2** for `stcontosodocs` (surviving an entire datacenter outage in West Europe + automated lifecycle tiering), which two actions must you perform? (Choose two.)

- A. Upgrade `stcontosodocs` redundancy from `Standard_LRS` to **`Standard_ZRS`** (or `Standard_GZRS` via live migration/conversion).
- B. Keep `Standard_LRS` and enable Blob Versioning.
- C. Configure a **Lifecycle Management** policy on `stcontosodocs` with `daysAfterModificationGreaterThan: 90` → `tierToCool` and `365` → `tierToArchive`.
- D. Set the default storage account access tier to `Archive`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, C**
- **Why Correct:** **ZRS / GZRS** synchronously replicates data across **3 Availability Zones** in West Europe so a single datacenter outage leaves the storage account online (**A**). **Lifecycle Management** rules automatically transition block blobs from Hot → Cool (90 days) → Archive (365 days) (**C**).
- **Why Distractors Fail:**
  - *B:* `LRS` resides inside a **single datacenter**; Blob Versioning does not replicate across datacenters.
  - *D:* Storage accounts only have `Hot`, `Cool`, or `Cold` as account-level access tiers—`Archive` is a blob-level tier only.

</details>

---

### Question 3 — Case Study (D3: Compute — App Service)
To meet **Requirement 3** for `app-loan-portal` (staging deployment slots + autoscale), what must you do first on `asp-loan-web`?

- A. Keep `Basic (B2)` and enable *Deployment Slots* via Azure CLI.
- B. Scale **up** `asp-loan-web` to at least **Standard (`S1` or higher)** (or Premium v3).
- C. Scale **out** `asp-loan-web` to 3 `Basic (B2)` instances.
- D. Move `app-loan-portal` into `rg-prod-net`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Scale up `asp-loan-web` to at least Standard (`S1` or higher)**
- **Why Correct:** Looking at `Existing Environment`, `asp-loan-web` is currently **`Basic (B2)`**. Both **Deployment Slots** and **Custom Autoscale** require **Standard tier (`S1`) or higher**—scaling *out* instances on Basic will never unlock slots.
- **Why Distractors Fail:**
  - *A, C:* Basic tier does not support Deployment Slots or metric-based Autoscale regardless of CLI flags or instance count.
  - *D:* Resource Group placement has zero effect on App Service SKU features.

</details>

---

### Question 4 — Case Study (D3: Compute — VM Availability)
To meet **Requirement 4** (`vm-legacy-01` must be in **Availability Zone 1**), which statement is **correct**?

- A. Modify `vm-legacy-01` properties in Azure Portal under *Availability + scaling* and set Zone = `1`.
- B. Delete `vm-legacy-01` (retaining its managed OS disk, data disk, and NIC), create a new VM specifying `--zone 1` using the retained OS disk, and attach the data disk.
- C. Create an Availability Set in `rg-prod-vm` and move `vm-legacy-01` into it using `Update-AzVM`.
- D. Stop (deallocate) `vm-legacy-01`, change its VM size to `Standard_D8s_v5`, and assign Zone = `1`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Existing non-zonal VMs **cannot be assigned to an Availability Zone in-place** after deployment. You must delete the VM (keeping its Managed Disks / snapshot and NIC—note that if the original disk wasn't zonal, you snapshot/copy or create a zonal disk in Zone 1) and recreate the VM targeting `--zone 1`.
- **Why Distractors Fail:**
  - *A, C, D:* Neither Availability Zones nor Availability Sets can be retrofitted onto an existing running/deallocated VM via `Update-AzVM` or resizing.

</details>

---

### Question 5 — Case Study (D4: Virtual Networking — Private Access)
To meet **Requirement 5** (`snet-app` reaches `stcontosodocs` via private IP in `snet-pe` with public access disabled), which combination of resources is required?

- A. Enable a **Service Endpoint** for `Microsoft.Storage` on `snet-app` and disable public network access on `stcontosodocs`.
- B. Create a **Private Endpoint** for `stcontosodocs` (`blob` sub-resource) in `snet-pe`, disable public access on `stcontosodocs`, and link a **Private DNS Zone** (`privatelink.blob.core.windows.net`) to `vnet-prod-app`.
- C. Peer `vnet-prod-app` to Microsoft's global storage backbone and add a UDR to `0.0.0.0/0` → `VirtualNetworkGateway`.
- D. Create an Application Gateway in `snet-pe` pointing to `stcontosodocs.blob.core.windows.net`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Only a **Private Endpoint** assigns a private IP inside `snet-pe`, works with **Public network access = Disabled**, and resolves `stcontosodocs.blob.core.windows.net` to the private IP via **`privatelink.blob.core.windows.net`** linked to `vnet-prod-app`.
- **Why Distractors Fail:**
  - *A:* **Service Endpoints** still route to the storage account's **public IP** over Azure backbone—they do **not** create a private IP in `snet-pe`, and disabling public access/firewall improperly breaks non-PE traffic if configured as PE-only.
  - *C, D:* You cannot peer directly to Azure Storage's public backbone, and Application Gateway doesn't assign a Private Endpoint IP to a storage account.

</details>

---

### Question 6 — Case Study (D5: Monitor & Maintain — Site Recovery)
To meet **Requirement 6** (replicate `vm-legacy-01` from West Europe to **North Europe** using Azure Site Recovery), what must you do regarding the Recovery Services Vault?

- A. Use the existing `rsv-westeu` vault in West Europe because Site Recovery vaults must reside in the **source** region.
- B. Create a **new** Recovery Services Vault in **North Europe** (or another non-source region) because Site Recovery for Azure VMs requires the vault to be in the **target** region.
- C. Deploy an Azure Backup MARS agent inside `vm-legacy-01` pointing to `rsv-westeu`.
- D. Move `rsv-westeu` into `rg-prod-vm` first.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Azure Backup** requires the Recovery Services Vault in the **same (source)** region as the VM (`rsv-westeu`), whereas **Azure Site Recovery** for Azure-to-Azure replication requires the vault to be in the **target region (North Europe)** so DR failover remains accessible if West Europe goes down!
- **Why Distractors Fail:**
  - *A:* Using `rsv-westeu` (source region) is unsupported for Azure-to-Azure Site Recovery to North Europe.
  - *C:* MARS agent performs file/folder **backup**, not VM-level Site Recovery replication.
  - *D:* Resource Group location doesn't change the vault's Azure region.

</details>

---

## Section B: Irreversible Yes/No Problem-Solution Series (Q7–Q12)

### Series 1 (Q7–Q9): Hub-and-Spoke Transitive Routing (D4: Virtual Networking)
> **Navigation Lock:** You **cannot** return to Q7, Q8, or Q9 once answered.

**Scenario:** You have three Virtual Networks in East US with non-overlapping CIDRs:
- `vnet-hub` (`10.0.0.0/16`) containing an **Azure Firewall** (`10.0.1.4`) in `AzureFirewallSubnet`
- `vnet-spoke1` (`10.1.0.0/16`) containing `vm-1` (`10.1.1.4`)
- `vnet-spoke2` (`10.2.0.0/16`) containing `vm-2` (`10.2.1.4`)

`vnet-spoke1` is peered to `vnet-hub`, and `vnet-spoke2` is peered to `vnet-hub`. Both peerings allow forwarded traffic. Currently, `vm-1` **cannot** reach `vm-2`, and all spoke-to-spoke traffic must be inspected by the Azure Firewall.

---

### Question 7 — Yes/No Series (1 of 3)
**Proposed Solution:** You enable **Use remote gateways** on both spoke peerings and **Allow gateway transit** on both hub peerings (with no Virtual Network Gateway or UDRs deployed).

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Enabling gateway transit without a VPN/ExpressRoute Virtual Network Gateway does nothing, and even with a gateway, traffic wouldn't pass through the **Azure Firewall (`10.0.1.4`)** without **User-Defined Routes (UDRs)**.

</details>

---

### Question 8 — Yes/No Series (2 of 3)
**Proposed Solution:** You create a **Route Table** containing route `10.2.0.0/16 → Next hop: Virtual appliance (10.0.1.4)` linked to `vnet-spoke1`'s workload subnet, and a Route Table containing `10.1.0.0/16 → Next hop: Virtual appliance (10.0.1.4)` linked to `vnet-spoke2`'s workload subnet, plus an Azure Firewall Network Rule allowing traffic between `10.1.0.0/16` and `10.2.0.0/16`.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** VNet peering is **non-transitive**, so spoke-to-spoke traffic requires **UDRs** on both spokes pointing to the **Azure Firewall private IP (`10.0.1.4`)** as `VirtualAppliance`, paired with a Firewall Network Rule permitting the flow (and *Allow forwarded traffic* enabled on the hub peerings, which is already set).

</details>

---

### Question 9 — Yes/No Series (3 of 3)
**Proposed Solution:** Instead of UDRs, you enable **Allow gateway transit** on a direct VNet peering between `vnet-spoke1` and `vnet-spoke2` with no firewall rules.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Direct spoke-to-spoke peering bypasses `vnet-hub` completely, violating the requirement that **all spoke-to-spoke traffic must be inspected by the Azure Firewall**.

</details>

---

### Series 2 (Q10–Q12): Least-Privilege Blob Data Access via Microsoft Entra ID (D1 + D2)
> **Navigation Lock:** You **cannot** return to Q10, Q11, or Q12 once answered.

**Scenario:** Storage account `stauditlogs` has **`AllowSharedKeyAccess = false`** (Shared Key and Account SAS disabled). User `svc-auditor` needs to **read** blobs inside container `2026-reports` only, without being able to delete containers, regenerate keys, or access other containers (`hr-private`).

---

### Question 10 — Yes/No Series (1 of 3)
**Proposed Solution:** You assign `svc-auditor` the **`Storage Account Contributor`** role at the `stauditlogs` storage account scope.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Classic AZ-104 trap! **`Storage Account Contributor`** is a **control-plane** role (manages account properties, keys, networking) and grants **ZERO data-plane read/write permissions** to blobs when Shared Key is disabled!

</details>

---

### Question 11 — Yes/No Series (2 of 3)
**Proposed Solution:** You assign `svc-auditor` the **`Storage Blob Data Reader`** role scoped directly to the **`2026-reports` container**.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** **`Storage Blob Data Reader`** is a **data-plane** RBAC role granting read/list permissions on blobs via Microsoft Entra ID (works even with Shared Key disabled), and scoping it to the **`2026-reports` container** isolates `hr-private` and blocks container deletion.

</details>

---

### Question 12 — Yes/No Series (3 of 3)
**Proposed Solution:** You generate an **Account SAS** token with Read (`r`) and List (`l`) permissions for `svc-auditor` and share the SAS URL.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Two failures: (1) `AllowSharedKeyAccess = false` **disables Account SAS and Service SAS** completely (only **User Delegation SAS** or Entra RBAC works); (2) an Account SAS applies across **all** containers (`hr-private` included), violating container isolation.

</details>

---

## Section C: Standalone Brutal Questions (Q13–Q35)

### Question 13 — Hotspot: Custom RBAC JSON Completion (D1: Identities & Governance)
You need a custom RBAC role at subscription `sub-01` (`11111111-1111-1111-1111-111111111111`) that allows operators to **start and restart VMs** and **read all resource metadata**, while explicitly **forbidding VM deletion** and **reading Storage blob data**. Complete the JSON definition:

```json
{
  "Name": "VM Operator Custom",
  "Actions": [
    "*/read",
    "[ Dropdown 1 ]"
  ],
  "NotActions": [
    "[ Dropdown 2 ]"
  ],
  "DataActions": [],
  "AssignableScopes": [
    "[ Dropdown 3 ]"
  ]
}
```

- **Dropdown 1:** `Microsoft.Compute/*` | `Microsoft.Compute/virtualMachines/start/action, Microsoft.Compute/virtualMachines/restart/action` | `Microsoft.Compute/virtualMachines/write`
- **Dropdown 2:** `Microsoft.Compute/virtualMachines/delete` | `Microsoft.Storage/storageAccounts/blobServices/containers/blobs/read` | `*/write`
- **Dropdown 3:** `/` | `/subscriptions/11111111-1111-1111-1111-111111111111` | `["Microsoft.Compute/virtualMachines"]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `Microsoft.Compute/virtualMachines/start/action` and `Microsoft.Compute/virtualMachines/restart/action`
  - **Dropdown 2:** `Microsoft.Compute/virtualMachines/delete` (or empty since `*` wasn't granted, though explicit `NotActions` prevents accidental inclusion if `virtualMachines/*` were used; crucially, **blob data read** belongs in `DataActions`, NOT `NotActions`!)
  - **Dropdown 3:** `/subscriptions/11111111-1111-1111-1111-111111111111`
- **Rationale:** `Microsoft.Compute/*` would grant VM creation/deletion; leaving `DataActions: []` already excludes blob data reads; and custom roles with `DataActions` or subscription scope must specify `/subscriptions/<id>` (cannot use `/` root scope).

</details>

---

### Question 14 — Single Choice (D1: Identities & Governance)
An Azure Policy initiative assigned at a **Management Group** has effect **`Modify`** to append tag `Environment=Prod` on all resources in `rg-app`. Existing VMs in `rg-app` are missing the tag and show as **Non-compliant**. What must the administrator do so the **existing** VMs receive the tag without redeploying them?

- A. Wait 30 minutes; `Modify` automatically updates existing resources without extra action.
- B. Create a **Remediation Task** for the policy assignment (and ensure the assignment's Managed Identity has `Tag Contributor` or `Contributor` permissions).
- C. Change the policy effect from `Modify` to `Deny`.
- D. Place a `CanNotDelete` lock on `rg-app`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Create a Remediation Task for the policy assignment (and ensure the assignment's Managed Identity has `Tag Contributor`/`Contributor`).**
- **Why Correct:** `DeployIfNotExists` and `Modify` policies apply automatically only to **new/updated** deployments; **existing** non-compliant resources require an explicit **Remediation Task** executed by the policy's Managed Identity.
- **Why Distractors Fail:**
  - *A:* Existing resources are evaluated as non-compliant, not auto-remediated without a Remediation Task.
  - *C:* `Deny` blocks new creations; it never adds tags to existing VMs.
  - *D:* Locks prevent deletion/writes; they don't remediate tags.

</details>

---

### Question 15 — Multiple Select (D1: Identities & Governance)
A global administrator wants to require MFA for users signing in to the Azure Portal, while ensuring an emergency break-glass account is **excluded**, and wants to simulate the policy impact for 14 days before locking anyone out. Which **two** settings should be configured in **Microsoft Entra Conditional Access**? (Choose two.)

- A. Set **Enable policy** to **Report-only** mode for the 14-day evaluation period.
- B. Exclude the break-glass account under **Users → Exclude**.
- C. Set **Session → Sign-in frequency** to `Every time`.
- D. Assign the break-glass account to a **Resource Lock** in `sub-prod`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** **Report-only** mode evaluates Conditional Access sign-in logs without blocking users (**A**), and **Users → Exclude** exempts emergency break-glass accounts (**B**).
- **Why Distractors Fail:**
  - *C:* Sign-in frequency controls token lifetime/re-auth interval, not 14-day non-enforcing simulation.
  - *D:* Azure Resource Locks protect ARM resources, not Entra ID sign-in policies.

</details>

---

### Question 16 — Single Choice (D1: Identities & Governance)
You create an **Administrative Unit (AU)** `au-emea` in Microsoft Entra ID, add 200 EMEA users to it, and assign `User1` the **Helpdesk Administrator** role **scoped to `au-emea`**. Which statement is **true**?

- A. `User1` can reset passwords for all users in the entire Entra tenant.
- B. `User1` can reset passwords **only** for the 200 users inside `au-emea` (provided those users do not hold higher privileged Entra roles).
- C. `User1` automatically gains `Contributor` permissions on Azure subscriptions owned by EMEA users.
- D. Administrative Units cannot be used with role-assignable groups or dynamic user rules.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Administrative Units (AUs)** restrict Entra ID directory roles (like *Helpdesk Administrator* or *User Administrator*) to a specific subset of users/groups/devices.
- **Why Distractors Fail:**
  - *A:* The AU scopes `User1`'s permission down from tenant-wide to `au-emea` only.
  - *C:* Entra ID directory roles do not grant Azure ARM subscription RBAC roles.
  - *D:* Dynamic membership rules for AUs are supported (and role-assignable/scoped patterns exist).

</details>

---

### Question 17 — Build List / Sequence Ordering (D2: Storage — Azure File Sync)
Your company has an on-premises Windows Server `FS01` with 8 TB of files on `D:\Shares` and wants to sync it to Azure Files while freeing local disk space using **Cloud Tiering**. Place the **5 required steps** in the exact order (leave distractors out):

**Pool:**
1. Create an Azure Storage Account and an Azure File Share.
2. Deploy a **Storage Sync Service** in the same Azure region as the storage account.
3. Install the **Azure File Sync agent** on `FS01` and register `FS01` with the Storage Sync Service.
4. Create a **Sync Group** (linking the Azure File Share as the **Cloud Endpoint**).
5. Add `D:\Shares` on `FS01` as a **Server Endpoint** and enable **Cloud Tiering**.
6. *(Distractor)* Create an Azure Site Recovery vault and enable VM replication.
7. *(Distractor)* Convert the Azure File Share to an Archive Blob container.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4 → 5** (or `2 → 1 → 3 → 4 → 5`, with 1 & 2 before 4, and 3 before 5)
- **Exact Exam Order Rationale:**
  1. Create Storage Account + File Share
  2. Deploy **Storage Sync Service**
  3. Install **Azure File Sync agent** on `FS01` & **register** server to Storage Sync Service
  4. Create **Sync Group** (defining the **Cloud Endpoint** = File Share)
  5. Add **Server Endpoint** (`D:\Shares`) with **Cloud Tiering** enabled (free space % policy).
- **Why Distractors Fail:** Site Recovery is for VM DR, and Azure Files does not use Archive Blob containers.

</details>

---

### Question 18 — Drag-and-Drop Matching (D2: Storage Redundancy)
Match each business requirement to the **least expensive** Azure Storage redundancy option that satisfies it. Each option may be used once, more than once, or not at all.

**Options:** `LRS` | `ZRS` | `GRS` | `RA-GRS` | `GZRS`

| Requirement | Correct Match |
| :--- | :--- |
| 1. Dev/test logs that need 3 copies in a single datacenter at the lowest possible cost. | *(Match)* |
| 2. Production blobs that must survive an entire Availability Zone failure in the primary region without regional replication cost. | *(Match)* |
| 3. Compliance backups requiring asynchronous replication to a paired region, with no need to read from the secondary unless Microsoft/customer initiates failover. | *(Match)* |
| 4. An application that reads directly from the secondary region's endpoint during normal operations while writing in the primary region, requiring both zonal and regional protection. | *(Check GZRS vs RA-GRS!)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`LRS`** (3 copies in 1 datacenter, cheapest)
  2. **`ZRS`** (3 copies across 3 AZs in primary region)
  3. **`GRS`** (LRS + async geo-replication to paired region; secondary endpoint readable only after failover)
  4. **`RA-GRS`** *(Note: If both zonal AND secondary read-access are strictly required, **`RA-GZRS`** is needed; between the listed options where RA-GZRS isn't listed, **`RA-GRS`** specifically enables direct read access to the secondary endpoint—always watch for `RA-` prefix when "read directly from secondary region" appears!)*

</details>

---

### Question 19 — Single Choice (D2: Storage — User Delegation SAS & Encryption)
A security audit mandates that SAS tokens for Azure Blob Storage **must never be signed with the Storage Account Key**, must expire after 2 hours, and must be automatically invalidated if the issuing user's Microsoft Entra ID account is disabled. Which SAS type meets all three rules?

- A. Account SAS
- B. Service SAS backed by a Stored Access Policy
- C. **User Delegation SAS**
- D. Anonymous public read access on the container

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. User Delegation SAS**
- **Why Correct:** A **User Delegation SAS** is signed with **Microsoft Entra ID credentials** (not the storage account key) and is scoped to Blob/Data Lake Storage; if the Entra user/identity loses RBAC permissions or is disabled, the SAS immediately stops working.
- **Why Distractors Fail:**
  - *A, B:* Both Account SAS and Service SAS are signed with the **Storage Account Key** (violating the rule and remaining valid even if an Entra user is disabled).
  - *D:* Anonymous access provides zero token expiration or identity control.

</details>

---

### Question 20 — Multiple Select (D2: Storage — Immutable Storage & Soft Delete)
A financial compliance officer requires Blob Storage data in container `sec-filings` to be protected in WORM (Write-Once, Read-Many) state for **7 years**, such that **even a Subscription Owner cannot delete or overwrite** the blobs until the retention period expires. Which **two** settings are required? (Choose two.)

- A. Enable a **Time-based retention policy** (2,555 days) on the container or blob version
- B. **Lock** the time-based retention policy
- C. Enable **Blob soft delete** for 7 days
- D. Set the container access level to `Private`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** An unlocked time-based retention policy can still have its retention shortened or deleted by an administrator; **locking** the policy makes it strictly **WORM immutable** so not even an Owner or Microsoft support can shorten/delete it before expiry.
- **Why Distractors Fail:**
  - *C:* Soft delete only retains deleted blobs for 7–365 days and allows permanent purge by privileged admins.
  - *D:* `Private` only blocks anonymous public access, not authenticated overwrites/deletes.

</details>

---

### Question 21 — Hotspot: PowerShell & CLI Completion (D3: Compute — VM Power States)
Complete the modern **`Az` PowerShell** and **`az` CLI** commands to check a VM's live power state and deallocate it so **compute billing stops**:

1. Retrieve live power state using `Az` PowerShell:
   `Get-AzVM -ResourceGroupName "rg-prod" -Name "vm-api-01" [ Dropdown 1 ]`
2. Deallocate the VM using `Az` PowerShell (stops compute charges):
   `Stop-AzVM -ResourceGroupName "rg-prod" -Name "vm-api-01" [ Dropdown 2 ]`
3. Deallocate the VM using Azure CLI:
   `az vm [ Dropdown 3 ] --resource-group rg-prod --name vm-api-01`

- **Dropdown 1:** `-Status` | `-Verbose` | `-InstanceView`
- **Dropdown 2:** `-Force` | `-StayProvisioned -Force` | `-NoWait`
- **Dropdown 3:** `stop` | `deallocate` | `delete`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `-Status` (returns `Statuses` including `PowerState/running` or `PowerState/deallocated`)
  - **Dropdown 2:** `-Force` (without `-StayProvisioned`, `Stop-AzVM` **deallocates** the VM and stops compute billing; adding `-StayProvisioned` keeps it in `Stopped` state and keeps billing!)
  - **Dropdown 3:** `deallocate` (whereas `az vm stop` leaves the VM provisioned/`Stopped` and **keeps charging compute**!)

</details>

---

### Question 22 — Single Choice (D3: Compute — SQL VM Disk Caching Trap)
You deploy a high-throughput SQL Server 2022 virtual machine on Azure (`Standard_E8s_v5`) with three Premium SSD Managed Disks:
- Disk 0: Operating System
- Disk 1: SQL Server **Data files** (`.mdf`)
- Disk 2: SQL Server **Transaction Log files** (`.ldf`)

To maximize performance and prevent transaction corruption during host events, which host caching settings should you configure?

- A. Data Disk (`ReadWrite`), Log Disk (`ReadOnly`)
- B. Data Disk (`ReadOnly`), Log Disk (`None`)
- C. Data Disk (`None`), Log Disk (`ReadWrite`)
- D. Data Disk (`ReadWrite`), Log Disk (`ReadWrite`)

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Data Disk (`ReadOnly`), Log Disk (`None`)**
- **Why Correct:** Microsoft best practice for SQL Server on Azure VMs: **Data disks = `ReadOnly`** (caches random reads without risking dirty writes) and **Transaction Log disks = `None`** (sequential writes bypass host cache for lowest write latency and durability).
- **Why Distractors Fail:**
  - *A, C, D:* Never enable `ReadWrite` caching on SQL Data or Log disks—a host cache flush failure can corrupt database pages or transaction logs.

</details>

---

### Question 23 — Hotspot: Bicep Template Completion (D3: Compute — IaC Deployment)
Review the Bicep snippet deploying a Storage Account and a Linux VM. Fill in the missing properties so the Storage Account name is globally unique and the VM waits for the NIC:

```bicep
param location string = resourceGroup().location
param vmAdminUser string

resource stg 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'st${[ Dropdown 1 ](resourceGroup().id)}'
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
}

resource vm 'Microsoft.Compute/virtualMachines@2024-03-01' = {
  name: 'vm-app-01'
  location: location
  properties: {
    networkProfile: {
      networkInterfaces: [
        {
          id: [ Dropdown 2 ].id
        }
      ]
    }
    osProfile: {
      computerName: 'vm-app-01'
      adminUsername: vmAdminUser
      linuxConfiguration: {
        disablePasswordAuthentication: [ Dropdown 3 ]
      }
    }
  }
}
```

- **Dropdown 1:** `newGuid` | `uniqueString` | `concat`
- **Dropdown 2:** `nic` *(symbolic resource name)* | `'nic'` *(string)* | `resourceGroup()`
- **Dropdown 3:** `true` (when SSH public key is used) | `false` (when SSH public key is used)

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `uniqueString` (deterministic 13-char alphanumeric hash ideal for globally unique storage account names; `newGuid()` is only allowed in default parameter values, not resource properties, and hyphens would fail storage naming rules!)
  - **Dropdown 2:** `nic` (referencing `nic.id` creates an **implicit `dependsOn`** in Bicep so the VM automatically waits for the NIC!)
  - **Dropdown 3:** `true` (`disablePasswordAuthentication: true` enforces SSH-key-only auth on Linux VMs).

</details>

---

### Question 24 — Single Choice (D3: Compute — VMSS & Container Platforms)
A company has 6 containerized microservices requiring **scale-to-zero on HTTP idle**, event-driven autoscaling from Azure Service Bus queues (KEDA), and **no Kubernetes control-plane/cluster management**. Which Azure compute service should you deploy?

- A. Azure Container Instances (ACI)
- B. Azure Kubernetes Service (AKS)
- C. **Azure Container Apps (ACA)**
- D. Virtual Machine Scale Sets (VMSS) with Uniform orchestration

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. Azure Container Apps (ACA)**
- **Why Correct:** **Azure Container Apps** natively provides serverless containers with **KEDA event-driven autoscaling**, **scale-to-zero**, Dapr/HTTP ingress, and zero Kubernetes control-plane management.
- **Why Distractors Fail:**
  - *A:* **ACI** lacks built-in KEDA autoscaling, ingress revisions, and scale-to-zero HTTP triggers.
  - *B:* **AKS** exposes Kubernetes nodes/cluster upgrades/control-plane operations, violating "no Kubernetes cluster management."
  - *D:* **VMSS** manages OS/VM instances, not serverless containers with scale-to-zero.

</details>

---

### Question 25 — Multiple Select (D3: Compute — App Service VNet Integration vs Private Endpoint)
An App Service `app-billing` needs to **outbound-call** an internal REST API hosted on VM `10.5.2.10` inside `vnet-internal`, **AND** accept **inbound** requests only from `vnet-internal` (blocking all public internet traffic). Which **two** features must you configure on `app-billing`? (Choose two.)

- A. **Regional VNet Integration** (delegated subnet in `vnet-internal`) for outbound calls to `10.5.2.10`
- B. **Private Endpoint** for `app-billing` in `vnet-internal` (with public network access disabled) for inbound isolation
- C. Azure Traffic Manager with Priority routing
- D. App Service Deployment Slots

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** App Service networking is directional! **VNet Integration** handles **outbound** traffic from your App Service *into* the VNet (`10.5.2.10`), while **Private Endpoint** handles **inbound** private traffic *to* your App Service while blocking public internet access.
- **Why Distractors Fail:**
  - *C, D:* Traffic Manager is public DNS routing; Deployment Slots are for staging/swap releases.

</details>

---

### Question 26 — Hotspot: Dual NSG Evaluation Table (D4: Virtual Networking)
`vm-web` (`10.10.1.5`) has `nsg-nic` attached to its NIC and resides in `snet-web` (`10.10.1.0/24`) which has `nsg-subnet` attached. Examine both NSGs:

**`nsg-subnet` Inbound Rules:**
- Priority `100`: Allow TCP `443` from `Any` → `10.10.1.0/24`
- Priority `200`: **Deny** TCP `80` from `Internet` → `10.10.1.0/24`
- Priority `300`: Allow TCP `22` from `198.51.100.10` → `10.10.1.0/24`

**`nsg-nic` Inbound Rules:**
- Priority `100`: **Deny** TCP `443` from `Internet` → `10.10.1.5`
- Priority `150`: Allow TCP `80` from `Any` → `10.10.1.5`
- Priority `200`: Allow TCP `22` from `198.51.100.10` → `10.10.1.5`

Evaluate each inbound connection from **Internet IP `198.51.100.10`** to `vm-web` (`10.10.1.5`):

| Connection | Allowed | Denied |
| :--- | :---: | :---: |
| 1. TCP Port **443** from `198.51.100.10` | ○ | ○ |
| 2. TCP Port **80** from `198.51.100.10` | ○ | ○ |
| 3. TCP Port **22** from `198.51.100.10` | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Denied | 2. Denied | 3. Allowed**
- **Rationale (Crucial AZ-104 Rule):** Inbound traffic is evaluated by **Subnet NSG first**, and **then by NIC NSG**—traffic must be explicitly **allowed by BOTH**!
  1. **Port 443 → Denied:** `nsg-subnet` allows 443 (`100`), **but** `nsg-nic` hits Priority `100` (`Deny 443 from Internet`), dropping the packet!
  2. **Port 80 → Denied:** `nsg-subnet` hits Priority `200` (`Deny 80 from Internet`), dropping the packet before it even reaches `nsg-nic`!
  3. **Port 22 → Allowed:** `nsg-subnet` allows `22` from `198.51.100.10` (`300`), AND `nsg-nic` allows `22` from `198.51.100.10` (`200`). Both allow → **Allowed**.

</details>

---

### Question 27 — Build List / Sequence Ordering (D4: Virtual Networking — Private Endpoint + DNS)
You need a VM in `vnet-app` to resolve `sql-prod-01.database.windows.net` to a private IP inside `snet-pe` (`10.20.3.0/24`) without touching `hosts` files. Place the **4 required steps** in exact order:

**Pool:**
1. Disable public network access on `sql-prod-01` (optional hardening) / target `sqlServer` sub-resource.
2. Create a **Private Endpoint** in `snet-pe` targeting `sql-prod-01`.
3. Create a **Private DNS Zone** named **`privatelink.database.windows.net`**.
4. Create a **Virtual Network Link** connecting `privatelink.database.windows.net` to `vnet-app` and add the `A` record (`sql-prod-01` → Private Endpoint IP) via Private DNS Zone Group.
5. *(Distractor)* Create an **Azure Public DNS Zone** named `database.windows.net`.
6. *(Distractor)* Enable a Service Endpoint for `Microsoft.Sql` on `snet-pe`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **2 → 3 → 4 → 1** *(or `3 → 4 → 2 → 1`; critically: Private Endpoint + Private DNS Zone `privatelink.database.windows.net` + VNet Link to `vnet-app` before testing/disabling public access)*
- **Why Distractors Fail:** Never create a public DNS zone for `database.windows.net`, and Service Endpoints do not use Private Endpoint IPs or `privatelink.*` zones.

</details>

---

### Question 28 — Drag-and-Drop Matching (D4: Network Watcher Troubleshooting Tools)
Match each Azure Network Watcher tool to the troubleshooting task it solves.

**Options:** `IP Flow Verify` | `Next Hop` | `Connection Troubleshoot` | `NSG Flow Logs`

| Troubleshooting Scenario | Correct Match |
| :--- | :--- |
| 1. Immediately check whether an NSG rule is blocking outbound TCP 443 from `vm-app` to `13.69.100.5` and identify the exact blocking rule name. | *(Match)* |
| 2. Determine whether packets from `vm-app` destined for `10.99.0.5` are being routed via a UDR Virtual Appliance, System Route, or dropped (`None`). | *(Match)* |
| 3. Perform an active live TCP probe from `vm-app` to a remote FQDN/port measuring round-trip latency and hop-by-hop reachability. | *(Match)* |
| 4. Record historical metadata (5-tuple: source/dest IP, port, protocol, allow/deny) of all traffic passing through an NSG to a Storage Account for 90-day audit retention. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **IP Flow Verify** (evaluates NSG allow/deny for a specific packet tuple and returns the winning security rule)
  2. **Next Hop** (evaluates effective route tables / UDRs and returns the next hop type & IP)
  3. **Connection Troubleshoot** (live end-to-end TCP/ICMP connectivity & latency check)
  4. **NSG Flow Logs** (continuous logging of allowed/denied flows to Storage / Traffic Analytics)

</details>

---

### Question 29 — Single Choice (D4: Virtual Networking — Load Balancer vs App Gateway)
You host two web applications behind a single public endpoint:
- Requests to `https://contoso.com/images/*` must route to `pool-static-vms`
- Requests to `https://contoso.com/api/*` must route to `pool-api-vms`
- TLS/SSL certificates must be terminated at the load balancer, protected by OWASP Web Application Firewall (WAF) rules.

Which Azure service should you deploy?

- A. Azure Load Balancer (Standard)
- B. **Azure Application Gateway (WAF_v2 SKU)**
- C. Azure Traffic Manager
- D. Azure NAT Gateway

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Azure Application Gateway (WAF_v2 SKU)**
- **Why Correct:** **Application Gateway** operates at **Layer 7 (HTTP/HTTPS)**, supporting **URL path-based routing** (`/images/*` vs `/api/*`), **SSL/TLS termination**, and integrated **WAF**.
- **Why Distractors Fail:**
  - *A:* **Azure Load Balancer** is **Layer 4 (TCP/UDP)**—it cannot inspect HTTP URL paths or terminate TLS.
  - *C:* Traffic Manager is DNS-level routing—cannot inspect URL paths or apply WAF.
  - *D:* NAT Gateway provides outbound SNAT for subnets, not inbound HTTP routing/WAF.

</details>

---

### Question 30 — Multiple Select (D4: Virtual Networking — NAT Gateway & Outbound)
Several backend VMs in a private subnet `snet-backend` have **no Public IPs** and are behind an **Internal Standard Load Balancer**. They suddenly fail outbound HTTPS API calls to external partners because they lack deterministic outbound internet access. Which **two** valid architectures restore secure outbound internet access without assigning Public IPs directly to the VMs? (Choose two.)

- A. Attach an **Azure NAT Gateway** (with a Public IP / Prefix) to `snet-backend`.
- B. Route `0.0.0.0/0` via UDR to an **Azure Firewall** in the hub VNet.
- C. Attach a **Basic Public Load Balancer** to VMs that already use Standard NICs.
- D. Add an Inbound Allow rule on port 443 in the subnet NSG.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** **Azure NAT Gateway** is the recommended, SNAT-resilient outbound connectivity service for private subnets (**A**), and **Azure Firewall** with a `0.0.0.0/0` UDR provides centralized outbound SNAT + FQDN filtering (**B**).
- **Why Distractors Fail:**
  - *C:* You cannot mix Basic and Standard SKUs, and Basic LB is deprecated/ineligible for Standard IPs/NICs.
  - *D:* NSG rules don't provide outbound public SNAT IP translation when no outbound IP/gateway exists (Standard Internal LB blocks default outbound access!).

</details>

---

### Question 31 — Hotspot: Azure Monitor Alert & KQL Exhibit (D5: Monitor & Maintain)
You want to fire an alert email and webhook whenever any Azure VM logs **Event ID 4625** (failed Windows logon) **more than 5 times within a 5-minute window**, evaluated every 5 minutes, using the **Azure Monitor Agent (AMA)** and a Log Analytics workspace. Complete the configuration:

1. Which **Data Collection Rule (DCR)** data source collects Windows Security Event ID `4625`? `[ Performance counters | Windows Event Logs | Syslog | Activity Log ]`
2. Complete the KQL query targeting the AMA Security table:
   ```kql
   [ Dropdown A ]
   | where EventID == 4625
   | summarize FailedCount = count() by Computer
   | where FailedCount > 5
   ```
   - **Dropdown A:** `SecurityEvent` | `Syslog` | `AzureActivity` | `Perf`
3. Which **Alert Rule Signal Type** executes a KQL query on a schedule? `[ Metric | Log Search | Activity Log | Resource Health ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Windows Event Logs** (configured in the DCR via AMA)
  2. **`SecurityEvent`** (or `Event` for System/Application logs; Windows Security Event 4625 lands in `SecurityEvent` when Security Events / Microsoft Sentinel / AMA Windows Security Events is enabled)
  3. **Log Search** (Scheduled Query Rule)
- **Why Distractors Fail:** `Syslog` is for Linux; `AzureActivity` is control-plane ARM logs; `Perf` stores numerical counters, not Event IDs.

</details>

---

### Question 32 — Single Choice (D5: Monitor & Maintain — Azure Backup Soft Delete & Restore)
An administrator accidentally deletes backup data for a critical production VM inside a Recovery Services Vault (`rsv-prod`), where **Soft Delete** is enabled (default). Two days later, the VM crashes and must be restored. What is the **status** of the backup data and what action restores it?

- A. The backup data is permanently gone; restore is impossible.
- B. The backup data is retained in a **Soft-deleted** state for **14 days**; select **Undelete** on the backup item, then restore the VM.
- C. The backup data moved automatically to the Archive storage tier and takes 15 hours to rehydrate.
- D. Only file-level recovery works; full VM disk restore is disabled during soft delete.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Azure Backup **Soft Delete** retains deleted backup recovery points for **14 additional days** at zero cost. Clicking **Undelete** restores the backup item and all its recovery points so full VM/disk restore works immediately.
- **Why Distractors Fail:**
  - *A, C, D:* Soft Delete prevents immediate permanent deletion (no Archive rehydration needed, and full VM restore works after `Undelete`).

</details>

---

### Question 33 — Single Choice (D5: Monitor & Maintain — Data Collection Rules & AMA)
You manage 120 Windows and Linux Azure VMs across 3 subscriptions and need to collect custom performance counters every 30 seconds and route **only** Security logs to a central Log Analytics workspace `law-sec`, while sending IIS logs to `law-ops`. The legacy Log Analytics agent (MMA) is deprecated. What should you deploy?

- A. **Azure Monitor Agent (AMA)** on the VMs with separate **Data Collection Rules (DCRs)** associated to the VMs and target workspaces.
- B. Diagnostic settings on the Resource Group.
- C. Azure Network Watcher Connection Monitor.
- D. Azure Service Health alerts.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **AMA + Data Collection Rules (DCRs)** allows multi-homing and per-stream filtering (routing Security logs to `law-sec` and IIS/perf logs to `law-ops`) at scale without legacy MMA agents.
- **Why Distractors Fail:**
  - *B:* Resource Groups do not have Diagnostic Settings, and Guest OS performance counters/IIS logs require an OS agent (AMA), not ARM diagnostic settings.
  - *C, D:* Connection Monitor tests network reachability; Service Health tracks Azure outages.

</details>

---

### Question 34 — Build List / Sequence Ordering (D5: Monitor & Maintain — VM Restore Without Overwrite)
Production VM `vm-erp` is running, but a bad application patch corrupted `C:\App`. You must restore **only a new replacement VM** (`vm-erp-restored`) from yesterday's Azure Backup recovery point **without overwriting or stopping `vm-erp`**, and attach it to `vnet-prod`. Place the **4 steps** in order:

**Pool:**
1. Open the Recovery Services Vault → **Backup items** → **Azure Virtual Machine** → select `vm-erp` → **Restore VM**.
2. Select yesterday's **Recovery Point** (Application-consistent or File-system consistent).
3. Choose **Restore configuration = Create new → Create new virtual machine** (specify `vm-erp-restored`, target RG, `vnet-prod`, subnet, and staging Storage Account).
4. Monitor the restore job in **Backup Jobs** and verify `vm-erp-restored` boots cleanly on `vnet-prod`.
5. *(Distractor)* Choose **Replace existing** → Replace disks on `vm-erp`.
6. *(Distractor)* Delete `vm-erp` first so the VM name can be reused.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Distractors Fail:** *Replace existing* overwrites/stops the running `vm-erp` (violating the constraint), and deleting `vm-erp` violates the requirement not to stop/delete the running VM.

</details>

---

### Question 35 — Single Choice (D5: Monitor & Maintain — Cross-Region Restore & Action Groups)
You configure an Azure Monitor **Metric Alert** when `Percentage CPU > 85%` for 10 minutes on `vmss-prod`. When triggered, the alert must **simultaneously**:
1. Page the on-call engineer via SMS
2. Trigger an automated Azure Automation Runbook to collect heap dumps

Which Azure Monitor component must be attached to the alert rule to execute both actions?

- A. A **Data Collection Rule (DCR)**
- B. An **Action Group** containing both an Email/SMS notification and an Automation Runbook action
- C. An **Azure Policy Remediation Task**
- D. A **Log Analytics Workbook**

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. An Action Group containing both an Email/SMS notification and an Automation Runbook action**
- **Why Correct:** **Action Groups** define reusable notification targets (Email/SMS/Push/Voice) and automated actions (Azure Function, Logic App, Webhook, Automation Runbook, ITSM) triggered by Azure Monitor alerts.
- **Why Distractors Fail:**
  - *A:* DCRs define *what telemetry to collect*, not alert responses.
  - *C:* Remediation Tasks fix non-compliant ARM policy properties, not CPU metric alerts.
  - *D:* Workbooks are interactive visualization dashboards, not alert triggers.

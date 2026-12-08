# AZ-104 Domain 2 Brutal MCQs: Implement and Manage Storage (25 Questions)

- **Exam:** AZ-104 — Microsoft Azure Administrator Associate (`AZ104-D2`, 15–20% Weight)
- **Difficulty:** Brutal / Security, SAS, Lifecycle & File Sync Edge Cases (No duplicates from `az104-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Multiple Select, Irreversible Yes/No Series, Hot Area (CLI / Lifecycle JSON / Firewall), Build List, Drag-and-Drop

---

### Question 1 — Single Choice (Storage Firewall + Trusted Services + VNet Rules)
Storage account `stsecure01` has **Public network access = Enabled from selected virtual networks and IP addresses**, with **only** `snet-app` (`10.2.1.0/24`) allowed. **Allow Azure services on the trusted services list** is **unchecked**. Which of the following workloads **FAILS** to access `stsecure01`?

- A. A VM inside `snet-app` (where `Microsoft.Storage` Service Endpoint is enabled on `snet-app`)
- B. **Azure Backup** trying to back up an Azure VM using `stsecure01`, and **Azure Monitor** trying to write Diagnostic Logs to `stsecure01`
- C. A Private Endpoint for `stsecure01` located inside a different peered VNet
- D. Both **B** and **A** if Service Endpoint is missing on `snet-app` *(Check: if `snet-app` IS added to Storage Firewall, Service Endpoint is required!)*

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B** (Azure Backup / Azure Monitor Diagnostic Logs / Azure Site Recovery are Microsoft multi-tenant Azure services that reside **outside** `snet-app` and depend on **"Allow Azure services on the trusted services list"** to bypass the Storage firewall!)
- **Why Distractors Fail:**
  - *A:* `snet-app` is explicitly allowlisted (adding a VNet rule in Storage automatically expects the `Microsoft.Storage` Service Endpoint on `snet-app`).
  - *C:* Private Endpoints bypass the public Storage Firewall rules altogether via private link!

</details>

---

### Question 2 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** An app generates **Service SAS** tokens on container `orders` in `stprod` using a **Stored Access Policy** named `pol-vendors` (expiring in 30 days). Three days later, a vendor's key leaks and you must **immediately revoke all active SAS tokens** issued under `pol-vendors` **without** breaking unrelated apps using the primary/secondary storage account keys.

**Proposed Solution:** You regenerate **both** Storage Account access keys (`key1` and `key2`).

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Regenerating both account keys revokes the SAS tokens, **BUT it breaks every unrelated application** using `key1` and `key2`—violating the constraint!

</details>

---

### Question 3 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same requirement (**immediately revoke all SAS tokens issued under Stored Access Policy `pol-vendors` without breaking apps using Storage Account keys**).

**Proposed Solution:** You **delete** (or expire/modify the expiry time to the past on) the **Stored Access Policy `pol-vendors`** on container `orders`.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** That is the **exact purpose** of a **Stored Access Policy**! Modifying its `ExpiryTime` to the past, removing permissions, or deleting `pol-vendors` **immediately invalidates every Service SAS** referencing it while leaving account keys and other containers untouched!

</details>

---

### Question 4 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same requirement (**revoke SAS tokens tied to `pol-vendors` immediately without affecting account keys**).

**Proposed Solution:** You set the container's Public Access Level to `Private (no anonymous access)`.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Public Access Level only controls **anonymous** unauthenticated reads; valid SAS tokens continue working regardless of whether container public access is `Private`.

</details>

---

### Question 5 — Single Choice (Customer-Managed Keys [CMK] Prerequisites)
You need to encrypt Storage Account `sthealth` using a **Customer-Managed Key (CMK)** stored in Azure Key Vault `kv-keys`. When you attempt to bind the key in the Portal, Azure **rejects** `kv-keys`. Which two settings **MUST** be enabled on `kv-keys` before CMK works?

- A. **Soft Delete** AND **Purge Protection** enabled on `kv-keys` (plus Storage Account's Managed Identity granted **`Key Vault Crypto Service Encryption User`** / `wrapKey, unwrapKey, get`)
- B. Key Vault Firewall set to *Allow all networks* AND RSA key size 1024-bit
- C. `AllowSharedKeyAccess = false` on the Key Vault
- D. Static Storage Account Access Key `key1` stored as a Key Vault Secret

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Azure Storage CMK strictly requires **Soft Delete + Purge Protection** on the Key Vault so a deleted key cannot permanently brick encrypted storage, plus giving the Storage Account's Managed Identity `get`, `wrapKey`, and `unwrapKey` permissions (or RBAC `Key Vault Crypto Service Encryption User`).
- **Why Distractors Fail:**
  - *B:* RSA 1024-bit is unsupported (minimum 2048-bit RSA), and Key Vault does not need to be wide open to all networks if Trusted Azure Services is enabled.
  - *C, D:* Key Vault doesn't use Storage Shared Keys, and CMK uses a Key Vault **Key**, not a Secret containing `key1`.

</details>

---

### Question 6 — Hotspot: Blob Lifecycle Management JSON Rule Completion
Complete the Lifecycle Management policy rule so that **ONLY block blobs** inside container `logs` with prefix `logs/app1/` and blob index tag `tier=audit` are:
1. Moved to **Cool** 30 days after **last access** (not modification!)
2. **Deleted** 365 days after **creation**

```json
{
  "rules": [
    {
      "name": "audit-log-lifecycle",
      "enabled": true,
      "type": "Lifecycle",
      "definition": {
        "filters": {
          "blobTypes": ["[ Dropdown 1 ]"],
          "prefixMatch": ["logs/app1/"],
          "blobIndexMatch": [
            { "name": "tier", "op": "==", "value": "audit" }
          ]
        },
        "actions": {
          "baseBlob": {
            "tierToCool": {
              "[ Dropdown 2 ]": 30
            },
            "delete": {
              "[ Dropdown 3 ]": 365
            }
          }
        }
      }
    }
  ]
}
```

- **Dropdown 1:** `blockBlob` | `pageBlob` | `appendBlob`
- **Dropdown 2:** `daysAfterModificationGreaterThan` | `daysAfterLastAccessTimeGreaterThan` | `daysAfterCreationGreaterThan`
- **Dropdown 3:** `daysAfterCreationGreaterThan` | `daysAfterLastAccessTimeGreaterThan` | `daysAfterModificationGreaterThan`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `blockBlob` (Blob Lifecycle tiering applies to block blobs / append blobs; `pageBlob` cannot use access tiering!)
  - **Dropdown 2:** `daysAfterLastAccessTimeGreaterThan` (requires **Last Access Time Tracking** enabled on the storage account!)
  - **Dropdown 3:** `daysAfterCreationGreaterThan` (requirement explicitly specified *365 days after creation*, whereas `Modification` resets on updates).

</details>

---

### Question 7 — Single Choice (Object Replication Prerequisites)
You want to configure **Asynchronous Object Replication** from source storage account `stsrc` (East US) to destination storage account `stdst` (West US) so new and modified blobs in `raw-images` copy automatically. Replication fails to enable. What **two mandatory features** must be enabled on **BOTH** `stsrc` and `stdst`?

- A. **Blob Versioning** on both accounts AND **Change Feed** on the source account (`stsrc`)
- B. Static Website Hosting and Azure File Sync
- C. Hierarchical Namespace (ADLS Gen2) and `Standard_LRS` only
- D. Customer-Managed Keys (CMK) and `AllowSharedKeyAccess = false`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-104 Object Replication rule: **Blob Versioning** MUST be enabled on **both source and destination** accounts, and **Blob Change Feed** MUST be enabled on the **source** account! (Also note: Hierarchical Namespace / ADLS Gen2 does *not* support Object Replication when versioning isn't supported on HNS accounts in standard setups.)
- **Why Distractors Fail:**
  - *B, C, D:* None of these are prerequisites for Blob Object Replication (and Hierarchical Namespace actually blocks standard Object Replication!).

</details>

---

### Question 8 — Multiple Select (Storage Account Kinds & Premium Tiers)
Your team needs to deploy two specialized workloads:
1. Ultra-low-latency, high-IOPS **Azure File Shares** (`SMB`/`NFS`) supporting **100,000 IOPS**
2. Ultra-low-latency **unmanaged/page-blob-style random I/O or massive unstructured block blobs** with `Premium` SSD throughput

Which **two** specialized Storage Account kinds should you select? (Choose two.)

- A. **`FileStorage`** (Premium) for the high-IOPS SMB/NFS Azure File Shares
- B. **`BlockBlobStorage`** (Premium) for high-transaction, low-latency block/append blob workloads
- C. `Storage (general-purpose v1)` for both workloads
- D. `BlobStorage` (legacy) for high-IOPS SMB file shares

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Azure offers specialized Premium account kinds: **`FileStorage`** (Premium SSD Azure Files, SMB & NFS v4.1) and **`BlockBlobStorage`** (Premium SSD block/append blobs).
- **Why Distractors Fail:**
  - *C:* GPv1 is legacy and lacks Premium FileStorage/BlockBlobStorage features.
  - *D:* Legacy `BlobStorage` does not support Azure File Shares at all!

</details>

---

### Question 9 — Single Choice (Azure Files Authentication & On-Premises AD Integration)
Employees map an Azure File Share `\\stfiles.file.core.windows.net\hr` as drive `Z:` on domain-joined Windows 11 PCs using their existing **on-premises Active Directory** NTFS permissions (ACL enforcement) without entering a Storage Account Key. Which two things are required?

- A. Configure **Identity-based access (Active Directory Domain Services / Microsoft Entra Kerberos)** on `stfiles` + assign **Storage File Data SMB Share Contributor** RBAC role + configure Windows NTFS ACLs + ensure **outbound TCP port 445** is open (or use Private Endpoint + VPN/ExpressRoute if ISP blocks 445).
- B. Set the file share access tier to `Archive` and connect over FTP port 21.
- C. Generate a User Delegation SAS for the SMB mount.
- D. Assign `Storage Blob Data Contributor` on `stfiles`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Azure Files identity-based SMB auth uses **AD DS / Entra Kerberos**, **File Data SMB Share RBAC** (share-level), **Windows NTFS ACLs** (file/folder-level), and **SMB TCP port 445** (which many ISPs block, requiring VPN/ExpressRoute + Private Endpoint!).
- **Why Distractors Fail:**
  - *B:* File shares don't have an Archive tier or FTP port 21.
  - *C:* User Delegation SAS applies only to **Blob/ADLS**, NOT SMB file mounts.
  - *D:* `Storage Blob Data Contributor` applies to **Blobs**, not Azure Files SMB shares!

</details>

---

### Question 10 — Hotspot: AzCopy Command Completion
Complete the `azcopy` commands to:
1. Log in interactively using Microsoft Entra ID (so no SAS token is needed):
   `azcopy [ Dropdown 1 ]`
2. Synchronize a local directory `C:\Reports` with container `reports` so files deleted locally are **also deleted** in the destination container:
   `azcopy [ Dropdown 2 ] "C:\Reports" "https://stprod.blob.core.windows.net/reports" --delete-destination=[ Dropdown 3 ]`

- **Dropdown 1:** `login` | `auth` | `connect`
- **Dropdown 2:** `copy` | `sync` | `upload`
- **Dropdown 3:** `true` | `false` | `prompt`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `login` (`azcopy login`)
  - **Dropdown 2:** `sync` (`azcopy sync` compares source & destination and supports `--delete-destination=true`, whereas `azcopy copy` only copies and has no mirror-delete sync!)
  - **Dropdown 3:** `true` (automatically deletes destination blobs no longer present locally; `prompt` would pause for interactive input).

</details>

---

### Question 11 — Single Choice (Customer-Initiated Storage Account Failover Trap)
A storage account `stcritical` uses **`GRS` (Geo-Redundant Storage)** with primary region **East US** and paired secondary region **West US**. East US suffers a prolonged outage and Microsoft has not yet declared a regional disaster, so you execute a **Customer-Managed Failover**. What happens **immediately after** failover completes?

- A. `stcritical` automatically changes redundancy from **`GRS` to `LRS`** in West US (so you must manually re-enable GRS/GZRS afterward to restore geo-redundancy!), and recent un-replicated async writes (< ~15 min RPO) may be lost.
- B. `stcritical` remains `RA-GZRS` automatically with zero RPO data loss.
- C. Both East US and West US become active-active read-write endpoints.
- D. All existing SAS tokens and RBAC roles are wiped out.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Crucial AZ-104 failover trap! Because GRS replicates **asynchronously**, failing over to West US can lose uncommitted async changes (**RPO > 0**), AND after failover, West US becomes the new primary with redundancy downgraded to **`LRS`** until you manually reconfigure geo-redundancy!
- **Why Distractors Fail:**
  - *B, C, D:* Redundancy drops to LRS (not active-active), and existing SAS/RBAC metadata remains intact.

</details>

---

### Question 12 — Multiple Select (Azure File Sync Cloud Tiering Policies)
You configure **Azure File Sync** on Windows Server `FS02` (`E:\Data`, 4 TB capacity) with **Cloud Tiering enabled**. Which **two** policies control when Azure File Sync turns local files into lightweight **reparse point stubs** to reclaim disk space? (Choose two.)

- A. **Volume Free Space policy** (e.g., maintain at least 20% free disk space on `E:\`)
- B. **Date policy** (tier files that have not been accessed for at least `N` days, e.g., 60 days)
- C. Blob Archive Rehydration Priority (`High` vs `Standard`)
- D. Storage Account `AllowBlobPublicAccess`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Cloud Tiering operates on two explicit Server Endpoint policies: **Volume Free Space %** (**A**) and **Date (last accessed `N` days ago)** (**B**).
- **Why Distractors Fail:**
  - *C, D:* Archive rehydration and Blob public access apply to Blob Storage, not Azure File Sync SMB tiering.

</details>

---

### Question 13 — Drag-and-Drop Matching (Blob Soft Delete, Versioning & Legal Hold)
Match each data-protection feature to its exact Azure Blob behavior.

**Options:** `Blob Versioning` | `Blob Soft Delete` | `Container Soft Delete` | `Legal Hold (Immutable Storage)` | `Static Website Hosting`

| Protection Requirement | Correct Match |
| :--- | :--- |
| 1. Automatically preserves a read-only historical snapshot every time a blob is overwritten or modified. | *(Match)* |
| 2. Protects against accidental deletion of an entire **container** and all its contents for 7–365 days. | *(Match)* |
| 3. Prevents blob deletion/modification indefinitely during active litigation until an administrator explicitly clears the tag (no fixed end date). | *(Match)* |
| 4. Recovers an individually deleted blob within a configurable retention window (1–365 days) via `Undelete`. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Blob Versioning**
  2. **Container Soft Delete**
  3. **Legal Hold (Immutable Storage)** *(vs. Time-based retention which has a fixed expiry duration)*
  4. **Blob Soft Delete**

</details>

---

### Question 14 — Build List / Sequence Ordering (Converting `LRS` → `GZRS` Without Downtime)
Your production GPv2 storage account `stapp` in `East US 2` currently uses **`Standard_LRS`**. You must migrate the workload to **`Standard_GZRS`** (Geo-Zone-Redundant Storage) with minimal disruption, knowing that `az storage account update --sku Standard_GZRS` cannot directly toggle a non-zonal `LRS` account into a zonal `GZRS` account in a single property change. Place the **3 valid steps** in execution order (excluding invalid distractors):

**Candidate Actions:**
1. Provision a target Storage Account `stappgzrs` configured with **`Standard_GZRS`** (or submit a Microsoft-managed live `LRS → GZRS` ZRS conversion request).
2. Run **`AzCopy sync`** (followed by a final delta sync during cutover) to copy all containers and blobs from `stapp` to `stappgzrs`.
3. Update application configuration / Private DNS endpoints to point to `stappgzrs` and validate read/write traffic before retiring `stapp`.
4. *(Distractor)* Run `az storage account update -n stapp --sku Standard_GZRS` expecting an instant synchronous metadata toggle.
5. *(Distractor)* Delete `stapp` first so you can immediately reuse the exact name `stapp` in another subscription without copying data.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3**
- **Why Important (Classic AZ-104 Trap):** Direct `--sku` updates work for `LRS ↔ GRS ↔ RA-GRS` and `ZRS ↔ GZRS ↔ RA-GZRS`, **NOT** directly across non-zonal (`LRS`/`GRS`) to zonal (`ZRS`/`GZRS`) via a simple SKU edit—moving between non-zonal and zonal requires either **Microsoft live migration** (from `LRS`/`GRS` → `ZRS`/`GZRS`) or provisioning a new `GZRS` account and migrating data with `AzCopy`! Never run `az storage account update --sku Standard_GZRS` on an `LRS` account expecting an instant switch.

</details>

---

### Question 15 — Single Choice (Point-in-Time Restore [PITR] for Block Blobs)
You want the ability to restore a large set of block blobs across an entire container back to **exactly how they looked yesterday at 14:30 UTC** after a buggy script corrupted 10,000 files. Which Azure Blob feature provides this capability, and what **3 features** must be enabled beforehand?

- A. Point-in-time restore (PITR), requiring Blob Versioning, Blob Change Feed, and Blob Soft Delete (with retention > PITR restore window)
- B. Azure File Sync with Cloud Tiering
- C. Customer-Managed Keys (CMK) and `Standard_LRS`
- D. Account SAS with `Stored Access Policy`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Blob Point-in-Time Restore (PITR)** restores block blob containers to an earlier timestamp (`UTC`), and strictly depends on **Blob Versioning + Change Feed + Blob Soft Delete** all being enabled!
- **Why Distractors Fail:**
  - *B, C, D:* None of these provide container-wide timestamp rollback for block blobs.

</details>

---

### Question 16 — Single Choice (Stored Access Policies & Immediate SAS Revocation Trap)
You distribute 40 **Service SAS** URLs granting `Read` and `List` permissions on blob container `invoices` to external auditors, expiring in 90 days. Two weeks later, one auditor's laptop is stolen. You must **immediately revoke ONLY that batch of SAS URLs** without breaking 15 internal microservices that authenticate using the Storage Account's primary/secondary **Access Keys**. What had to be configured when generating those Service SAS tokens, and how do you revoke them?

- A. Bind the Service SAS tokens to a **Stored Access Policy** (`signedIdentifier`) on container `invoices` (keeping start/expiry/permissions inside the policy rather than hardcoded on the URL), and then delete, rename, or set an expired timestamp on that Stored Access Policy (note: maximum **5** Stored Access Policies per container/file share/queue/table).
- B. Bind an **Account SAS** or **User Delegation SAS** to a Stored Access Policy on the Storage Account root.
- C. Add the stolen laptop's MAC address to the Azure Storage Firewall deny list.
- D. Enable Blob Soft Delete, which automatically invalidates active SAS signatures.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-104 SAS revocation matrix!
  - A standalone **ad-hoc Service SAS** or **Account SAS** can **only** be revoked by **regenerating the underlying Storage Account Access Key** (which would break the 15 internal microservices!).
  - Binding a **Service SAS** to a **Stored Access Policy** (up to **5 policies per container/share/queue/table**) lets you modify permissions, extend/shorten expiry, or **instantly revoke** all bound SAS tokens by deleting or modifying the policy!
- **Why Distractors Fail:**
  - *B:* **Stored Access Policies are ONLY supported for Service SAS**—they **cannot** be used with Account SAS or User Delegation SAS (User Delegation SAS is revoked via `az storage account revoke-delegation-keys`)!
  - *C & D:* Storage Firewall filters public IPv4/VNets (no MAC filtering and no explicit IP *Deny* rules—only default-deny with IP allowlists), and Soft Delete has no effect on SAS auth.

</details>

---

### Question 17 — Hotspot: Azure Import/Export Service (`WAImportExport`) vs. Azure Data Box
A bank must ship **customer-owned** Western Digital SATA SSDs directly to an Azure datacenter using the **Azure Import/Export service**. Complete the technical constraints below:

```text
1. Disk Preparation & Encryption Required Before Shipping: [ WAImportExport.exe tool + BitLocker AES-256 encryption + .jrn journal file uploaded to the Import job / Plaintext exFAT without encryption / Azure File Sync agent ]
2. Supported Target Storage Services for an IMPORT Job: [ Azure Blob Storage AND Azure Files / Azure Blob Storage, Azure Files, Azure Tables, and Azure Queues / Azure SQL Database only ]
3. Supported Source Storage Services for an EXPORT Job: [ Azure Blob Storage ONLY / Both Azure Blob Storage and Azure Files / Azure Managed Disks direct mount ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`WAImportExport.exe tool + BitLocker AES-256 encryption + .jrn journal file uploaded to the Import job`** *(Azure Import/Export uses **customer-supplied** SATA/SAS drives prepared with `WAImportExport` [v1 for Blob, v2 for Azure Files], encrypted via BitLocker, generating `.jrn` drive journal files uploaded to the Azure Portal job; whereas **Azure Data Box** ships **Microsoft-owned** ruggedized appliances!)*
  2. **`Azure Blob Storage AND Azure Files`** *(Import jobs support importing into **both** Blob Storage and Azure Files.)*
  3. **`Azure Blob Storage ONLY`** *(Huge AZ-104 trap! **Export** jobs via Azure Import/Export support **Azure Blob Storage ONLY**—Azure Files is **not** supported for Export jobs unless you first copy files to Blob Storage via `AzCopy`!)*

</details>

---

### Question 18 — Single Choice (`AllowSharedKeyAccess = false` Impact Matrix)
To harden Storage Account `stfinprod01`, you set **Allow storage account key access** (`allowSharedKeyAccess`) to **Disabled (`false`)**. Which authentication methods **immediately fail** with `403 AuthorizationPermissionMismatch / KeyBasedAuthenticationNotPermitted`, and which continue working?

- A. Primary/Secondary Access Keys, **Account SAS**, and **Service SAS** ALL immediately fail; only **Microsoft Entra ID RBAC/ABAC** and **User Delegation SAS** continue working.
- B. Only Primary/Secondary Access Keys fail; Account SAS and Service SAS continue working normally.
- C. All SAS types fail, including User Delegation SAS.
- D. AzCopy and Azure Storage Explorer stop working permanently regardless of credential type.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Because **Account SAS** and **Service SAS** are cryptographically signed using the Storage Account's **Shared Access Key**, setting `allowSharedKeyAccess = false` rejects **Access Keys, Account SAS, AND Service SAS**! Only Microsoft Entra OAuth tokens and **User Delegation SAS** (which is signed by a Microsoft Entra user-delegation key rather than the storage account key) succeed.

</details>

---

### Question 19 — Multiple Select (Azure Files Snapshots, Soft Delete & SMB Multichannel)
You administer a **Premium FileStorage (`FileStorage` kind)** account hosting critical CAD engineering shares over SMB 3.1.1. Which **three** statements accurately describe its capabilities and recovery mechanisms? (Choose three.)

- A. **Share Snapshots** capture point-in-time, read-only incremental copies at the root of the file share (up to **200 snapshots per share**), allowing end users or admins to restore individual overwritten/deleted files directly from Windows **Previous Versions** without restoring the entire share.
- B. **Soft Delete for Azure file shares** protects against accidental deletion of the **entire file share itself** (allowing `Undelete` within the retention window), NOT individual file deletions inside a live share.
- C. **SMB Multichannel** is supported on **Premium file shares** (enabled by default), allowing SMB 3.x clients to establish multiple parallel TCP connections per network interface to multiply throughput and survive single-connection drops.
- D. A `FileStorage` Premium account supports `GRS` and `GZRS` geo-redundancy across paired regions out of the box.
- E. Deleting an active Azure file share succeeds without warning even when locked by a `CanNotDelete` resource lock.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B, C**
- **Why Correct:**
  - **A & B:** Crucial AZ-104 distinction! **File share soft delete** only recovers a deleted *share* (`az storage share-rm restore`), whereas **Share Snapshots** (max 200/share) recover individual *files/directories* inside a share!
  - **C:** **SMB Multichannel** boosts multi-connection IOPS/bandwidth on **Premium `FileStorage`** shares.
- **Why Distractors Fail:**
  - *D:* **Premium `FileStorage` accounts ONLY support `LRS` and `ZRS`**—never `GRS` or `GZRS`!
  - *E:* `CanNotDelete` blocks share deletion via ARM.

</details>

---

### Question 20 — Single Choice (Storage Firewall: Resource Instance Rules vs. Trusted Services)
Storage Account `stvaultlogs01` in `East US` has **Public network access** set to *Enabled from selected virtual networks and IP addresses*. An **Azure Synapse Analytics** workspace in `West US 2` (a **different** subscription and region) needs its **System-Assigned Managed Identity** to read Parquet files from `stvaultlogs01`, while blocking all other Synapse workspaces in Azure. Why is checking *"Allow Azure services on the trusted services list"* insufficient or overly broad, and what should you configure?

- A. Configure a **Resource Instance Rule** (`resourceAccessRules`) on `stvaultlogs01` specifying `Microsoft.Synapse/workspaces` and the exact Resource ID of that Synapse workspace, plus assign `Storage Blob Data Reader` to the workspace's Managed Identity.
- B. Add a VNet Service Endpoint rule from `West US 2` (`Microsoft.Storage` service endpoints work across non-paired regions globally).
- C. Enable anonymous public blob access on the container.
- D. Convert `stvaultlogs01` to `Archive` access tier.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. **Resource Instance Rules** let you scope Storage Firewall bypass to **one specific Azure resource instance ID** (e.g., a specific Synapse workspace, Data Factory, Logic App, Key Vault, or Backup Vault) authenticated via its **Managed Identity**!
  2. Look at why *B* fails too: **VNet Service Endpoints for Azure Storage only work within the SAME region (or its paired region)**—`East US` pairs with `West US`, NOT `West US 2`!

</details>

---

### Question 21 — Single Choice (Blob Storage Encryption Scopes & Infrastructure Encryption)
A multi-tenant SaaS provider hosts three customers (`TenantA`, `TenantB`, `TenantC`) inside a single GPv2 Storage Account. Regulatory contracts require:
- `container-tenanta` encrypted with `TenantA`'s **Customer-Managed Key (CMK)** in Key Vault A,
- `container-tenantb` encrypted with **Microsoft-Managed Keys (MMK)**, and
- **two independent layers of AES-256 encryption** (platform hardware layer + service layer using different cryptographic algorithms/keys) across the entire account.

How must the Storage Account be provisioned?

- A. Enable **Infrastructure Encryption** (`requireInfrastructureEncryption = true`) **at Storage Account creation time** (cannot be enabled after creation!), and create **Encryption Scopes** mapped to CMK vs. MMK assigned as the default encryption scope on each respective container.
- B. Enable Infrastructure Encryption on the existing account via PowerShell anytime later and assign different Storage Account Access Keys per container.
- C. Enable Azure Disk Encryption (BitLocker) on the Blob Storage Account.
- D. Use Stored Access Policies to encrypt each container with a separate password.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. **Infrastructure Encryption** (double encryption at rest using two distinct keys/implementations) **MUST be enabled when the Storage Account (or Encryption Scope) is created**—it **cannot** be toggled on retroactively at the account level!
  2. **Encryption Scopes** enable **per-container** or **per-blob** key isolation (mixing MMK and multiple Key Vault CMKs inside one Storage Account).

</details>

---

### Question 22 — Single Choice (Rehydrating Blobs from `Archive` Tier Without Mutating the Source Blob)
A compliance archive blob `audit-2024.parquet` (4 GB) sits in the **`Archive`** access tier with a legal requirement that the original archived blob remain untouched in `audit-container`, while data analysts urgently need a readable copy within **under 1 hour**. Which single operation satisfies both constraints?

- A. Run `Copy Blob` (`az storage blob copy start`) specifying `audit-2024.parquet` as the source, a **new destination blob name** (`audit-2024-working.parquet`), `--tier Hot`, and `--rehydrate-priority High`.
- B. Run `Set Blob Tier` (`--tier Hot --rehydrate-priority Standard`) directly on `audit-2024.parquet`.
- C. Download `audit-2024.parquet` directly using `AzCopy` with `--overwrite=false`.
- D. Mount `audit-container` via NFS 3.0 to read the archived bytes directly without rehydration.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Microsoft supports **two** methods to rehydrate an offline `Archive` blob:
  1. **`Set Blob Tier`** mutates the blob's tier in-place (violating the requirement to keep `audit-2024.parquet` in `Archive`, plus `Standard` priority can take up to **15 hours**).
  2. **`Copy Blob` to a new destination blob in an online tier (`Hot`/`Cool`/`Cold`)** with **`High` rehydrate priority** (completes in **< 1 hour** for blobs under 10 GB) leaves the original source blob undisturbed in `Archive` while producing an online readable copy!
- **Why Distractors Fail:**
  - *C & D:* Offline `Archive` blobs **cannot** be read or downloaded directly via any protocol until rehydrated.

</details>

---

### Question 23 — Hotspot: Yes/No 3-Statement Matrix (`RA-GRS` / `RA-GZRS` Secondary Read Endpoint & Failover)
Storage Account `storders` is configured as **`Standard_RAGRS`** (`East US` primary → `West US` paired secondary). Select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. Applications can read asynchronously replicated data at `https://storders-secondary.blob.core.windows.net` **right now** without initiating a storage account failover, and can query **Last Sync Time** (`Get Blob Service Stats`) to check replication RPO lag. | ○ | ○ |
| 2. Applications can write new blobs directly to `https://storders-secondary.blob.core.windows.net` simultaneously while `East US` is still the primary region. | ○ | ○ |
| 3. Immediately after completing a **customer-initiated storage account failover** from `East US` to `West US`, `West US` becomes the new read/write primary **configured as `LRS`**, meaning you must manually re-enable `GRS` / `RA-GRS` afterward to restore geo-redundancy. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. No | 3. Yes**
- **Rationale:**
  1. **Yes:** That is the exact value of **`RA-` (Read-Access)** in `RA-GRS` / `RA-GZRS`: read-only secondary endpoint access at `<account>-secondary.<service>.core.windows.net` + `Last Sync Time` visibility.
  2. **No:** The secondary endpoint is **strictly read-only** unless a failover promotes it to primary.
  3. **Yes:** Huge AZ-104 DR trap! After a customer-initiated failover completes, the newly promoted account in the secondary region runs as **`Standard_LRS`**—you **must** explicitly reconfigure it back to `GRS` or `RA-GRS` (which incurs full re-replication egress charges back to the original region once healthy)!

</details>

---

### Question 24 — Single Choice (Least-Privilege Azure Storage Explorer Access Without Subscription RBAC)
An external data contractor in your Entra tenant is assigned **`Storage Blob Data Contributor`** scoped **solely to a single blob container** (`stanalytics/raw-drop`), with **zero** control-plane RBAC roles (`Reader` is NOT assigned on the subscription, resource group, or storage account). When the contractor signs into **Azure Storage Explorer** with their Entra account, the subscription tree looks empty. How do they connect and upload files without elevating their RBAC privileges?

- A. Select **Attach to a resource → Blob container or directory → Sign in using Microsoft Entra ID (OAuth)** and enter the direct container URL (`https://stanalytics.blob.core.windows.net/raw-drop`).
- B. Grant them Subscription `Reader` and `Storage Account Key Operator Service Role`.
- C. Enable `Allow Blob anonymous access` on `stanalytics`.
- D. It is impossible; Storage Explorer requires control-plane `Contributor` on the Storage Account to use Entra OAuth.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Without control-plane `Reader`, ARM won't list the Storage Account in the subscription hierarchy—**but** Azure Storage Explorer supports attaching directly to a **Blob container URL using Entra ID OAuth** (or a container Service/User Delegation SAS URL), preserving strict container-only data-plane least privilege!

</details>

---

### Question 25 — Hotspot: Blob Versioning vs. Blob Soft Delete vs. Container Soft Delete
Storage Account `stdocs` has **Blob Versioning**, **Blob Soft Delete (14 days)**, and **Container Soft Delete (7 days)** all enabled. Identify the exact artifact created by each operation:

```text
1. Client uploads a new 5 MB file overwriting existing `contract.pdf` (`PutBlob`): [ Creates an immutable previous Blob Version (no soft-deleted snapshot) / Moves old blob to Container Soft Delete / Permanently destroys prior bytes ]
2. Client calls `DeleteBlob` on the current version of `contract.pdf`: [ Current version becomes a previous Version AND a Soft-Deleted Delete Marker/Snapshot retained for 14 days / Deletes the entire container / Fails with HTTP 409 ]
3. Client calls `DeleteContainer` on container `legal`: [ Container enters Soft-Deleted state for 7 days and can be restored via Restore-AzStorageContainer (only if no new container named `legal` was recreated) / Blob Versioning restores the container automatically / Immediately shreds all versions ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`Creates an immutable previous Blob Version (no soft-deleted snapshot)`** *(When **both** Versioning and Blob Soft Delete are enabled, **overwrites** create a **previous Version** rather than a soft-deleted snapshot!)*
  2. **`Current version becomes a previous Version AND a Soft-Deleted Delete Marker/Snapshot retained for 14 days`** *(Deleting the current blob removes the current-version pointer while keeping prior versions intact and retaining soft-delete protection for the deletion window.)*
  3. **`Container enters Soft-Deleted state for 7 days and can be restored via Restore-AzStorageContainer (only if no new container named legal was recreated)`** *(Blob Versioning/Blob Soft Delete do **not** protect against `DeleteContainer`—**Container Soft Delete** is strictly required to recover a deleted container!)*

</details>


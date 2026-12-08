# AZ-104 Domain 3 Brutal MCQs: Deploy and Manage Azure Compute Resources (25 Questions)

- **Exam:** AZ-104 — Microsoft Azure Administrator Associate (`AZ104-D3`, 20–25% Weight)
- **Difficulty:** Brutal / Bicep, VMSS, Disks, Containers & App Service Edge Cases (No duplicates from `az104-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Multiple Select, Irreversible Yes/No Series, Hot Area (CLI / Bicep / Autoscale), Build List, Drag-and-Drop

---

### Question 1 — Single Choice (VM Resizing Trap: Deallocate vs. Same Hardware Cluster)
Production VM `vm-compute-01` runs size **`Standard_D4s_v5`** in East US. You need to resize it to **`Standard_E8s_v5`** (memory-optimized), but when you run `az vm resize`, Azure throws `AllocationFailed` because `Standard_E8s_v5` is unavailable on the current physical hardware cluster hosting `vm-compute-01`. What must you do?

- A. Run `shutdown /r` inside Windows and retry `az vm resize`.
- B. **Deallocate `vm-compute-01` (`az vm deallocate`)** so Azure releases it from the current hardware cluster, then resize to `Standard_E8s_v5` and start it.
- C. Resize the OS disk to 2 TB first.
- D. Move `vm-compute-01` into a different Resource Group.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Resizing a running VM only triggers a reboot if the target VM size exists on the **same hardware cluster**. Switching to a different hardware family (like `D-series` → `E-series` or GPU) often fails unless you **deallocate (`Stopped (deallocated)`)** the VM first so Azure can place it on a new cluster! *(Note: Deallocating also wipes the local temporary `D:`/`/mnt` drive and releases dynamic public IPs.)*
- **Why Distractors Fail:**
  - *A:* Inside-OS reboot keeps the VM pinned to the exact same physical host cluster.
  - *C, D:* Disk size and Resource Group have nothing to do with physical cluster SKU availability.

</details>

---

### Question 2 — Single Choice (VM Disk Encryption Comparison: SSE vs. Encryption at Host vs. ADE)
A security policy states that **ALL data on a Linux VM—including the OS disk, data disks, temporary local NVMe disk (`tempdb`), and OS/data disk caches—must be encrypted end-to-end before leaving the hypervisor**, using your Customer-Managed Key (CMK) without installing an encryption extension inside the guest OS (so Linux kernel upgrades never break boot). Which encryption option meets every constraint?

- A. Server-Side Encryption (SSE) with Platform-Managed Keys only
- B. **Encryption at Host** (paired with a Disk Encryption Set referencing your Key Vault CMK)
- C. Azure Disk Encryption (ADE using BitLocker/dm-crypt inside the guest OS)
- D. Transport Layer Security (TLS 1.3) on the NIC

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Encryption at Host**
- **Why Correct:** **Encryption at Host** encrypts data at the VM host layer—covering **temp disks, OS/data disks, AND host disk caches**—supports CMK via Disk Encryption Sets, and avoids guest OS extensions (`dm-crypt`/`BitLocker`)!
- **Why Distractors Fail:**
  - *A:* Standard SSE only encrypts managed disks at rest in Azure Storage, **NOT** the VM's local temporary disk or host cache.
  - *C:* **ADE** runs *inside* the guest OS (`dm-crypt`/`BitLocker`), which can conflict with Linux kernel/image updates and requires a guest extension.
  - *D:* TLS encrypts network traffic in transit, not disk storage.

</details>

---

### Question 3 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** An enterprise hosts `app-checkout` on an Azure App Service Plan (`P1v3`) using a **`staging`** deployment slot. In `production`, setting `DB_ENV=prod` is required; in `staging`, `DB_ENV=staging` is required. When you swap `staging` into `production`, **`staging`'s `DB_ENV` overwrote `production`'s `DB_ENV`**, breaking production!

**Proposed Solution:** You uncheck **Deployment slot setting** on `DB_ENV` in both `staging` and `production`.

Does this prevent `DB_ENV` from swapping next time?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Leaving **Deployment slot setting** *unchecked* means the setting **swaps with the slot**! You must **check** `Deployment slot setting` ("sticky setting") so `DB_ENV` stays pinned to its slot.

</details>

---

### Question 4 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same App Service slot swap issue (`DB_ENV` must stay sticky per slot during swaps).

**Proposed Solution:** You check **Deployment slot setting** on `DB_ENV` in **both** `production` and `staging` slots (setting `DB_ENV=prod` on `production` and `DB_ENV=staging` on `staging`).

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** Checking **Deployment slot setting** pins `DB_ENV` to the slot rather than the code instance, so during a swap `production` keeps `DB_ENV=prod` and `staging` keeps `DB_ENV=staging`.

</details>

---

### Question 5 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same App Service slot swap issue. Now you want zero cold-start errors during swap, so you enable **Auto Swap** or configure **`WEBSITE_SWAP_WARMUP_PING_PATH=/health`** and **`WEBSITE_SWAP_WARMUP_PING_STATUSES=200`** as slot settings before swapping manually.

Does adding warmup settings fix the `DB_ENV` swap overwrite by itself (without checking *Deployment slot setting* on `DB_ENV`)?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Warmup ping settings pre-warm the worker process during swap, **but do not make `DB_ENV` sticky** unless *Deployment slot setting* is explicitly checked on `DB_ENV`! *(Watch out for this kind of "fixes a different problem, misses the stated goal" Yes/No trap!)*

</details>

---

### Question 6 — Hotspot: Virtual Machine Scale Set (VMSS) Autoscale Rules
You configure a **Virtual Machine Scale Set (`vmss-api`)** with:
- Minimum instances: `2` | Maximum instances: `10` | Default: `2`
- **Scale-out rule:** Average `Percentage CPU > 75%` for `10 minutes`, increase count by `2`, **Cooldown: `5 minutes`**
- **Scale-in rule:** Average `Percentage CPU < 25%` for `10 minutes`, decrease count by `1`, **Cooldown: `10 minutes`**

Evaluate each scenario:
1. At `10:00`, CPU averages `82%` from `10:00` to `10:10`. Scale-out triggers at `10:10`, bringing instances from `2` to `[ 3 | 4 | 6 ]`.
2. At `10:12`, CPU spikes to `90%` for 1 minute. Does another scale-out trigger at `10:12`? `[ Yes | No — both Cooldown (5 min) and Duration (10 min) prevent it ]`
3. If Azure Monitor loses metric telemetry temporarily (unavailable data), how many instances does VMSS fall back to? `[ 0 | 2 (Default) | 10 (Maximum) ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`4`** (`2 + 2 = 4`)
  2. **No — both Cooldown (5 min) and Duration (10 min) prevent it** (cooldown blocks new scale actions until `10:15`, and the duration requires a 10-minute average!)
  3. **`2 (Default)`** — Whenever metrics are unavailable/unknown, Azure Autoscale falls back to the **Default instance count** (`2`)!

</details>

---

### Question 7 — Single Choice (Expanding a Managed OS/Data Disk Online vs. Offline)
A Windows Server 2022 VM `vm-files` is running out of space on its **128 GB Premium SSD Data Disk (`F:\`)**. You must expand it to **512 GB** cleanly. Which statement is **true**?

- A. You can expand a **data disk** from 128 GB to 512 GB **without deallocating `vm-files`** (if the disk/VM supports live resize), **and then** you must extend the NTFS partition inside Windows Disk Management (`diskpart` / `Resize-Partition`).
- B. Expanding the disk in the Azure Portal automatically expands the `F:\` NTFS filesystem inside Windows with zero OS action.
- C. Azure Managed Disks cannot be resized upward; you must attach a second disk and delete the old one.
- D. You can shrink a 512 GB Managed Disk back down to 128 GB in the Azure Portal anytime.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Azure supports **live expansion** of Managed Data Disks (without downtime for data disks in supported configs), **but** Azure only resizes the virtual block device—the admin must still extend the partition/filesystem inside the guest OS!
- **Why Distractors Fail:**
  - *B:* Azure never resizes guest OS filesystems/partitions automatically.
  - *C:* Managed Disks can be expanded upward (up to 32 TiB / 64 TiB Ultra).
  - *D:* **You CANNOT shrink** an Azure Managed Disk downward in place!

</details>

---

### Question 8 — Multiple Select (VMSS Uniform vs. Flexible Orchestration)
You are designing a new Virtual Machine Scale Set for a mission-critical stateful cluster that requires **mixing Spot and On-demand VMs**, **attaching standard standalone VMs into the scale set**, and scaling beyond **1,000 VMs**. Which **two** facts apply to **Flexible Orchestration** vs. **Uniform Orchestration**? (Choose two.)

- A. **Flexible Orchestration** treats each VM as a standard `Microsoft.Compute/virtualMachines` resource, allowing Spot + Pay-as-you-go mixes and attaching existing VMs.
- B. **Flexible Orchestration** spreads VMs across fault domains/Availability Zones automatically with support for up to 1,000+ VMs without Uniform's 100-VM single placement-group ceiling.
- C. **Uniform Orchestration** is required to mix Spot VMs and Pay-as-you-go VMs inside one scale set.
- D. **Flexible Orchestration** does not support Load Balancers or Availability Zones.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** **Flexible orchestration** is Microsoft's modern default for VMSS—each instance is a first-class VM resource supporting heterogeneous mixes (Spot + regular, attaching VMs) (**A**) and high scale across fault domains/zones (**B**).
- **Why Distractors Fail:**
  - *C:* Uniform uses an identical single VM model template and cannot mix Spot + regular VMs or attach standalone VMs.
  - *D:* Flexible natively supports Standard Load Balancer, Application Gateway, and Availability Zones.

</details>

---

### Question 9 — Single Choice (Azure Container Registry [ACR] Auth & Tasks)
Your Kubernetes (AKS) cluster `aks-prod` must pull private container images from Azure Container Registry `acrprod.azurecr.io` **without storing `acrprod` admin username/passwords or Kubernetes `imagePullSecrets`**. Meanwhile, `acrprod` should automatically rebuild your Docker image whenever you push a commit to GitHub. Which two ACR features accomplish this?

- A. Attach `acrprod` to `aks-prod` (`az aks update --attach-acr acrprod`, granting `aks-prod`'s kubelet Managed Identity the **`AcrPull`** role) + configure **ACR Tasks** (automated multi-step/git-commit trigger build).
- B. Enable the ACR **Admin user** account and paste the password into `values.yaml`.
- C. Set `acrprod` SKU to `Basic` and enable anonymous pull access.
- D. Use `az vm extension set` on AKS nodes manually.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** `--attach-acr` grants the AKS kubelet **Managed Identity** the **`AcrPull`** RBAC role (zero secrets!), and **ACR Tasks** automate cloud `docker build` / `push` on source commits or base-image updates.
- **Why Distractors Fail:**
  - *B:* ACR Admin user is discouraged in production (single shared credential).
  - *C:* Anonymous pull exposes private images (and requires Premium anyway, plus violates private auth).
  - *D:* Never manually tamper with AKS VMSS node extensions for ACR pulls.

</details>

---

### Question 10 — Build List / Sequence Ordering (Custom Script Extension / Run Command Troubleshooting)
A Linux VM `vm-web` has no public IP, no SSH port open, and fails to boot Apache due to a bad `/etc/httpd/conf/httpd.conf` edit. Using **Azure CLI `az vm run-command invoke`**, place the **4 steps** in order to repair it without opening SSH or deploying Bastion:

**Pool:**
1. Verify your account holds **`Virtual Machine Contributor`** (which includes `Microsoft.Compute/virtualMachines/runCommand/action`) on `vm-web`.
2. Verify the **Azure VM Agent (`waagent`)** is running and healthy (`az vm get-instance-view`), because `run-command` executes via the VM Agent.
3. Run `az vm run-command invoke -g rg-web -n vm-web --command-id RunShellScript --scripts "cp /etc/httpd/conf/httpd.conf.bak /etc/httpd/conf/httpd.conf && systemctl restart httpd"`.
4. Inspect the JSON `value[0].message` stdout/stderr output to confirm `httpd` restarted cleanly.
5. *(Distractor)* Open inbound TCP port `22` to `0.0.0.0/0` in the NSG first so `run-command` can connect.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Distractor Fails:** `az vm run-command` works through the **Azure VM Agent** over the Azure control plane—it does **NOT** require inbound SSH/RDP ports or a Public IP!

</details>

---

### Question 11 — Hotspot: Bicep Scopes & `existing` Keyword Completion
You are writing a Bicep template deployed at Resource Group scope (`rg-app`) that must look up an **already-existing Virtual Network** (`vnet-shared`) located in a **different Resource Group (`rg-net`)**, and output the subnet ID without modifying `vnet-shared`. Complete the Bicep snippet:

```bicep
resource vnetShared 'Microsoft.Network/virtualNetworks@2023-09-01' [ Dropdown 1 ] = {
  name: 'vnet-shared'
  [ Dropdown 2 ]: resourceGroup('rg-net')
}

output appSubnetId string = vnetShared.properties.subnets[0].id
```

1. **Dropdown 1:** `existing` | `readonly` | `external`
2. **Dropdown 2:** `location` | `scope` | `parent`
3. Which deployment command previews changes **without modifying** Azure resources?
   `[ az deployment group validate | az deployment group what-if | az deployment group create --no-wait ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `existing` (references an already-deployed resource read-only without redeploying it)
  - **Dropdown 2:** `scope` (`scope: resourceGroup('rg-net')` resolves cross-resource-group or cross-subscription existing resources!)
  - **Command:** `az deployment group what-if` (`validate` only checks template syntax/arm schema, whereas `what-if` shows exact Create/Modify/Delete diff!).

</details>

---

### Question 12 — Single Choice (App Service Custom Domain & Managed Certificate)
You host `app-portal` on an App Service Plan (`Standard S1`) and want to bind **`portal.contoso.com`** with a **free App Service Managed Certificate (TLS)**. Before Azure allows adding the hostname and issuing the managed certificate, which DNS record must you create in your DNS provider?

- A. A `CNAME` record mapping `portal.contoso.com` → `app-portal.azurewebsites.net` (or an `A` record + `asuid.portal` `TXT` domain verification record)
- B. An `MX` record pointing to `smtp.contoso.com`
- C. A `PTR` reverse DNS record pointing to `127.0.0.1`
- D. A `SRV` record on port `3389`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** App Service custom domain verification requires either a `CNAME` (`portal` → `<app>.azurewebsites.net`) or an `A` record + **`asuid.<subdomain>` `TXT`** verification record; App Service Managed Certificates also require `Standard` (or `Basic` for custom domains, wait: Free Managed Certs work on `Basic`+ for standard SNI TLS, and custom domains require `Shared`+)—with the DNS record actively resolving publicly before binding!
- **Why Distractors Fail:**
  - *B, C, D:* `MX` (mail), `PTR` (reverse IP), and `SRV` (service discovery) do not verify App Service HTTP hostnames.

</details>

---

### Question 13 — Drag-and-Drop Matching (Compute Services Selection)
Match each workload requirement to the **most appropriate** Azure compute option.

**Options:** `Azure Virtual Machines` | `Azure Container Instances (ACI)` | `Azure Container Apps` | `Azure App Service` | `Azure Batch`

| Workload Requirement | Correct Match |
| :--- | :--- |
| 1. Run a legacy Windows COM+ application requiring full kernel driver installation and RDP administrative access. | *(Match)* |
| 2. Execute 500 parallel scientific Monte Carlo simulations across a pool of Spot Linux compute nodes scheduled automatically. | *(Match)* |
| 3. Run a single ad-hoc container script for 90 seconds triggered by a Logic App, billed per second with zero cluster setup. | *(Match)* |
| 4. Host a managed Python FastAPI web backend with built-in Entra Easy Auth, staging slots, and custom TLS. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Azure Virtual Machines** (requires full OS/kernel driver access)
  2. **Azure Batch** (massive parallel HPC job scheduling with Spot pools)
  3. **Azure Container Instances (ACI)** (fastest isolated single/group container execution)
  4. **Azure App Service** (managed PaaS web/API hosting with slots + built-in auth)

</details>

---

### Question 14 — Multiple Select (App Service Automatic Backup Constraints)
You configure **App Service Automated Backups** for `app-store` (`Standard S1`) backed by an **Azure SQL Database** (accessible only via Private Endpoint) and a Storage Account `stbackups`. Which **two** limitations/requirements of App Service Backup apply? (Choose two.)

- A. App Service Backup requires **Standard, Premium, or Isolated** tier (unavailable on Free/Shared/Basic) and stores snapshots up to **10 GB** total (app content + included DB).
- B. Databases protected behind a **VNet / Private Endpoint firewall** cannot be backed up directly by standard App Service Backup (use native **Azure SQL Automated Backups** instead; exclude the DB from App Service Backup).
- C. App Service Backup can back up up to 500 GB of local files into an Archive Blob container.
- D. App Service Backup works on the Free (`F1`) tier.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Classic AZ-104 App Service Backup traps: (1) requires **Standard+** tier and has a **10 GB** size cap (**A**); (2) App Service Backup does **not** support backing up databases over Private Endpoints/firewalled VNets—you must use native SQL backups (**B**).
- **Why Distractors Fail:**
  - *C, D:* 10 GB is the hard limit (not 500 GB), and Free (`F1`) tier does not support backups.

</details>

---

### Question 15 — Single Choice (VM Proximity Placement Groups & Latency)
An enterprise deploys a 3-tier SAP ERP workload on Azure VMs (`vm-app1`, `vm-app2`, `vm-db1`) inside `East US Zone 1` and sees unexpected network latency between the app VMs and database VM because Azure placed them on distant racks inside Zone 1. How do you ensure Azure physically collocates `vm-app1`, `vm-app2`, and `vm-db1` **as close together as possible** (same spine/datacenter fabric) for ultra-low inter-VM latency?

- A. Put all three VMs into the same Proximity Placement Group (PPG) (and redeploy/stop-deallocate if moving existing VMs into it).
- B. Put the three VMs into three *different* Availability Zones (`Zone 1`, `Zone 2`, `Zone 3`).
- C. Enable Azure Traffic Manager across East US and West US.
- D. Place the VMs in three separate Resource Groups.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** A **Proximity Placement Group (PPG)** forces Azure compute fabric to co-locate VMs/VMSS physically in the same datacenter spine/building to minimize inter-VM network latency (often paired with Accelerated Networking).
- **Why Distractors Fail:**
  - *B:* Spreading across different Availability Zones **increases** physical distance and latency (trading latency for zonal fault isolation).
  - *C, D:* Traffic Manager is DNS routing across regions; Resource Groups have zero effect on physical hardware placement.

</details>

---

### Question 16 — Build List / Sequence Ordering (Moving a Standalone VM into an Availability Set)
A production Windows VM `vm-erp-01` was accidentally deployed as a standalone single-instance VM without an **Availability Set** (and without Availability Zones). You must place `vm-erp-01` into a new Availability Set `avail-erp` (3 Fault Domains, 20 Update Domains) **without losing any OS or Data disk state or changing its private IP address**. Because `availabilitySet.id` is an immutable creation-time VM property, place the **4 required steps** in exact order:

**Candidate Steps:**
1. Record `vm-erp-01`'s VM size, NIC settings, and Managed OS/Data Disk names, then **delete the `vm-erp-01` VM resource ONLY** while ensuring its Managed Disks and NIC are **not** deleted (`Delete with VM` unchecked).
2. Create Availability Set `avail-erp` in the same Resource Group and Region (`Aligned` / Managed Disks mode).
3. Recreate `vm-erp-01` specifying `avail-erp`, attaching the **existing Managed OS Disk**, **existing Data Disks**, and the **existing NIC**.
4. Verify boot diagnostics and guest OS services inside the newly recreated `vm-erp-01`.
5. *(Distractor)* Run `az vm update -g rg-erp -n vm-erp-01 --set availabilitySet.id=...` while `vm-erp-01` is running.
6. *(Distractor)* Run `sysprep /generalize` inside `vm-erp-01` before deleting the VM wrapper.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4** *(Note: Step 2 can also run right before Step 1; both precede Step 3!)*
- **Why Correct:** Classic AZ-104 compute rule (also highlighted in Azure technical interviews): **An existing VM CANNOT be added to an Availability Set after creation** (`az vm update` fails!). You must delete the VM compute wrapper while **preserving its Managed Disks and NIC**, then recreate the VM inside the target Availability Set attached to those exact disks and NIC.
- **Why Distractor 6 Fails Catastrophically:** Running `sysprep /generalize` wipes the machine SID, hostname, and local state—you want a **specialized** disk swap/re-attach, NOT image generalization!

</details>

---

### Question 17 — Single Choice (Capturing Generalized vs. Specialized Images in Azure Compute Gallery)
You customize a golden Ubuntu 24.04 LTS reference VM `vm-gold-01` with hardened CIS agents. You need to capture an image into an **Azure Compute Gallery** (formerly Shared Image Gallery) replicated across `East US`, `West Europe`, and `Southeast Asia` so DevOps teams can provision hundreds of **new** VMs with **unique hostnames, SSH keys, and admin usernames** specified at deployment time. What must you do, and what happens to `vm-gold-01`?

- A. Run `sudo waagent -deprovision+user` inside `vm-gold-01`, deallocate and mark it generalized (`az vm deallocate` + `az vm generalize`), and create a **Generalized** Image Definition & Image Version in Azure Compute Gallery; **`vm-gold-01` becomes permanently unusable and cannot be started again**.
- B. Capture a **Specialized** Image Version without deprovisioning; Azure will still prompt for new admin usernames and hostnames on every deployed VM.
- C. Copy `vm-gold-01`'s OS disk into an `Archive` blob container and mount it across regions.
- D. Run `sysprep` on Ubuntu Linux while the VM remains running.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. **Generalized images** (`waagent -deprovision+user` on Linux; `sysprep /generalize /oobe /shutdown` on Windows + `az vm generalize`) strip machine-specific account/hostname state so new VMs accept fresh OS profile parameters (`adminUsername`, SSH keys, `computerName`). Once generalized, **the source VM can never be booted again**!
  2. **Specialized images** retain the exact original hostname, local accounts, and machine SID (like a snapshot clone) and do **not** accept new OS provisioning credentials at create time.

</details>

---

### Question 18 — Hotspot: Bicep & ARM Deployment Modes + `az bicep` CLI Operations
Select the exact CLI command or deployment behavior for each ARM/Bicep administration scenario:

```text
1. Convert a legacy 900-line `azuredeploy.json` ARM template into a `.bicep` file for refactoring: [ az bicep decompile --file azuredeploy.json / az bicep build --file azuredeploy.json / az deployment group export ]
2. Preview exact resource creations, modifications, and deletions against live Azure state BEFORE executing a deployment: [ az deployment group what-if / az bicep lint / az policy state trigger-scan ]
3. Hazard of running `az deployment group create --mode Complete` on `rg-prod` with a Bicep file that only declares 1 Storage Account when `rg-prod` currently holds 14 VMs: [ ARM deletes all 14 existing VMs in rg-prod that are omitted from the template! / ARM ignores the 14 VMs and only updates the Storage Account / Deployment fails unless --force-purge is passed ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`az bicep decompile --file azuredeploy.json`** *(`decompile` converts ARM JSON → Bicep [best-effort]; `az bicep build` transpiles Bicep → ARM JSON!)*
  2. **`az deployment group what-if`** *(Executes server-side ARM preflight diff showing `+ Create`, `~ Modify`, `- Delete`, `= NoEffect`.)*
  3. **`ARM deletes all 14 existing VMs in rg-prod that are omitted from the template!`** *(`Incremental` [default] leaves undeclared resources untouched; **`Complete` mode deletes every resource in the target Resource Group not explicitly present in the template** unless protected by locks!)*

</details>

---

### Question 19 — Multiple Select (Moving Virtual Machines Across Resource Groups, Subscriptions, and Regions)
Which **three** statements accurately govern moving an Azure Virtual Machine (`vm-core-01`) across scopes? (Choose three.)

- A. Moving `vm-core-01` to a **different Subscription** requires both the source and destination subscriptions to exist in the **exact same Microsoft Entra ID tenant** at the time of the move.
- B. During a cross-Resource-Group or cross-Subscription move, **both the source and destination Resource Groups are locked against write/delete operations** (up to 4 hours) while existing running VMs continue serving traffic without downtime.
- C. Moving `vm-core-01` from `East US` to `West Europe` (**cross-region move**) cannot be performed with a simple `Move to another resource group` ARM metadata operation; it requires **Azure Resource Mover** (which replicates disks via ASR under the hood and provisions target-region networking/VMs).
- D. A VM attached to a Virtual Network in `rg-net` can be moved to `sub-02` while leaving its VNet behind in `sub-01`.
- E. Moving a VM to another Resource Group in the same subscription requires re-generalizing the OS with `sysprep`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B, C**
- **Why Correct:**
  - **A:** Cross-subscription moves strictly require **same Entra tenant**.
  - **B:** ARM control-plane metadata locks both RGs during move execution, while the data plane (running VM) stays online!
  - **C:** Physical datacenter region changes require **Azure Resource Mover** (not `az resource move`).
- **Why Distractors Fail:**
  - *D:* Fatal cross-subscription trap! A VM and its VNet **must reside in the same Subscription**—moving a VM across subscriptions requires moving its VNet and all NICs attached to that VNet **together in the same move operation**!
  - *E:* Same-region RG moves only update ARM resource IDs; the VM never even reboots.

</details>

---

### Question 20 — Single Choice (Azure Container Instances [ACI] Multi-Container Sidecar & Restart Policy Trap)
You deploy a **multi-container group** in **Azure Container Instances (ACI)** consisting of an `nginx` reverse-proxy container (exposing port `443`) and a Python `fastapi` container listening only on `127.0.0.1:8000`, sharing an `emptyDir` scratch volume. Which technical constraints apply to ACI Container Groups?

- A. Multi-container groups sharing `localhost` (`127.0.0.1`) network namespace and volumes are supported on **Linux** container groups; all containers in the group share a single lifecycle and **group-level Restart Policy** (`Always`, `OnFailure`, or `Never`), and deploying into an Azure Virtual Network subnet requires a **dedicated subnet delegated exclusively to `Microsoft.ContainerInstance/containerGroups`**.
- B. Each container in an ACI Container Group gets its own distinct Public IP address and independent OS kernel across different Availability Zones.
- C. ACI supports native KEDA HTTP scale-to-100 horizontal pod autoscaling and ingress traffic splitting across revisions out of the box.
- D. Multi-container sidecar groups in ACI only support Windows Server 2016 Nano containers.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. An **ACI Container Group** works just like a single **Kubernetes Pod**: **Linux** supports multi-container groups sharing a single IP address (`localhost` inter-container communication), port namespace, volumes, and group-level `restartPolicy` (`Always` for services, `OnFailure`/`Never` for batch jobs billed per second until stopped!).
  2. Injecting ACI into a VNet requires a subnet **delegated solely to `Microsoft.ContainerInstance/containerGroups`**.
- **Why Distractor C Fails:** KEDA autoscaling (`0..N` replicas) and revision traffic splitting belong to **Azure Container Apps (ACA)**, NOT raw ACI!

</details>

---

### Question 21 — Hotspot: Azure Container Apps (ACA) Revisions, Traffic Splitting & KEDA Scaling
Complete the **Azure Container Apps** configuration rules below for a microservice receiving bursty Azure Service Bus queue messages and HTTPS API calls:

```text
1. Revision Mode Required to Split 80% Live HTTPS Traffic to `rev-v1` and 20% Canary Traffic to `rev-v2` Simultaneously: [ Multiple active revisions mode / Single active revision mode / DaemonSet mode ]
2. Setting Required So Idle Background Worker Replicas Scale All the Way Down to Zero Cost Overnight (`0` pods) and Wake Automatically When 5 Messages Arrive in Service Bus: [ minReplicas: 0 + Custom KEDA azure-servicebus scale rule / minReplicas: 1 + CPU > 70% metric rule / AlwaysOn: true ]
3. Underlying Orchestration Foundation Abstracted by Azure Container Apps: [ Serverless Kubernetes + KEDA + Envoy + Dapr / Classic Cloud Services Web/Worker Roles / Service Fabric Windows Actor runtime ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`Multiple active revisions mode`** *(`Single` revision mode keeps only the latest revision active at 100% traffic; `Multiple` allows concurrent active revisions with weighted HTTP/TCP ingress traffic splitting for blue-green/canary rollouts!)*
  2. **`minReplicas: 0 + Custom KEDA azure-servicebus scale rule`** *(Note: CPU/Memory scaling rules **cannot** scale an app down to `0` replicas—only **HTTP/TCP concurrency** or event-driven **KEDA scalers** [Service Bus, Storage Queue, Event Hubs, Kafka] support `minReplicas: 0` scale-to-zero!)*
  3. **`Serverless Kubernetes + KEDA + Envoy + Dapr`**

</details>

---

### Question 22 — Hotspot: Yes/No 3-Statement Matrix (App Service Deployment Slot Swap "Sticky" Settings)
You run a production web app `webapp-checkout` on an App Service **`Standard S2`** plan with a `staging` deployment slot. You perform a **Slot Swap** (`staging` ↔ `production`). Select **Yes** if the configuration **swaps** (moves from `staging` into `production`), or **No** if the configuration stays **pinned ("sticky")** to its target slot by default.

| Setting / Configuration | Swaps with Deployment? (Yes / No) |
| :--- | :---: |
| 1. App Settings and Connection Strings that do **NOT** have the *"Deployment slot setting"* checkbox selected, WebJobs content, and the deployed container image tag / application code binaries. | ○ Yes / ○ No |
| 2. Custom Domain names, TLS/SSL certificate bindings, Scale-out/Autoscale rules, Always On, and System-Assigned Managed Identity Object ID. | ○ Yes / ○ No |
| 3. Virtual Network Integration, Private Endpoints, Hybrid Connections, IP Restrictions, and CORS rules. | ○ Yes / ○ No |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. No | 3. No**
- **Rationale (Official Microsoft Learn App Service Slot Swap Matrix):**
  1. **Yes (Swapped):** General framework settings, non-sticky App Settings/Connection Strings, public certificates, handler mappings, **WebJobs content**, and deployed site content/container image references all swap into production.
  2. **No (Not Swapped — Pinned to Slot):** Publishing endpoints, Custom Domain names, non-public TLS/SSL certificates & bindings, Scale settings, WebJobs schedulers, **Always On**, Diagnostic log settings, and **System-Assigned Managed Identity** never swap!
  3. **No (Not Swapped — Pinned to Slot):** **VNet Integration**, **Private Endpoints**, **Hybrid Connections**, **IP Restrictions**, and **CORS** always remain pinned to their respective slot so staging network isolation is never accidentally overwritten onto production.

</details>

---

### Question 23 — Single Choice (App Service Custom Container CI/CD Webhook & Managed Identity ACR Pull)
A Linux **Azure App Service** runs a custom container image `myacr.azurecr.io/payments-api:stable` stored in a private **Azure Container Registry (ACR)** where the **Admin user account is disabled** per enterprise security policy. Whenever a pipeline pushes a newly rebuilt `stable` image digest to `myacr`, the App Service still serves the old cached container until manually restarted. Which **two** configurations enable passwordless ACR pulls AND automatic zero-click container restarts upon new image pushes?

- A. Enable a **Managed Identity** on the App Service with the **`AcrPull`** role on `myacr` + set `acrUseManagedIdentityCreds = true`, AND enable **Continuous Deployment** (`DOCKER_ENABLE_CI = true`) registering the App Service webhook URL inside `myacr` webhooks.
- B. Enable the ACR Admin account and hardcode the ACR password inside `appsettings.json` inside the Docker image.
- C. Configure an Azure Storage Queue trigger on port `2375` of the App Service worker.
- D. Convert the App Service Plan from Linux to Windows `Free F1` SKU.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. Disabling the ACR Admin account eliminates shared registry passwords; setting **`acrUseManagedIdentityCreds = true`** on the App Service `siteConfig` + granting **`AcrPull`** RBAC to the App Service's System/User-Assigned Managed Identity enables secretless container pulls!
  2. Setting **`DOCKER_ENABLE_CI = true`** (Continuous Deployment in Deployment Center) exposes the App Service SCM webhook (`https://<scm-url>/docker/hook`) which ACR triggers automatically on `push` events to pull the updated image digest and recycle the container!

</details>

---

### Question 24 — Single Choice (Online / Fast VM OS Disk Rollback via Incremental Snapshot Swap)
Before applying a risky kernel security update on `vm-trading-01`, you take an **Incremental Managed Disk Snapshot** `snap-prepatch` of its OS disk `osdisk-01`. The kernel update corrupts boot drivers. What is the **fastest** administrative procedure to roll `vm-trading-01` back to `snap-prepatch` **without deleting the VM, losing its NIC/IP bindings, or losing its RBAC/Managed Identity Object ID**?

- A. Create a new Managed Disk `osdisk-restored` from `snap-prepatch` in the same Availability Zone as `vm-trading-01`, then run **Swap OS Disk** (`az vm update -g rg-prod -n vm-trading-01 --os-disk osdisk-restored`).
- B. Delete `vm-trading-01`, delete its NIC, and redeploy a blank Marketplace Ubuntu image.
- C. Directly attach the read-only snapshot resource ID `snap-prepatch` as LUN 0 data disk without creating a Managed Disk.
- D. Copy `snap-prepatch` to `Archive` blob storage and run `AzCopy sync` onto `C:\Windows`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Azure's **OS Disk Swap** (`az vm update --os-disk`) lets you replace a VM's OS disk directly with a Managed Disk provisioned from a snapshot/backup in seconds—preserving the VM resource ID, System-Assigned Managed Identity GUID, NIC/IP addresses, extensions metadata, and Availability Set/Zone placement! *(Remember: if the VM is pinned to Availability Zone 1, the replacement Managed Disk must also be created in Zone 1 or as `ZRS`!)*

</details>

---

### Question 25 — Drag-and-Drop Matching (Specialized Compute Hosting & Isolation Models)
Match each strict workload requirement to the exact Azure compute option.

| Workload Requirement | Compute Option |
| :--- | :--- |
| 1. Run Windows Server VMs using existing per-physical-socket on-premises licenses (**BYOL**) on a single-tenant physical server blade where **no other customer's VMs share the hardware** and you control the exact 35-day platform maintenance window. | `[ Option A ]` |
| 2. Run stateless batch rendering VMs at up to **90% discount** using spare Azure capacity, configured with `Deallocate` eviction policy so disks persist when capacity is reclaimed. | `[ Option B ]` |
| 3. Deploy a single-tenant, VNet-injected PaaS web hosting stamp with dedicated isolated workers and zero multi-tenant public inbound footprint for high-compliance enterprise web apps. | `[ Option C ]` |
| 4. Configure declarative startup configuration scripts or Linux packages automatically at VM boot via `cloud-init` user data without installing external configuration servers. | `[ Option D ]` |

*Choices:* `Azure Dedicated Host` | `Azure Spot Virtual Machines` | `App Service Environment v3 (ASE v3 — Isolated v2)` | `Cloud-init / Custom Data`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Azure Dedicated Host`** *(Dedicated physical server blade reserved exclusively for one organization, supporting physical core/socket BYOL + Azure Hybrid Benefit + manual maintenance control.)*
  - **2 → `Azure Spot Virtual Machines`** *(Supports `Deallocate` [default—keeps VM & disks to restart later] vs. `Delete` [deletes VM & ephemeral/attached disks on eviction].)*
  - **3 → `App Service Environment v3 (ASE v3 — Isolated v2)`** *(Single-tenant App Service deployment injected directly into a customer VNet subnet.)*
  - **4 → `Cloud-init / Custom Data`** *(Industry-standard declarative Linux first-boot provisioning supported natively across Azure Ubuntu/RHEL/Debian images.)*

</details>


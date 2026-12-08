# AZ-104 Exam Question Pattern Blueprint

> **Use with CrackLab:** This document captures the official Microsoft AZ-104 exam structure and can also be uploaded into CrackLab's **Resources / Exam Templates** to calibrate AI question generation.

---

## 1. Exam Specifications

| Attribute | Official AZ-104 Profile |
| :--- | :--- |
| **Exam Code & Name** | AZ-104: Microsoft Azure Administrator |
| **Difficulty Tier** | Associate (Hands-on Azure administration & troubleshooting) |
| **Exam Time / Seat Time** | **100 min** exam / **120 min** seat *(or **120 min** / **140 min** if labs included)* |
| **Question Count** | **40–60 questions** |
| **Passing Score** | **700 / 1000** (scaled) |
| **Open-Book MS Learn** | **Yes** (Built-in Microsoft Learn tab; restricted to `learn.microsoft.com`; no extra time added) |
| **Case Studies & Yes/No Series** | **Yes** — Case Studies & Yes/No series are **locked after submission** (no going back) |
| **Target Pace** | **~90 sec per standalone question**, reserving **15–20 min per Case Study** and **5–10 min for MS Learn lookups** |

---

## 2. Official Domain Weights

| Code | Domain | Weight |
| :--- | :--- | :---: |
| `AZ104-D1` | Manage Azure identities and governance | **20–25%** |
| `AZ104-D2` | Implement and manage storage | **15–20%** |
| `AZ104-D3` | Deploy and manage Azure compute resources | **20–25%** |
| `AZ104-D4` | Implement and manage virtual networking | **15–20%** |
| `AZ104-D5` | Monitor and maintain Azure resources | **10–15%** |

---

## 3. Question Format Distribution & Style

- **Single Choice / Scenario (~45–55%):** Multi-constraint administration scenarios (e.g., *"VM1 is in RG1 on VNet1; you need User1 to manage NICs without modifying VNet peering, using least privilege"*).
- **Case Studies (1–2 per exam, ~8–12 questions total):** Multi-tab enterprise environment (`Overview`, `Existing Environment`, `Requirements`, `Planned Changes`). **Irreversible once submitted.** Expect cross-domain dependencies (e.g., SKU restrictions in `Existing Environment` dictating networking/backup options).
- **Yes/No Problem-Solution Series (~10–15%):** 3–4 consecutive items with the same problem + different proposed fixes (`az` CLI command, NSG rule, RBAC role, or SKU change). **Irreversible per item.**
- **Hot Area (~15–20%):**
  - Completing ARM / Bicep JSON/Bicep parameters (`dependsOn`, `sku`, `accessTier`, `properties`)
  - Completing Azure CLI (`az network`, `az storage`, `az role`) or PowerShell (`New-Az*`, `Set-Az*`) cmdlets
  - Reading an NSG/Firewall/Route Table/RBAC exhibit to determine whether traffic or access is **Allowed** or **Denied**.
- **Multiple Select (~10–15%):** Choose 2–3 actions (*part of the solution* vs *complete solution*).
- **Drag-and-Drop & Build List (~10–15%):** Ordering steps (e.g., attach managed disk, configure Azure File Sync, set up Private Endpoint + Private DNS, restore VM via Recovery Services vault).

---

## 4. High-Frequency AZ-104 Admin Traps & Distractors

1. **RBAC vs. Entra ID Roles vs. Resource Locks:**
   - Entra ID roles (e.g., *User Administrator*, *Global Administrator*) govern **Microsoft Entra ID** objects; Azure RBAC roles (*Owner*, *Contributor*, *Reader*, *Storage Blob Data Contributor*) govern **Azure ARM resources**.
   - **Data plane vs. Control plane:** *Storage Account Contributor* manages the storage account **properties/keys**, NOT reading/writing blobs via Entra auth — you need *Storage Blob Data Reader/Contributor* for data-plane access.
   - **Locks override RBAC:** Even an *Owner* cannot delete a resource with a `CanNotDelete` lock until the lock is removed.
2. **RBAC Scope Inheritance & Deny Assignments:**
   - Role assignments are additive (`Management Group → Subscription → Resource Group → Resource`), EXCEPT **Azure Policy / Blueprint Deny assignments** which override RBAC allows.
3. **Storage Redundancy & Access Tiers:**
   - **LRS** (3 copies, 1 datacenter) < **ZRS** (3 AZs, 1 region) < **GRS / RA-GRS** (LRS + async copy to paired region) < **GZRS / RA-GZRS** (ZRS + paired region).
   - **You cannot convert directly between all redundancy types** without migration or specific Azure-supported paths; Archive tier **cannot** be read directly without **rehydration** (`Standard` vs `High` priority).
   - **Azure Files** requires SMB port **445** outbound (blocked by many ISPs — requires VPN/ExpressRoute/Private Endpoint) or REST/NFS depending on share type.
4. **Compute (VMs, VMSS, App Service, Containers):**
   - **Availability Sets** (fault domains + update domains, max 99.95% SLA) vs. **Availability Zones** (physically separate datacenters, 99.99% SLA). **Cannot add an existing VM to an Availability Set/Zone after creation** without recreating it from disk/snapshot.
   - **App Service Deployment Slots** require **Standard tier or higher** (Basic/Free/Shared do not support slots).
   - **ACI** (single/simple container groups, no autoscaling/ingress controller) vs. **Azure Container Apps / AKS** (microservices, scale-to-zero/KEDA, Kubernetes control).
5. **Virtual Networking & Routing Traps:**
   - **VNet Peering is non-transitive:** `A ↔ B` and `B ↔ C` does **NOT** allow `A ↔ C` unless routed through an NVA/Azure Firewall in `B` with UDRs + IP forwarding, or VPN gateway transit.
   - **Peering across overlapping IP CIDR ranges is forbidden.**
   - **NSG Evaluation:** Evaluated **twice** for inbound/outbound traffic when applied to both **Subnet** and **NIC** (Inbound: Subnet NSG first, then NIC NSG; Outbound: NIC NSG first, then Subnet NSG — **must be allowed by BOTH**). Lowest priority number wins (`100` beats `200`).
   - **Service Endpoints vs. Private Endpoints:** Service Endpoints keep the service's **public IP** over Azure backbone; **Private Endpoints** assign a **private IP inside your VNet** and require **Private DNS Zone** integration (`privatelink.*`).
6. **Backup & Site Recovery:**
   - **Recovery Services Vault** must be in the **same region** as VMs for **Azure Backup**, whereas for **Azure Site Recovery (DR)** the vault is in the **target (secondary) region**.
   - **Soft Delete** for Azure Backup retains backup data for 14 days after deletion unless explicitly disabled/purged.

---

## 5. Open-Book Microsoft Learn Strategy (AZ-104)

Because **Microsoft Learn** is open during AZ-104 **without extra clock time**:
- **Do NOT use MS Learn for concepts you already know** — treat it strictly as a **precision lookup** for:
  - Exact Azure CLI / PowerShell parameter names
  - Exact built-in RBAC role permissions (e.g., *Virtual Machine Contributor* vs *Network Contributor*)
  - SKU feature matrices (App Service tiers, Storage redundancy conversions, Load Balancer Basic vs Standard differences)
  - Exact Private DNS Zone names (`privatelink.blob.core.windows.net`, etc.)
- Cap any single MS Learn lookup at **≤ 60–90 seconds**; flag and move on if it takes longer.

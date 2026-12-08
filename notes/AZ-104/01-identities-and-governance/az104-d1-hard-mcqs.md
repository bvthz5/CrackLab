# AZ-104 Domain 1 Brutal MCQs: Manage Azure Identities and Governance (25 Questions)

- **Exam:** AZ-104 — Microsoft Azure Administrator Associate (`AZ104-D1`, 20–25% Weight)
- **Difficulty:** Brutal / Edge-Case & RBAC/Policy Precision (No duplicates from `az104-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Multiple Select, Irreversible Yes/No Series, Hot Area (CLI / PowerShell / Policy JSON), Build List, Drag-and-Drop

---

### Question 1 — Single Choice (Dynamic Group Membership & Licensing Trap)
You need to create a Microsoft Entra security group `grp-seattle-devs` that **automatically** adds any user whose `City` attribute equals `Seattle` AND `Department` equals `Engineering`—while excluding guest (`#EXT#`) users. Which group configuration and syntax are required?

- A. Assigned membership group with a daily Azure Automation runbook
- B. **Dynamic User** membership rule: `(user.city -eq "Seattle") -and (user.department -eq "Engineering") -and (user.userType -eq "Member")` (requires **Microsoft Entra ID P1 or P2** licenses for covered users)
- C. Dynamic Device membership rule using `device.physicalIds`
- D. Dynamic User membership rule on Microsoft Entra ID Free tier: `(user.city == "Seattle") && (user.department == "Engineering")`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Entra Dynamic Groups require **P1 or P2** licensing and use PowerShell-style operators (`-eq`, `-and`, `-ne`), NOT C-style `==` / `&&`. Filtering `user.userType -eq "Member"` cleanly excludes B2B guest users.
- **Why Distractors Fail:**
  - *A:* Unnecessary manual scripting when native Dynamic Groups exist.
  - *C:* `device.physicalIds` targets devices, not user `City`/`Department`.
  - *D:* Two errors: Dynamic Groups are **not** available on Microsoft Entra ID Free, and `==` / `&&` is invalid Entra rule syntax.

</details>

---

### Question 2 — Hotspot: Azure Policy JSON & Effect Completion
Examine this custom Azure Policy rule designed to **inject a missing tag `CostCenter: UNASSIGNED`** automatically onto newly created/updated Resource Groups without blocking deployments:

```json
{
  "if": {
    "allOf": [
      {
        "field": "type",
        "equals": "Microsoft.Resources/subscriptions/resourceGroups"
      },
      {
        "field": "[ Dropdown 1 ]",
        "exists": "false"
      }
    ]
  },
  "then": {
    "effect": "[ Dropdown 2 ]",
    "details": {
      "roleDefinitionIds": [
        "/providers/Microsoft.Authorization/roleDefinitions/[ Dropdown 3 ]"
      ],
      "operations": [
        {
          "operation": "addOrReplace",
          "field": "tags['CostCenter']",
          "value": "UNASSIGNED"
        }
      ]
    }
  }
}
```

- **Dropdown 1:** `tags['CostCenter']` | `name` | `location`
- **Dropdown 2:** `deny` | `append` | `modify`
- **Dropdown 3:** `b24988ac-6180-42a0-ab88-20f7382dd24c` (`Contributor`) / `4a9ae827-6dc8-4573-8ac7-8239d42aa03f` (`Tag Contributor`) | `acdd72a7-3385-48ef-bd42-f606fba81ae7` (`Reader`)

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `tags['CostCenter']`
  - **Dropdown 2:** `modify` (`operations: [{ operation: "addOrReplace", ... }]` and `roleDefinitionIds` belong strictly to the **`modify`** effect! `append` has no `operations` or `roleDefinitionIds` and cannot remediate existing resources!)
  - **Dropdown 3:** **`Tag Contributor`** (or `Contributor`; `Reader` lacks permission to write tags during remediation!)

</details>

---

### Question 3 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** Company A (`tenantA.onmicrosoft.com`) acquires Company B. Your admin account `admin@tenantA.onmicrosoft.com` holds **`Global Administrator`** in Entra ID for Tenant A, and **`Owner`** on Subscription `Sub1`. You need to **move Subscription `Sub1`** into a **new Management Group `mg-finance`** in Tenant A, and ensure `user1@tenantA.onmicrosoft.com` can read costs across `mg-finance`.

**Proposed Solution:** Because you are `Global Administrator`, you open *Management Groups* directly without elevating access and create `mg-finance`.

Does this work if `Global Administrator` has never elevated access to Azure ARM root?

- A. Yes (assuming `User Access Administrator` at root `/` is **already** enabled or `Owner` at root MG suffices; wait—check default behavior!)
- B. No (by default, a `Global Administrator` does **NOT** automatically have permissions to create top-level Management Groups under the Tenant Root Group `/` unless they hold `Owner`/`Contributor`/`User Access Administrator` on Tenant Root `/` or toggle **Access management for Azure resources**)

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Classic AZ-104 identity boundary trap! Microsoft Entra **`Global Administrator`** does **NOT** inherently grant Azure Resource Manager permissions on the Tenant Root Management Group (`/`)! By default, creating top-level Management Groups requires **Elevation of Access** (*Entra ID → Properties → Access management for Azure resources = Yes*) to temporarily receive `User Access Administrator` at `/`, or already holding `Management Group Contributor` / `Owner` on the Tenant Root Group.

</details>

---

### Question 4 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same setup (`Sub1` needs to move into `mg-finance`, and `user1` needs cost read access across `mg-finance`). Assume `mg-finance` now exists.

**Proposed Solution:** You elevate access (`Access management for Azure resources = Yes`), verify you hold `Owner` on `Sub1` and `Management Group Contributor` on `mg-finance`, move `Sub1` under `mg-finance`, and assign `user1` the **`Cost Management Reader`** role at `mg-finance`.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** Moving a subscription into a Management Group requires write permission on both the subscription (`Owner` or `Contributor`) and target Management Group (`Management Group Contributor` or `Owner`). Assigning **`Cost Management Reader`** at `mg-finance` gives least-privilege cost visibility across all subscriptions under `mg-finance`.

</details>

---

### Question 5 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same setup (`Sub1` moved to `mg-finance`). Now you also want `user1` to transfer `Sub1` into a **different Microsoft Entra ID tenant (`tenantB`)**, so you assign `user1` the **`Contributor`** role on `Sub1`.

Does assigning `Contributor` allow `user1` to change `Sub1`'s Entra directory?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Changing a subscription's Microsoft Entra ID directory requires **`Owner`** (or Account Administrator / Billing Owner) permissions—`Contributor` cannot change RBAC or change the subscription's Entra tenant!

</details>

---

### Question 6 — Single Choice (RBAC Role Assignment Conditions — ABAC)
Storage account `stfin` holds thousands of blobs inside container `invoices`. You want `app-auditor` to read **only** blobs tagged with index tag `Department = Finance` inside `stfin`, without maintaining 50 separate containers or custom scripts. Which Azure RBAC feature allows filtering blob access based on **blob index tags**?

- A. Azure Policy `Audit` assignment
- B. **Azure RBAC Role Assignment Condition (ABAC)** added to `Storage Blob Data Reader` checking `@Resource[Microsoft.Storage/storageAccounts/blobServices/containers/blobs:tags] ForAnyOf:AllValuesMatch` (`Department == 'Finance'`)
- C. Resource Lock (`ReadOnly`) on `stfin`
- D. Management Group inheritance

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Azure Attribute-Based Access Control (ABAC) / RBAC Conditions** on Storage data-plane roles (`Storage Blob Data Reader`/`Contributor`/`Owner`) allow fine-grained filtering by container name, blob path prefix, or **blob index tags**.
- **Why Distractors Fail:**
  - *A, C, D:* Policy, Resource Locks, and Management Groups cannot filter individual blob reads by blob index tags.

</details>

---

### Question 7 — Multiple Select (Entra Self-Service Password Reset & Auth Methods)
You enable **Self-Service Password Reset (SSPR)** for `grp-sales` in Microsoft Entra ID, requiring **2 authentication methods** to reset a password, while allowing **on-premises AD password writeback** so users' new cloud passwords sync back to local Active Directory. Which **two** prerequisites/configurations are mandatory? (Choose two.)

- A. **Microsoft Entra ID P1 or P2** (or M365 Business Premium) licensing for SSPR password writeback + **Microsoft Entra Connect Cloud Sync / Connect Sync** with **Password Writeback** enabled.
- B. Configure **Number of methods required to reset = 2** and select at least 2 allowed methods (e.g., Authenticator app, SMS, Email) in Entra Authentication Methods / SSPR.
- C. Enable **Active Directory Federation Services (AD FS)** on every Windows 11 client.
- D. Assign every sales user the `Password Administrator` role.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** SSPR writeback to on-prem AD requires **Entra ID P1/P2** + **Entra Connect Password Writeback** (**A**), and requiring 2 methods means configuring `Number of methods = 2` with ≥ 2 enabled methods (**B**).
- **Why Distractors Fail:**
  - *C:* AD FS is not required for SSPR Password Writeback.
  - *D:* `Password Administrator` lets a user reset *other* users' passwords—never assign it to end users!

</details>

---

### Question 8 — Single Choice (Deny Assignment & Blueprint/Deployment Stack Trap)
An administrator holds the **`Owner`** role on Subscription `sub-prod`. Yet when they attempt to delete `vnet-core` inside `rg-core`, the operation fails with `AuthorizationFailed / DenyAssignment` even though **no Resource Locks** exist on `rg-core` or `vnet-core`. What is blocking the `Owner`?

- A. An **Azure Deployment Stack** (with `--deny-settings-mode denyDelete`) or **Azure Managed Application / Blueprint** **Deny Assignment** at `rg-core`
- B. A `Storage Blob Data Reader` assignment
- C. A Microsoft Entra Conditional Access policy
- D. An Azure Monitor Alert Rule

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Deny Assignments** (created by **Azure Deployment Stacks**, Azure Managed Applications, or Blueprints) override **all** RBAC `Allow` permissions—including **`Owner`**—without showing up as a standard Resource Lock.
- **Why Distractors Fail:**
  - *B, C, D:* Data-plane roles, Conditional Access, and Alert Rules do not produce an ARM `DenyAssignment` error on VNet deletion.

</details>

---

### Question 9 — Build List / Sequence Ordering (Moving Resources Across Subscriptions)
You must move an Azure Virtual Machine `vm-app` (and its attached Managed Disk, NIC, Public IP, and VNet) from `sub-dev` to `sub-prod` within the **same Microsoft Entra tenant**, where `vm-app`'s Resource Group has a `CanNotDelete` lock. Place the **4 required steps** in order:

**Pool:**
1. Verify all resources in the move are supported for cross-subscription move and remove the **`CanNotDelete` lock** (resource moves fail if locks exist on the source/target scope).
2. Ensure your account has `Microsoft.Resources/subscriptions/resourceGroups/moveResources/action` (`Owner` or `Contributor`) on **both** `sub-dev` (source RG) and `sub-prod` (target RG).
3. Execute the move via Portal / `Move-AzResource` / `az resource move`, moving **all dependent resources together** (VNet + NIC + Disk + VM).
4. Reapply the `CanNotDelete` lock on the target Resource Group in `sub-prod`.
5. *(Distractor)* Delete the VM and recreate it in `sub-prod` because VMs cannot move across subscriptions.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **2 → 1 → 3 → 4** (or `1 → 2 → 3 → 4`)
- **Why Important:** Resource moves **fail** if a Resource Lock exists on the resources/RG, AND dependent resources (VM + OS/Data Disks + NIC + VNet if in same move scope) must be moved cleanly with permissions on both source and destination.

</details>

---

### Question 10 — Drag-and-Drop Matching (Microsoft Entra ID Directory Roles vs. Azure RBAC)
Match each task to the **least-privileged built-in role** (`Entra Role` or `Azure RBAC`).

**Options:** `User Administrator (Entra ID)` | `User Access Administrator (Azure RBAC)` | `Contributor (Azure RBAC)` | `Global Reader (Entra ID)` | `Security Reader (Azure RBAC)`

| Task | Correct Match |
| :--- | :--- |
| 1. Create and delete Microsoft Entra ID users and groups, and reset passwords for non-admin users. | *(Match)* |
| 2. Assign Azure RBAC roles (`Reader`, `Contributor`) on an Azure Subscription without being able to create or delete VMs/Storage themselves. | *(Match)* |
| 3. Create, modify, and delete VMs, VNets, and Storage Accounts in `rg-app`, without being able to assign RBAC permissions to others. | *(Match)* |
| 4. View Microsoft Entra ID users, groups, Conditional Access policies, and sign-in logs across the tenant in read-only mode. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **User Administrator (Entra ID)**
  2. **User Access Administrator (Azure RBAC)**
  3. **Contributor (Azure RBAC)**
  4. **Global Reader (Entra ID)**

</details>

---

### Question 11 — Single Choice (Bulk User Creation & B2B Guest Restrictions)
You need to invite **300 external partner consultants** as B2B guests using a single CSV import in the Microsoft Entra admin center, AND ensure B2B guest users **cannot** invite other external guests or enumerate all users/groups in your directory. Which **two** settings/actions apply? *(Select the single best combined choice.)*

- A. Use **Bulk invite** CSV template in Entra ID Users (`Email, InviteRedirectURL`), and set **External collaboration settings → Guest user access** to *"Guest user access is restricted to properties and memberships of their own directory objects"* + **Guest invite settings** to *"Only users assigned to specific admin roles can invite guest users"*.
- B. Use **Bulk create** CSV template (which creates local Member accounts, not B2B guests) and assign Guests the `Directory Readers` role.
- C. Create a `CanNotDelete` lock on Microsoft Entra ID.
- D. Use `az vm create` for each partner.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Entra distinguishes **Bulk create** (Member accounts) from **Bulk invite** (B2B guests). Restricting **External collaboration settings** locks down guest directory enumeration and blocks guests from inviting further guests.
- **Why Distractors Fail:**
  - *B:* Bulk create makes Member accounts (not B2B guests), and `Directory Readers` *expands* enumeration instead of restricting it.
  - *C, D:* Invalid operations.

</details>

---

### Question 12 — Hotspot: Azure CLI RBAC & Resource Lock Inspection
Complete the Azure CLI commands to:
1. List all Role Assignments for `rg-prod`:
   `az role assignment [ Dropdown 1 ] --resource-group rg-prod --include-inherited`
2. Create a `CanNotDelete` lock named `lock-sql` on `rg-prod`:
   `az lock create --name lock-sql --resource-group rg-prod --lock-type [ Dropdown 2 ]`
3. Trigger an immediate Azure Policy compliance evaluation scan on `rg-prod`:
   `az policy state [ Dropdown 3 ] --resource-group rg-prod`

- **Dropdown 1:** `list` | `show` | `create`
- **Dropdown 2:** `CanNotDelete` | `ReadOnly` | `DenyDelete`
- **Dropdown 3:** `trigger-scan` | `list` | `remediate`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **Dropdown 1:** `list`
  - **Dropdown 2:** `CanNotDelete`
  - **Dropdown 3:** `trigger-scan` (`az policy state trigger-scan` forces an on-demand compliance scan rather than waiting up to 24 hours).

</details>

---

### Question 13 — Single Choice (Entra Joined vs. Hybrid Joined vs. Registered)
A company has **100% cloud-native** laptops with **no on-premises Active Directory Domain Services (AD DS)** and wants employees to sign into Windows 11 using their **Microsoft Entra ID** credentials, enforce **BitLocker recovery key backup to Entra ID**, and manage devices with **Microsoft Intune**. Which device identity state should you use?

- A. Microsoft Entra registered
- B. **Microsoft Entra joined**
- C. Microsoft Entra hybrid joined
- D. Workgroup local accounts only

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. Microsoft Entra joined**
- **Why Correct:** **Microsoft Entra joined** is for corporate-owned devices in cloud-only (or cloud-first) organizations with no on-prem AD DS required—enabling Windows sign-in with Entra credentials, MDM/Intune enrollment, and BitLocker key escrow in Entra ID.
- **Why Distractors Fail:**
  - *A:* **Entra registered** is for BYOD / personal devices (uses personal/local Windows login, not corporate Entra login).
  - *C:* **Hybrid joined** requires an on-premises Active Directory domain (`AD DS`) + Entra Connect.
  - *D:* Local workgroup accounts have no centralized Entra/Intune management.

</details>

---

### Question 14 — Multiple Select (Azure Policy Scopes & Exclusions)
You assign an Azure Policy Initiative at Management Group `mg-corp` enforcing **allowed VM SKUs** across 12 subscriptions (`sub-01` through `sub-12`). However, one specific sandbox Resource Group `rg-gpu-lab` inside `sub-03` needs temporary permission to deploy GPU VMs (`Standard_NC6s_v3`). Which **two** approaches grant the exception cleanly without weakening `mg-corp` for the other 11 subscriptions? (Choose two.)

- A. Add `rg-gpu-lab` to the **Exclusions** list on the `mg-corp` policy assignment.
- B. Create a **Policy Exemption** (`Exempt` / `Waiver`) scoped directly to `rg-gpu-lab` with an explicit **expiration date**.
- C. Remove the Initiative from `mg-corp` completely.
- D. Assign `Owner` on `rg-gpu-lab` to the lab users (policies ignore Owners).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Azure Policy supports **Exclusions** on the assignment (**A**) and time-bound **Policy Exemptions** (**B**, preferred for audit trails and auto-expiry!).
- **Why Distractors Fail:**
  - *C:* Removes governance across all 12 subscriptions.
  - *D:* Classic trap—Azure Policy applies equally to `Owner`!

</details>

---

### Question 15 — Single Choice (Cost Management Exports & Budget Scopes)
A finance controller wants automated **daily CSV cost usage exports** delivered into an Azure Storage Account `stbilling` for Power BI ingestion, **AND** wants an automated Azure Automation Runbook to **deallocate all dev VMs** if `rg-dev` exceeds \$1,500 in a billing month. Which two Azure Cost Management features execute these?

- A. Cost Management Exports (scheduled daily CSV to `stbilling`) + Budget Alert at `rg-dev` scope linked to an Action Group calling the Automation Runbook
- B. Azure Pricing Calculator + `CanNotDelete` lock
- C. TCO Calculator + Azure Advisor Security recommendations
- D. Azure Policy `Deny` effect on `Microsoft.Consumption/budgets`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Scheduled Exports** push daily/monthly amortized/actual CSV/Parquet cost data to Blob Storage, and **Cost Budgets** trigger **Action Groups** (including Automation Runbooks, Logic Apps, or Functions) when actual/forecasted thresholds are crossed.
- **Why Distractors Fail:**
  - *B, C, D:* Calculators are pre-deployment estimators; Advisor doesn't auto-run shutdown runbooks on budget thresholds; blocking budgets with Policy does nothing for exports or shutdowns.

</details>

---

### Question 16 — Hotspot: Yes/No 3-Statement Matrix (Management Group Hierarchy Limits & Root Access Elevation)
Your enterprise is designing a **Management Group** hierarchy inside Microsoft Entra tenant `contoso.onmicrosoft.com`. Select **Yes** if the statement is true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. A single Microsoft Entra directory supports up to **10,000 Management Groups** organized up to **6 levels of depth**, excluding the **Tenant Root Group** level and the **Subscription** level. | ○ | ○ |
| 2. A user holding the Microsoft Entra **Global Administrator** role automatically has the Azure RBAC `Owner` role on every Azure Subscription in the tenant by default without toggling any setting. | ○ | ○ |
| 3. Every new Azure Subscription created in the tenant is placed under the **Tenant Root Group** initially unless a different default Management Group is configured by a hierarchy administrator. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. No | 3. Yes**
- **Rationale:**
  1. **Yes:** Exact AZ-104 architectural limits: **10,000 Management Groups** max per tenant, **6 hierarchy levels deep** (not counting the Root Management Group at the top or Subscriptions at the bottom).
  2. **No:** Brutal AZ-104 security boundary trap! A **Global Administrator** has **zero** Azure RBAC permissions on subscriptions by default. When emergency access is required, the Global Admin must explicitly toggle **"Access management for Azure resources"** in Microsoft Entra ID Properties, which temporarily grants them the **`User Access Administrator`** role (NOT `Owner`!) at the **Root scope (`/`)**.
  3. **Yes:** All subscriptions default to the **Tenant Root Group** until moved or redirected via default MG settings.

</details>

---

### Question 17 — Single Choice (Administrative Units [AUs] & Restricted Management Trap)
Contoso has 18,000 users in a single Microsoft Entra ID P1 tenant. You must grant `regional-it@contoso.com` permission to reset passwords and manage user properties **exclusively for the 950 users in the Germany subsidiary**, while **also preventing tenant-wide `User Administrators`** from resetting passwords for a separate 15-person Executive Board group. Which two Microsoft Entra features must you implement?

- A. Create two Resource Groups (`rg-germany` and `rg-exec`) and assign Azure RBAC `Contributor` and `ReadOnly` locks.
- B. Create a standard **Administrative Unit (AU)** containing the Germany users (assigning `User Administrator` / `Helpdesk Administrator` scoped to that AU to `regional-it`), and place the Executive Board users into a **Restricted Management Administrative Unit**.
- C. Deploy two separate Microsoft Entra Domain Services forests in Germany West Central and East US.
- D. Assign an Azure Policy `Deny` effect on `Microsoft.Graph/users/authentication` at the Root Management Group.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:**
  1. **Administrative Units (AUs)** partition Microsoft Entra directory administration (Users, Groups, Devices) so directory roles like `Helpdesk Administrator` or `User Administrator` apply **only** to members of that AU.
  2. **Restricted Management Administrative Units** go one step further: they block **tenant-level** administrators (such as tenant-wide `User Administrators` or `Helpdesk Administrators`) from modifying protected VIP/executive accounts unless explicitly assigned a role scoped directly to that restricted AU!
- **Why Distractors Fail:**
  - *A & D:* Resource Groups, Azure RBAC, Resource Locks, and Azure Policy operate on the **Azure Resource Manager (ARM)** plane—they do **not** scope Microsoft Entra directory user/password administration.
  - *C:* Entra Domain Services provides Kerberos/LDAP for legacy VMs, not scoped Entra directory delegation.

</details>

---

### Question 18 — Single Choice (Entra External ID B2B Guest Invitation Governance)
Security auditors discover that standard non-admin employees have been inviting external Gmail and contractor accounts into the corporate Microsoft Entra tenant, and guests have been browsing the full employee directory attributes. You need to ensure **only** users assigned a specific least-privilege directory role can invite B2B guests, **restrict** invitations strictly to `@fabrikam.com`, and **limit** guests so they can view only their own profile properties. Which three External Collaboration settings achieve this?

- A. Set *Guest invite settings* to *Only users assigned to specific admin roles can invite guest users* (assigning the **`Guest Inviter`** role), configure *Collaboration restrictions* to *Allow invitations only to the specified domains (`fabrikam.com`)*, and set *Guest user access* to *Guest user access is restricted to properties and memberships of their own directory objects (most restrictive)*.
- B. Disable Microsoft Entra B2B completely and create local member accounts (`user@contoso.onmicrosoft.com`) for every `@fabrikam.com` contractor.
- C. Assign the Azure RBAC `Reader` role at the Subscription root and block port `443` outbound on all VNets.
- D. Enable Self-Service Password Reset (SSPR) for `Selected` groups only.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Microsoft Entra **External Identities → External collaboration settings** natively exposes all three controls:
  1. **Guest user access restrictions** (*Most restrictive*: guests see only their own profile, preventing directory enumeration).
  2. **Guest invite settings** (restricting invitations to admins + the dedicated least-privilege **`Guest Inviter`** role—no Global Admin needed).
  3. **Collaboration restrictions** (Allowlist for `fabrikam.com` only, or Cross-Tenant Access Settings).
- **Why Distractors Fail:**
  - *B:* Creating internal member credentials for external contractors violates B2B federation lifecycle hygiene.
  - *C & D:* Subscription RBAC and SSPR have zero effect on Entra directory enumeration or B2B invitation policy.

</details>

---

### Question 19 — Multiple Select (Transferring an Azure Subscription to a Different Microsoft Entra Tenant)
Company A acquires Division X from Company B and transfers Subscription `sub-divx-prod` from **Entra Tenant B** to **Entra Tenant A** (`Change directory`). Which **three** technical impacts occur immediately upon completing the directory transfer? (Choose three.)

- A. **All existing Azure RBAC role assignments** (including `Owner`, `Contributor`, and custom roles) inside `sub-divx-prod` are **permanently deleted**, except the new target account transferring the subscription becomes Service Administrator / Owner.
- B. **System-assigned and User-assigned Managed Identities** on VMs and App Services stop functioning until disabled/re-enabled or recreated against Entra Tenant A.
- C. **Azure Key Vaults** inside `sub-divx-prod` retain their old `tenantId` property pointing to Tenant B (breaking access policies/RBAC) until each Key Vault's `tenantId` property is explicitly updated to Tenant A's GUID.
- D. All Virtual Machines, Storage Accounts, and Azure SQL Databases inside `sub-divx-prod` are wiped and deprovisioned automatically.
- E. All public IPv4 addresses and VNet CIDR ranges are randomized during the directory transfer.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B, C**
- **Why Correct:** Moving an Azure subscription across Entra tenants keeps running resources online (**D & E are false**), **but breaks every identity/tenant-bound object**:
  - **A:** Every RBAC role assignment and custom role tied to Tenant B object IDs is permanently wiped (cannot be restored even if moved back!).
  - **B:** Managed Identities remain bound to the old directory and must be re-registered in the new tenant.
  - **C:** Azure Key Vault stores an explicit `properties.tenantId` GUID that must be patched via PowerShell/CLI/REST after transfer.

</details>

---

### Question 20 — Single Choice (Group-Based Licensing Reprocessing & Service Plan Dependency Trap)
You assign **Microsoft 365 E5** licenses via Microsoft Entra **Group-based licensing** to dynamic security group `grp-sales` (500 members), disabling the `Exchange Online (Plan 2)` sub-service plan while leaving `Microsoft Teams` enabled. Later, you notice 20 new hires show a **`License assignment failed`** state in the group's **Licenses** blade: 12 failed due to *CountViolation* (0 available seats), and 8 failed due to *MutuallyExclusivePlans / DependencyViolation*. After purchasing 25 additional seats and fixing the dependent service plan toggle, what ensures licenses apply immediately without waiting up to 24 hours?

- A. Delete and recreate the 20 user accounts in Microsoft Entra ID.
- B. Ensure every user in `grp-sales` has their **`Usage location`** (ISO country code) populated, then select **Reprocess** on the group's Licenses blade (or users blade) in Microsoft Entra ID.
- C. Restart the Microsoft Entra Connect Sync service on-premises.
- D. Assign the Azure RBAC `Billing Reader` role to `grp-sales`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Two classic AZ-104 licensing traps:
  1. Every user **must have a `Usage location`** attribute set before any Entra license can be assigned (because Microsoft service availability varies legally by country).
  2. After resolving seat shortages or service-plan conflicts in **Group-based licensing** (which requires at least **Entra ID P1**), clicking **Reprocess** immediately forces Entra to re-evaluate and apply licenses to failed group members.
- **Why Distractors Fail:**
  - *A:* Destroys user Object IDs, mailboxes, and data unnecessarily.
  - *C & D:* Directory sync and ARM `Billing Reader` do not resolve Entra cloud license state errors.

</details>

---

### Question 21 — Hotspot: Azure Policy `DeployIfNotExists` Remediation Prerequisites
Complete the Azure CLI / architectural requirements below for an Azure Policy using the **`DeployIfNotExists`** effect that automatically configures Diagnostic Settings on any new or existing Azure Key Vault to stream `AuditEvent` logs to a central Log Analytics Workspace.

```text
1. Identity Requirement on Policy Assignment: [ System-assigned or User-assigned Managed Identity / No identity needed / Shared Access Signature ]
2. Permission Source Defined Inside Policy Rule: [ roleDefinitionIds array granted to the Managed Identity / Storage Account Access Key / Entra Guest Inviter Role ]
3. Action Required to Fix 45 Key Vaults That Existed BEFORE the Policy Was Assigned: [ Create and run a Remediation Task / Nothing — existing vaults remediate instantly on assignment / Restart Azure Resource Manager ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`System-assigned or User-assigned Managed Identity`** *(Required exclusively for `DeployIfNotExists` and `Modify` effects because Azure Policy must execute write deployments on your behalf!)*
  2. **`roleDefinitionIds array granted to the Managed Identity`** *(The policy definition specifies the exact minimum RBAC role IDs—e.g., `Monitoring Contributor` + `Log Analytics Contributor`—assigned to the policy's Managed Identity.)*
  3. **`Create and run a Remediation Task`** *(Newly created/updated Key Vaults trigger `DeployIfNotExists` automatically after the evaluation delay [~10–15 min], whereas **pre-existing** non-compliant resources are **only** remediated when you trigger an explicit **Remediation Task**!)*

</details>

---

### Question 22 — Single Choice (PowerShell Tag Manipulation Trap: `New-AzTag` vs. `Update-AzTag`)
A Virtual Machine `vm-sql-01` already has three tags: `Env=Prod`, `Dept=Finance`, and `Owner=Alice`. A junior administrator runs:

```powershell
New-AzTag -ResourceId $vm.Id -Tag @{ "PatchWindow" = "Sunday-0200" }
```

What is the resulting tag state on `vm-sql-01`, and which command should have been used to preserve existing tags?

- A. `vm-sql-01` now has **only one tag** (`PatchWindow=Sunday-0200`) because **`New-AzTag` overwrites/replaces the entire tag dictionary**; they should have run **`Update-AzTag -ResourceId $vm.Id -Tag @{ "PatchWindow" = "Sunday-0200" } -Operation Merge`**.
- B. `vm-sql-01` now has all four tags because `New-AzTag` merges automatically.
- C. The command throws an exception because resources cannot have more than three tags.
- D. The command deletes `vm-sql-01` and recreates it with the new tag.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Brutal AZ-104 PowerShell trap!
  - **`New-AzTag`** on an already-tagged resource **completely replaces (wipes out)** all existing tags on that resource!
  - **`Update-AzTag -Operation Merge`** adds new tags and updates matching keys while **preserving** all other existing tags (`-Operation Replace` replaces all; `-Operation Delete` deletes specified tag keys).
- **Why Distractors Fail:**
  - *B:* `New-AzTag` does **not** merge.
  - *C:* Resources support up to **50 tags**.
  - *D:* Tag operations mutate ARM metadata without redeploying compute.

</details>

---

### Question 23 — Single Choice (Evaluating Effective Azure RBAC: `Actions`, `NotActions`, `DataActions`, & `Deny Assignments`)
User1 belongs to two groups on Resource Group `rg-data`:
- `Group-Ops` is assigned a custom role with `Actions: ["*"]` and `NotActions: ["Microsoft.Authorization/*/Delete", "Microsoft.Storage/storageAccounts/blobServices/containers/delete"]`.
- `Group-StorageAdmin` is assigned the built-in **`Storage Account Contributor`** role (`Actions: ["Microsoft.Storage/storageAccounts/*"]`, `DataActions: []`).

No Azure Blueprints, Deployment Stacks, or Managed Applications exist. Can User1 delete a blob container via the **ARM control plane**, and can User1 read a PDF inside that container using **Entra data-plane authentication**?

- A. User1 **can** delete the blob container (because Azure RBAC is **additive** across multiple role assignments, so `Storage Account Contributor` grants the container delete action subtracted by `NotActions` in the first role), **and cannot** read the PDF via Entra data-plane auth (because neither role grants `DataActions` such as `Storage Blob Data Reader`).
- B. User1 **cannot** delete the blob container because `NotActions` acts as an explicit global deny overriding all other roles.
- C. User1 **can** both delete the container and read the PDF because `Actions: ["*"]` covers `DataActions` automatically.
- D. User1 cannot perform either action without `Global Administrator`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Tests **two** foundational AZ-104 RBAC mechanics simultaneously:
  1. **`NotActions` is NOT an explicit deny!** `NotActions` is merely subtracted from `Actions` *within that single role definition* to compute its effective permission set. Across multiple role assignments, Azure RBAC is **strictly additive** (the only override is an Azure **Deny Assignment** created by Deployment Stacks/Blueprints/Managed Apps). Since `Storage Account Contributor` includes `Microsoft.Storage/storageAccounts/*`, User1 gets control-plane container delete!
  2. **Control plane (`Actions`) vs. Data plane (`DataActions`):** Neither role populates `DataActions`, so Entra ID OAuth requests directly to `blob.core.windows.net` to read blob content fail without `Storage Blob Data Reader/Contributor/Owner` (unless User1 lists the Storage Account key via control plane and switches to Shared Key auth!).

</details>

---

### Question 24 — Single Choice (Microsoft Entra Smart Lockout vs. On-Premises AD Lockout)
Your hybrid organization uses **Password Hash Synchronization (PHS)** with Microsoft Entra ID. An attacker launches a password-spray brute-force attack from an unfamiliar overseas botnet IP range against `ceo@contoso.com`, guessing 50 wrong passwords per minute. Meanwhile, the real CEO tries signing in from their familiar corporate laptop IP in Seattle with the **correct** password. How does **Microsoft Entra Smart Lockout** behave?

- A. It locks out `ceo@contoso.com` globally across all IPs and replicates the lockout back to on-premises Active Directory, blocking the real CEO in Seattle.
- B. It tracks familiar vs. unfamiliar sign-in locations and failed password hashes separately—locking out the attacker's unfamiliar botnet requests while allowing the real CEO to sign in normally from their familiar location with the valid password (and PHS never writes cloud lockouts back to on-premises AD).
- C. It disables the entire Microsoft Entra tenant for 30 minutes until a Global Admin opens a support ticket.
- D. Smart Lockout works only with Pass-Through Authentication (PTA) and is unsupported with PHS.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** **Microsoft Entra Smart Lockout** uses machine-learned location/IP familiarity + failed password hash tracking (avoiding re-incrementing lockouts when a user accidentally repeats the same mistyped password) so attackers **cannot DoS legitimate users** from familiar locations—and with **PHS**, failed cloud attempts do **not** lock out on-premises AD accounts!

</details>

---

### Question 25 — Drag-and-Drop Matching (Governance Tool Selection Matrix)
Match each administrative requirement to the single best Azure governance mechanism.

| Requirement | Mechanism |
| :--- | :--- |
| 1. Block every engineer—including Subscription `Owners`—from deleting a production ExpressRoute Circuit until the protection object itself is explicitly removed. | `[ Mechanism A ]` |
| 2. Block creation of any Virtual Machine in `rg-prod` that does not belong to the `Standard_D4s_v5` or `Standard_E4s_v5` SKU list, while allowing VNets and Storage Accounts to be created freely. | `[ Mechanism B ]` |
| 3. Automatically purge orphaned Resource Groups and child resources when those resources are removed from a declarative Bicep template deployment, while protecting managed resources with a `denyDelete` assignment. | `[ Mechanism C ]` |
| 4. Grant a temporary contractor time-bound, approval-gated `Network Contributor` elevation for at most 4 hours with mandatory MFA and justification logging. | `[ Mechanism D ]` |

*Choices:* `CanNotDelete Resource Lock` | `Azure Policy (Deny effect)` | `Azure Deployment Stacks` | `Microsoft Entra Privileged Identity Management (PIM)`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `CanNotDelete Resource Lock`** *(Blocks ARM `DELETE` across all principals including `Owner`.)*
  - **2 → `Azure Policy (Deny effect)`** *(Evaluates resource type & SKU properties; Resource Locks cannot target only specific VM SKUs.)*
  - **3 → `Azure Deployment Stacks`** *(Modern successor to Azure Blueprints: manages lifecycle of a Bicep/ARM resource collection as an atomic unit with `--action-on-unmanage deleteAll/detachAll` and native **Deny Settings** [`denyDelete` / `denyWriteAndDelete`]!)*
  - **4 → `Microsoft Entra Privileged Identity Management (PIM)`** *(Just-in-Time [JIT] eligible role activation with MFA, approval workflow, justification, and automatic expiration—requires Entra ID P2.)*

</details>


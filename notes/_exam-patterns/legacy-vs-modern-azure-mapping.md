# Legacy vs. Modern Azure Terminology & Old-Dump Errata Guide

The reference study PDFs include classic Windows Azure concepts and older AZ-900 sample items. Current **AZ-900, AZ-104, and AZ-400** exams test modernized Microsoft naming, updated `Az` PowerShell / `az` CLI commands, and several concepts where older third-party answer keys were **technically wrong**.

---

## 1. Legacy → Modern 2026 Exam Terminology Mapping

| Legacy Term in Older Notes / PDFs | Current Exam Equivalent (2026) | Exam Relevance |
| :--- | :--- | :--- |
| Windows Azure / Windows Azure Platform | **Microsoft Azure** | AZ-900 / AZ-104 / AZ-400 |
| Azure Active Directory (Azure AD) | **Microsoft Entra ID** | All exams |
| Azure AD Identity Protection | **Microsoft Entra ID Protection** | AZ-900 / AZ-104 |
| Azure AD Privileged Identity Management (PIM) | **Microsoft Entra Privileged Identity Management (PIM)** | AZ-104 / AZ-400 |
| Azure Advanced Threat Protection (Azure ATP) | **Microsoft Defender for Identity** | AZ-900 / AZ-104 |
| Azure Security Center | **Microsoft Defender for Cloud** | AZ-900 / AZ-104 / AZ-400 |
| Azure Information Protection (AIP) | **Microsoft Purview Information Protection** | AZ-900 |
| Azure SQL Data Warehouse | **Azure Synapse Analytics** | AZ-900 |
| SQL Azure | **Azure SQL Database** | AZ-900 / AZ-104 |
| Azure DocumentDB | **Azure Cosmos DB** | AZ-900 / AZ-104 |
| Managed Service Identity (MSI) | **Managed Identities for Azure resources** (System-assigned / User-assigned) | AZ-104 / AZ-400 |
| `AzureRm` PowerShell module (`New-AzureRmVM`, `Stop-AzureRmVM`, `Get-AzureRmVM`, `New-AzureRmStorageAccount`) | **`Az` PowerShell module** (`New-AzVM`, `Stop-AzVM`, `Get-AzVM`, `New-AzStorageAccount`) | AZ-104 / AZ-400 |
| Azure Cloud Services (Web Role / Worker Role / `.csdef` / `.cscfg` / `.cspkg`) | Superseded for modern PaaS by **Azure App Service**, **Azure Functions**, **Azure Container Apps**, **AKS**, and **Service Fabric** *(Cloud Services classic retired; Extended Support is legacy)* | Conceptual background only |
| TFS Build Controller / Build Agent | **Azure Pipelines** (`azure-pipelines.yml`, Microsoft-hosted & self-hosted / VMSS agents) & **GitHub Actions** | AZ-400 |
| Germany Central / Germany Northeast (T-Systems Data Trustee) | **Retired** trustee model; replaced by standard Microsoft-operated Germany regions (`Germany West Central`, `Germany North`) | Historical context only |
| Azure Service Fabric / HDInsight / Data Lake Analytics | **AKS / Container Apps** (microservices), **Azure Databricks / Synapse** (big data analytics); *Data Lake Analytics retired* | AZ-900 / AZ-104 |

---

## 2. Critical Errata in Older Sample Dumps (Do NOT Memorize These Wrong Answers!)

Older PDFs (such as the 2020 Lead2Pass sample attached) contain several **incorrect answers or outdated facts**. Real exams penalize these traps heavily:

1. **Azure Policy `Deny` vs. Existing Resources:**
   - *Wrong claim in old dump (Q93/Q219):* "You assign an Azure Policy specifying virtual networks are not an allowed resource type in RG1. VNET1 is deleted automatically."
   - *Actual Azure behavior:* An Azure Policy `Deny` effect **only blocks NEW creations or updates**. Existing non-compliant resources (`VNET1`) **continue to function normally** and are flagged as *Non-compliant* (not deleted).
2. **Resource Locks vs. Azure Policy for Resource Types:**
   - *Wrong claim in old dump (Q88):* "Prevent the creation of virtual machines only in RG1 → Use a lock."
   - *Actual Azure behavior:* Resource Locks (`CanNotDelete`, `ReadOnly`) apply to the **entire scope** (blocking deletes or writes across *all* resource types in RG1). To block creating **only a specific resource type** (like `Microsoft.Compute/virtualMachines`), you must use **Azure Policy** (`Not allowed resource types`).
3. **VM Membership in Resource Groups:**
   - *Wrong claim in old dump (Q239):* "An Azure virtual machine can be in multiple resource groups → Yes."
   - *Actual Azure behavior:* **No.** A resource can belong to **at most ONE resource group** at a time (though a VM's NIC, disk, or VNet can reside in different resource groups).
4. **Inbound vs. Outbound VPN / Data Transfer Costs:**
   - *Contradictory claim in old dump (Q184 vs Q223):* Q184 incorrectly flipped inbound/outbound. Q223 is right.
   - *Actual Azure behavior:* **Inbound data transfer (ingress) to Azure is FREE.** **Outbound data transfer (egress) from Azure** over the internet or VPN is **billed** (beyond free tier allowances).
5. **Private Cloud CapEx/OpEx vs. Public Cloud:**
   - *Wrong claim in old dump (Q56):* Recommending "a private cloud" to minimize CapEx and OpEx for 100 servers.
   - *Actual Azure behavior:* **Migrating to the public cloud (or hybrid)** reduces CapEx; building a private cloud increases CapEx.
6. **Archive Tier Access:**
   - *Wrong claim in old dump (Q230):* "Data in Archive tier can be accessed at any time using `azcopy.exe`."
   - *Actual Azure behavior:* Archive tier blobs are **offline** and **cannot be read directly**—they **must be rehydrated** to Hot, Cool, or Cold tier before reading.
7. **Azure Portal Cross-Platform Access:**
   - *Contradiction in old dump (Q233):* Claiming Azure Portal can *only* be accessed from Windows.
   - *Actual Azure behavior:* The Azure Portal (`https://portal.azure.com`), Azure Cloud Shell, Azure CLI, and PowerShell 7+ (`Az`) all work cross-platform on **Windows, macOS, and Linux** (plus any modern browser on ChromeOS/Android/iOS).
8. **Azure Key Vault Purpose:**
   - *Wrong claim in old dump (Q98):* "Azure Key Vault is used to store secrets for Azure AD user accounts."
   - *Actual Azure behavior:* Key Vault stores cryptographic **keys, secrets (passwords/connection strings/API keys), and TLS/SSL certificates** for **applications and services**—not personal Entra ID user account passwords.
9. **Microsoft Entra ID SLAs:**
   - *Outdated claim in old dump (Q150/Q193/Q221):* Referenced retired *Azure AD Basic* vs *Free* vs *Premium*.
   - *Actual Azure behavior:* Microsoft Entra ID **Free** has **no SLA**; paid **Microsoft Entra ID P1 and P2** carry a **99.99% (previously 99.9%) SLA** (always verify exact current SLA tables, and remember SLA credits are **not automatic**—customers must submit a support claim within the SLA billing window).
10. **Support Plan for Architectural Review (Minimum Cost):**
    - *Updated fact (Q25/Q176):* Historically Premier; today **Microsoft Unified Support** / **Professional Direct** (ProDirect includes architecture advisory/guidance depending on scope, while Unified Enterprise provides full customer-specific architecture reviews; among the classic 4-tier AZ-900 list `Basic / Developer / Standard / Professional Direct`, **Basic** has no technical support, **Developer** = business-hours email only, **Standard** = 24×7 phone/email technical support at lowest cost, **Professional Direct** = fastest break-fix + ProDirect advisory).
11. **PowerShell in Azure Cloud Shell:**
    - *Updated fact (Q6 vs Q64/Q77):* Azure Cloud Shell supports **both Bash (with Azure CLI) and PowerShell (with `Az` module)** directly in any browser (Windows, macOS, Linux, ChromeOS). You do **not** need local Windows to run Azure PowerShell via Cloud Shell.

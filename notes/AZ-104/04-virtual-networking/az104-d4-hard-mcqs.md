# AZ-104 Domain 4 Brutal MCQs: Implement and Manage Virtual Networking (25 Questions)

- **Exam:** AZ-104 — Microsoft Azure Administrator Associate (`AZ104-D4`, 15–20% Weight)
- **Difficulty:** Brutal / Subnetting, UDRs, NSGs, DNS, Private Endpoints & LB/AppGW (No duplicates from `az104-hard-mock-exam-01.md`)
- **Formats Included:** Single Choice, Multiple Select, Irreversible Yes/No Series, Hot Area (Routing / Firewall / DNS / NSG), Build List, Drag-and-Drop

---

### Question 1 — Single Choice (Azure Subnet Reserved IPs & CIDR Math Trap)
You create subnet `snet-aks` with address range **`10.40.8.0/26`**. How many **usable IP addresses** are available inside `snet-aks` for your Azure VMs or AKS pods?

- A. `64`
- B. `62`
- C. **`59`**
- D. `58`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **C. `59`**
- **Why Correct:** A `/26` CIDR has $2^{(32-26)} = 64$ total IPs. Standard networking reserves 2 (network `.0` + broadcast `.63` = `62`), **AND Azure reserves 3 additional IPs** (`.1` default gateway, `.2` and `.3` mapped to Azure DNS). Total reserved = **5 IPs** → $64 - 5 = \mathbf{59}$ usable IPs!
- **Why Distractors Fail:**
  - *A, B, D:* `64` ignores all reserved IPs; `62` is standard on-prem math forgetting Azure's 3 extra reservations (`.1`, `.2`, `.3`).

</details>

---

### Question 2 — Single Choice (Longest-Prefix Match & NVA IP Forwarding Trap)
You deploy a Linux Network Virtual Appliance (NVA) `vm-nva` (`10.1.1.4`) inside `snet-nva` (`10.1.1.0/24`). You attach a Route Table to `snet-app` (`10.1.2.0/24`) with route `0.0.0.0/0 → Next hop: Virtual appliance (10.1.1.4)`. When `vm-app` (`10.1.2.5`) sends traffic to `8.8.8.8`, packets arrive at `vm-nva`'s NIC, **but Azure immediately drops the packets instead of forwarding them**. You already enabled `ip_forward=1` inside Linux `sysctl.conf`. What Azure-level setting did you forget?

- A. Enable **IP forwarding** on **`vm-nva`'s Azure Network Interface (NIC) resource** (`--ip-forwarding true`)!
- B. Add a second route `0.0.0.0/0 → VirtualNetworkGateway`.
- C. Create an Application Security Group (ASG) on `vm-nva`.
- D. Move `vm-nva` into `AzureBastionSubnet`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Famous AZ-104 NVA trap! By default, Azure's SDN hypervisor **drops any packet whose source or destination IP does not match the NIC's own IP**—unless **IP Forwarding is enabled on the Azure NIC object itself** (in *addition* to enabling IP forwarding inside the guest OS)!
- **Why Distractors Fail:**
  - *B:* Routing to VirtualNetworkGateway bypasses the NVA.
  - *C, D:* ASGs are NSG grouping tags; `AzureBastionSubnet` is strictly reserved for Azure Bastion.

</details>

---

### Question 3 — Yes/No Series (1 of 3) *(Irreversible Navigation)*
> **Note:** Irreversible 3-question series. Once you answer, you **cannot** go back.

**Scenario:** You have `vnet-hub` (`10.0.0.0/16`) containing a **Site-to-Site VPN Gateway** (`gw-hub`) connected to your on-premises network (`192.168.0.0/16`), and `vnet-spoke` (`10.1.0.0/16`) peered to `vnet-hub`. `vnet-spoke` has **NO** gateway of its own. VMs in `vnet-spoke` must reach `192.168.0.0/16` via `gw-hub`.

**Proposed Solution:** On the peering from **`vnet-hub → vnet-spoke`**, you enable **Allow gateway transit**; on the peering from **`vnet-spoke → vnet-hub`**, you leave **Use remote gateways** unchecked.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** Both sides of the peering must be configured symmetrically for gateway transit: `vnet-hub → vnet-spoke` needs **`Allow gateway transit`**, AND `vnet-spoke → vnet-hub` MUST check **`Use remote gateways`**! (Also on-prem VPN device Local Network Gateway/BGP must know `10.1.0.0/16`.)

</details>

---

### Question 4 — Yes/No Series (2 of 3) *(Irreversible Navigation)*
**Scenario:** Same Hub-and-Spoke VPN Gateway Transit scenario (`vnet-hub` has `gw-hub`, `vnet-spoke` needs to reach `192.168.0.0/16`).

**Proposed Solution:** You enable **Allow gateway transit** on `vnet-hub → vnet-spoke`, enable **Use remote gateways** on `vnet-spoke → vnet-hub`, and verify `10.1.0.0/16` is included in the on-premises VPN routing/phase-2 selectors.

Does this meet the goal?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A. Yes**
- **Rationale:** Gateway transit (`Allow gateway transit` on hub + `Use remote gateways` on spoke) causes `vnet-spoke` to inherit the BGP/system routes from `gw-hub` cleanly without deploying a costly second VPN Gateway in `vnet-spoke`.

</details>

---

### Question 5 — Yes/No Series (3 of 3) *(Irreversible Navigation)*
**Scenario:** Same Hub-and-Spoke scenario, except you **also** deploy a separate VPN Gateway inside `vnet-spoke`, and try to check **Use remote gateways** on `vnet-spoke → vnet-hub`.

Does Azure allow enabling **Use remote gateways** on `vnet-spoke` when `vnet-spoke` already has its own gateway?

- A. Yes
- B. No

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B. No**
- **Rationale:** **A VNet CANNOT use remote gateways if it already has its own Virtual Network Gateway**—Azure rejects `Use remote gateways`!

</details>

---

### Question 6 — Single Choice (Private DNS Zone Auto-Registration Limit Trap)
You have an Azure Private DNS Zone `internal.contoso.com` linked to **three** VNets: `vnet-hub`, `vnet-spoke1`, and `vnet-spoke2`. You enable **Auto-registration** on the `vnet-hub` link. Now you attempt to link a **second** Private DNS Zone `corp.contoso.com` to `vnet-hub` with **Auto-registration** also enabled. What happens?

- A. Both zones auto-register all VM hostnames in `vnet-hub`.
- B. **Azure rejects enabling Auto-registration on the second zone** because a VNet can have **auto-registration enabled on at most ONE Private DNS Zone** (though it can link to up to 1,000 zones for *resolution* only).
- C. Azure deletes `internal.contoso.com`.
- D. Auto-registration automatically converts both zones to Public DNS zones.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Key AZ-104 Private DNS rule: A VNet can be linked to many Private DNS Zones for **name resolution**, **but Auto-registration can be enabled on ONLY ONE Private DNS Zone per VNet**!
- **Why Distractors Fail:**
  - *A, C, D:* Azure returns a validation error blocking the second auto-registration link without deleting existing zones.

</details>

---

### Question 7 — Hotspot: Azure Firewall Rule Processing Order & DNAT
An Azure Firewall (`Standard` SKU) is configured with:
- **DNAT rule:** External `203.0.113.10:8443` → translated to internal VM `10.1.1.5:443`
- **Network rule:** Allow TCP `443` from `Any` → `10.1.1.5`
- **Application rule:** Deny HTTPS to `*.example.com`

Complete these Azure Firewall evaluation facts:
1. In what exact priority order does Azure Firewall evaluate rule collections?
   `[ Application → Network → DNAT | DNAT → Network → Application | Network → Application → DNAT ]`
2. If an inbound packet matches a **DNAT rule**, does the firewall automatically create an implicit Network allow rule for the translated traffic (`10.1.1.5:443`), or must you manually add a Network rule?
   `[ Implicitly allowed — DNAT matches create an implicit network allow for the translated flow | Must manually add an Application rule ]`
3. If an **Allow Network rule** matches outbound TCP port 443 traffic from `10.1.1.5`, does Azure Firewall still evaluate **Application rules** for that flow?
   `[ No — once a Network rule matches/allows, Application rules are NOT processed for that packet | Yes — both must allow ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`DNAT → Network → Application`**
  2. **Implicitly allowed — DNAT matches create an implicit network allow for the translated flow**
  3. **No — once a Network rule matches/allows, Application rules are NOT processed for that packet** *(Critical AZ-104 firewall trap: Network rules supersede Application rules—if you Allow `Any` on TCP `443` in a Network rule, an Application rule denying `facebook.com` on HTTPS is bypassed!)*

</details>

---

### Question 8 — Multiple Select (Azure Load Balancer: Basic vs. Standard SKU)
You are replacing an internal **Basic Load Balancer** with an internal **Standard Load Balancer** (`lb-int-std`) routing TCP `1433` and `443` to two backend VMs across **Availability Zones 1 and 2**. Which **two** behaviors change immediately when switching from Basic to Standard Load Balancer? (Choose two.)

- A. **Standard Load Balancer is closed-by-default**—backend VMs **MUST have an NSG attached** explicitly allowing inbound traffic on ports `1433`/`443` (or from `AzureLoadBalancer` tag).
- B. Standard Load Balancer supports **Zone-Redundant frontend IPs** across Availability Zones AND **HA Ports** (`protocol: All, port: 0`) for NVA load balancing.
- C. Standard Load Balancer automatically provides default unrestricted outbound internet SNAT to backend VMs without a NAT Gateway or Public LB rule.
- D. Standard Load Balancer supports Basic SKU Public IP addresses on backend VMs.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Standard LB enforces secure-by-default (**NSG required** for inbound traffic — **A**) and unlocks **Zone-redundancy** + **HA Ports** (**B**).
- **Why Distractors Fail:**
  - *C:* Standard Internal LB **blocks default outbound internet access** (requiring NAT Gateway, Public LB outbound rules, or Firewall).
  - *D:* Standard LB cannot mix with Basic SKU Public IPs—all linked IPs must be **Standard SKU**.

</details>

---

### Question 9 — Single Choice (Azure Bastion Subnet & SKU Requirements)
You need to deploy **Azure Bastion** in `vnet-prod` (`10.50.0.0/16`) and also allow admins to connect via **native SSH/RDP CLI (`az network bastion ssh`)** and **shareable browser links** directly from local terminals. What subnet name, minimum subnet size, and Bastion SKU are required?

- A. Subnet named `BastionSubnet` (`/28`), `Basic` SKU
- B. Subnet named **`AzureBastionSubnet`** (minimum **`/26`**), **`Standard` SKU** (or `Premium`)
- C. Subnet named `GatewaySubnet` (`/27`), `Developer` SKU
- D. Any subnet name (`/29`), `Basic` SKU

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Azure Bastion strictly requires the exact subnet name **`AzureBastionSubnet`** with minimum prefix **`/26`** (`64` IPs), and native client (`az network bastion ssh/rdp`) + shareable links + IP-based connect require **`Standard` SKU** (or higher).
- **Why Distractors Fail:**
  - *A, C, D:* Wrong subnet names (`BastionSubnet` fails; `GatewaySubnet` is for VPN/ExpressRoute), `/28` or `/29` is too small (minimum `/26`), and `Basic` SKU does not support native client tunneling or shareable links.

</details>

---

### Question 10 — Build List / Sequence Ordering (Application Gateway Path-Based Routing)
You deploy an **Application Gateway (`Standard_v2`)** in `snet-appgw` to route `https://api.contoso.com/v1/*` to `pool-v1` and `/v2/*` to `pool-v2`. Place the **4 core configuration links** in logical dependency order:

**Pool:**
1. Configure **Backend Pools** (`pool-v1`, `pool-v2`) containing the target VM/App Service IPs/FQDNs.
2. Create **Backend Settings (HTTP Settings)** + **Custom Health Probes** for `/health` on port `80` or `443`.
3. Create **Frontend IP Configuration** + **HTTPS Listener** (binding the `.pfx` TLS certificate from Key Vault for `api.contoso.com`).
4. Create a **Path-Based Routing Rule** tying the HTTPS Listener to the URL Path Map (`/v1/* → pool-v1`, `/v2/* → pool-v2`, default → `pool-v1`) + Backend Settings.
5. *(Distractor)* Add an NSG `Deny` rule blocking `GatewayManager` service tag inbound on `65200-65535` on `snet-appgw`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4** (or `3 → 1 → 2 → 4`, ending with the Routing Rule binding Listener + Path Map + Backend Pools + Backend Settings together).
- **Why Distractor Fails:** **Brutal Application Gateway v2 NSG trap!** `snet-appgw` **MUST allow** inbound traffic from **`GatewayManager`** on ports **`65200–65535`** (v2) — blocking it breaks Application Gateway management and health!

</details>

---

### Question 11 — Single Choice (UDR System Route Override & `0.0.0.0/0` Trap)
Subnet `snet-db` (`10.60.2.0/24`) inside `vnet-prod` (`10.60.0.0/16`) has a Route Table attached with **one custom UDR**:
- `0.0.0.0/0 → Next hop: Virtual appliance (10.60.0.4)`

A VM in `snet-db` sends traffic to another VM in `snet-app` (`10.60.1.5`) inside the **same `vnet-prod`**. Where does the packet go?

- A. It goes through the NVA `10.60.0.4` because `0.0.0.0/0` matches everything.
- B. **It goes directly from `snet-db` to `snet-app` (`10.60.1.5`)** because Azure's System Route for `10.60.0.0/16` (`VNetLocal`) has a **longer prefix (`/16` > `/0`)** than `0.0.0.0/0`!
- C. The packet is dropped (`NextHopType: None`).
- D. It routes out to the internet.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **B**
- **Why Correct:** Routing uses **Longest Prefix Match**! Azure's built-in `VNetLocal` system route covers `10.60.0.0/16` (`/16`), which is more specific than `0.0.0.0/0` (`/0`), so intra-VNet traffic bypasses `0.0.0.0/0` unless you add an explicit `/16` or `/24` UDR (`10.60.1.0/24 → 10.60.0.4`)!
- **Why Distractors Fail:**
  - *A:* `0.0.0.0/0` only wins when no more specific `/16` or `/24` route matches.
  - *C, D:* `VNetLocal` system route handles `10.60.0.0/16` directly inside the VNet.

</details>

---

### Question 12 — Hotspot: Network Watcher Packet Capture & NSG Flow Logs
Complete the Azure Network Watcher operational rules:

1. Before running **Network Watcher Packet Capture** on VM `vm-linux-01`, which extension must be installed on `vm-linux-01`?
   `[ AzureNetworkWatcherExtension | AzureMonitorLinuxAgent | CustomScript ]`
2. **NSG Flow Logs Version 2** adds which critical field absent in Version 1?
   `[ Only resource group names | Throughput statistics (bytes and packets per flow) | Full decrypted HTTPS payload contents ]`
3. Where are **NSG Flow Logs** stored long-term so **Traffic Analytics** can visualize top talkers and malicious IPs?
   `[ Azure Storage Account (feeding into a Log Analytics workspace for Traffic Analytics) | Azure Key Vault | Azure DNS Zone ]`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`AzureNetworkWatcherExtension`**
  2. **Throughput statistics (bytes and packets per flow)** (v1 only logs flow tuples & allow/deny state; v2 adds flow state Begin/Continue/End + bytes/packets)
  3. **Azure Storage Account (feeding into a Log Analytics workspace for Traffic Analytics)** *(Note: VNet Flow Logs are the newer successor to NSG Flow Logs, also writing to Storage Account + Traffic Analytics.)*

</details>

---

### Question 13 — Multiple Select (Application Security Groups [ASGs] vs. IP Rules)
You have 40 web VMs and 12 database VMs sharing the **same subnet** `snet-mixed` (`10.70.1.0/24`), and auto-scaling adds new web/DB VMs dynamically with changing private IPs. You need an NSG rule allowing TCP `5432` **only** from web VMs to database VMs without maintaining static IP lists. Which **two** steps implement this cleanly? (Choose two.)

- A. Create two **Application Security Groups (ASGs)**: `asg-web` (attached to all web VM NICs) and `asg-db` (attached to all DB VM NICs) inside the same VNet.
- B. Add an NSG Inbound rule on `snet-mixed` with `Source: asg-web`, `Destination: asg-db`, `Port: 5432`, `Action: Allow` (plus lower-priority Deny intra-subnet DB rule if restricting other hosts in `snet-mixed`).
- C. Attach `asg-web` to a peered VNet in a different region (ASGs work across regions).
- D. Create an NSG rule using `Source: VirtualNetwork` (allows *all* VMs in `snet-mixed` to reach TCP 5432).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** **ASGs** group VM NICs logically inside the same VNet so NSG rules reference `asg-web → asg-db` dynamically regardless of IP changes or shared subnets.
- **Why Distractors Fail:**
  - *C:* All NICs in an ASG must belong to the **same Virtual Network** (cannot span peered VNets/regions!).
  - *D:* `VirtualNetwork` permits every host in the VNet/peered VNets, failing isolation inside `snet-mixed`.

</details>

---

### Question 14 — Drag-and-Drop Matching (DNS Records & Load Balancing)
Match each requirement to the correct Azure DNS or Load Balancing feature.

**Options:** `Azure DNS Alias Record` | `Azure DNS CNAME Record` | `Azure Load Balancer (Source IP Affinity)` | `Application Gateway (Cookie-Based Affinity)` | `Virtual Network Gateway`

| Requirement | Correct Match |
| :--- | :--- |
| 1. Point the **zone apex (`contoso.com`)** directly to an Azure Public IP or Traffic Manager profile, updating automatically if the Azure IP changes. | *(Match)* |
| 2. Map a **subdomain (`www.contoso.com`)** to `myapp.azurewebsites.net` (cannot be used at zone apex). | *(Match)* |
| 3. Ensure a user's TCP session on Layer 4 always hits the same backend VM using 2-tuple or 3-tuple hashing. | *(Match)* |
| 4. Ensure an HTTP user stays pinned to the same backend web server using an inserted `ApplicationGatewayAffinity` cookie. | *(Match)* |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **Azure DNS Alias Record** (critical DNS rule: `CNAME` is forbidden at zone apex `contoso.com`; **Alias records** solve apex-to-Azure-resource mapping!)
  2. **Azure DNS CNAME Record**
  3. **Azure Load Balancer (Source IP Affinity)** (`Source IP` 2-tuple or `Source IP and Protocol` 3-tuple)
  4. **Application Gateway (Cookie-Based Affinity)**

</details>

---

### Question 15 — Single Choice (VNet Peering Address Space Expansion Trap)
`vnet-a` (`10.10.0.0/16`) and `vnet-b` (`10.20.0.0/16`) are peered. You now add a new secondary address prefix **`10.30.0.0/16`** to `vnet-a`. VMs in `vnet-b` immediately try to ping a new VM in `10.30.0.0/16`, **and all pings fail**. Why?

- A. VNet peering does not automatically sync address space updates made after the peering was created; you must run Sync on the peering (both sides / `az network vnet peering sync`)!
- B. Azure VNets only support one CIDR prefix.
- C. Peering must be deleted and recreated every time a subnet is added inside `10.10.0.0/16`.
- D. ICMP is permanently blocked between peered VNets.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic real-world & AZ-104 trap! Adding a new **top-level address space** (`10.30.0.0/16`) to an already-peered VNet puts the peering into `Updating` / out-of-sync state for the new range until you click **Sync** (`Sync remote address space`) on the peering!
- **Why Distractors Fail:**
  - *B:* VNets support multiple non-overlapping CIDR blocks.
  - *C:* Adding *subnets* inside existing `10.10.0.0/16` requires no resync; adding a new *VNet address space* requires **Sync** (not necessarily deleting the peering).
  - *D:* ICMP works over VNet peering unless an NSG/guest firewall blocks it.

</details>

---

### Question 16 — Single Choice (Azure Public DNS Delegation & Zone Apex `@` Alias Record Trap)
Your company purchased `fabrikam.io` at a third-party domain registrar and creates a **Public Azure DNS Zone** named `fabrikam.io`. You must:
1. Delegate authoritative DNS resolution for `fabrikam.io` to Azure DNS, and
2. Point the **zone apex** (`fabrikam.io` / `@`) directly to an **Azure Front Door** endpoint (`afd-fabrikam.z01.azurefd.net`) without violating RFC 1034/1035 DNS rules (which forbid `CNAME` records at the zone apex alongside `SOA`/`NS` records).

Which two configurations must you perform?

- A. Copy all **four assigned Azure DNS Name Server (`NS`) FQDNs** from the Azure DNS zone into the registrar's nameserver delegation settings, and create an **Azure DNS `A` Alias Record Set** at `@` referencing the Azure Front Door resource (note: **Azure DNS does NOT support domain registration/purchasing**).
- B. Transfer domain registration billing of `fabrikam.io` into Azure DNS Registrar and create a standard `CNAME` record at `@`.
- C. Link `fabrikam.io` to a Virtual Network via a Virtual Network Link with auto-registration enabled.
- D. Create only one `PTR` record at the registrar pointing to `168.63.129.16`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Hits **three** high-frequency AZ-104 DNS exam rules:
  1. **Azure DNS cannot purchase/register domain names**—you buy domains from a third-party registrar (or App Service Domains) and delegate **all 4 Azure `NS` records** at the registrar.
  2. Standard DNS forbids `CNAME` at the **zone apex (`@`)**. **Azure DNS Alias Record Sets** (`A`/`AAAA` alias) natively link `@` to **Azure Public IPs, Traffic Manager profiles, Azure Front Door / CDN endpoints**, updating dynamically if backend IPs rotate!
  3. *C* (`Virtual Network Link`) exists **only** on **Azure Private DNS Zones**, never Public DNS Zones!

</details>

---

### Question 17 — Single Choice (Load Balancer Floating IP [Direct Server Return] & HA Ports)
You are deploying a two-node **SQL Server Always On Availability Group** across two Azure VMs (`vm-sql1`, `vm-sql2`) behind an **Internal Standard Azure Load Balancer**, where both SQL listeners must bind to the **same frontend VIP (`10.10.2.50`) on TCP port `1433`** on a guest OS loopback adapter, AND you are also deploying a separate active/passive **Network Virtual Appliance (NVA)** firewall pair behind another Internal Standard Load Balancer requiring **all TCP and UDP ports (`0–65535`)** load-balanced in a single rule. Which two Load Balancer features are required?

- A. Enable **Floating IP** (Direct Server Return — which forwards packets with the frontend VIP intact as destination IP and forbids port translation, requiring frontend port == backend port) for the SQL listener rule, and enable **HA Ports** (`protocol: All`, `frontendPort: 0`, `backendPort: 0` — supported **only on Internal Standard Load Balancers**) for the NVA rule.
- B. Use a Basic Public Load Balancer with Inbound NAT Rules for both SQL and the NVA.
- C. Enable Cookie-based Session Affinity (`ApplicationGatewayAffinity`) on the Layer-4 Load Balancer.
- D. Disable TCP health probes on `168.63.129.16` in the subnet NSG.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. **Floating IP (DSR):** Normally Load Balancer rewrites destination IP to the backend NIC private IP. With **Floating IP enabled**, Azure leaves the **Frontend VIP** as the packet destination IP so SQL Always On / clustering listeners bound to the guest loopback adapter recognize it (and `frontendPort` must match `backendPort`).
  2. **HA Ports:** Load-balances **all** TCP & UDP flows simultaneously across healthy NVA instances—available **exclusively on Internal Standard Load Balancers** (never Public or Basic LB!).
- **Why Distractors Fail:**
  - *C:* Layer-4 Load Balancer uses 2-tuple/3-tuple/5-tuple hash distribution (`Client IP` / `Client IP and Protocol`), **not** Layer-7 HTTP cookies (which belong to Application Gateway).
  - *D:* Blocking Azure platform IP **`168.63.129.16`** breaks health probes, DHCP, and DNS—marking all backends dead!

</details>

---

### Question 18 — Multiple Select (Outbound Connectivity, SNAT Port Exhaustion & NAT Gateway Precedence)
Twenty backend VMs in private subnet `snet-workers` make 45,000 concurrent short-lived HTTPS calls per minute to an external payment gateway API and intermittently throw **`TCP SYN` timeout / SNAT port exhaustion** errors. Currently, the VMs sit behind a Standard Public Load Balancer using implicit outbound SNAT without dedicated outbound rules. Which **two** facts accurately govern fixing this with **Azure NAT Gateway**? (Choose two.)

- A. Attaching an **Azure NAT Gateway** to `snet-workers` automatically takes precedence over Load Balancer outbound rules (and over instance-level default outbound access, while coexisting cleanly with inbound Load Balancer rules), providing up to **64,512 dynamic SNAT ports per associated Public IP** (up to 16 Public IPs / `/28` prefix = >1 million SNAT ports) shared on-demand across the subnet without pre-allocation waste.
- B. A single Standard V1 Azure NAT Gateway resource automatically spans all three Availability Zones (`Zones 1, 2, and 3`) simultaneously and can be attached directly to `GatewaySubnet`.
- C. All Public IP addresses and Public IP Prefixes associated with a zonal Azure NAT Gateway (`Zone 1`) must reside in that **same Availability Zone (`Zone 1`)** (or be non-zonal if the NAT Gateway is non-zonal), and NAT Gateway requires **Standard SKU** Public IPs.
- D. Azure NAT Gateway accepts unsolicited **inbound** internet connections and forwards them to VMs via DNAT port-forwarding rules.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, C**
- **Why Correct:**
  - **A:** NAT Gateway dynamically pools **64,512 SNAT ports per Public IP** (up to 16 IPs) across all subnet instances on demand—eliminating fixed per-VM SNAT port exhaustion—and **overrides Load Balancer outbound SNAT** for subnet-initiated outbound flows while allowing inbound LB traffic to return symmetrically!
  - **C:** NAT Gateway strictly requires **Standard SKU** Public IPs/Prefixes matching its zonal configuration.
- **Why Distractors Fail:**
  - *B:* Standard V1 NAT Gateway cannot span multiple zones in one resource (each zone uses its own zonal NAT Gateway stack for zone isolation).
  - *D:* NAT Gateway is **outbound-only** (`egress`); unsolicited inbound internet packets are dropped.

</details>

---

### Question 19 — Hotspot: Yes/No 3-Statement Matrix (VNet Peering Gateway Transit Trap)
Hub VNet `vnet-hub` contains a deployed **Azure VPN Gateway** in `GatewaySubnet`. Spoke VNet `vnet-spoke1` (`10.1.0.0/16`) and Spoke VNet `vnet-spoke2` (`10.2.0.0/16`) are each peered directly to `vnet-hub`, **not** peered to each other. Select **Yes** if true, or **No** if false.

| Statement | Yes | No |
| :--- | :---: | :---: |
| 1. For `vnet-spoke1` VMs to reach on-premises servers through `vnet-hub`'s VPN Gateway without deploying a separate VPN Gateway in `vnet-spoke1`, you must enable **`Allow gateway transit`** on the `vnet-hub → vnet-spoke1` peering AND **`Use remote gateways`** on the `vnet-spoke1 → vnet-hub` peering. | ○ | ○ |
| 2. You can enable **`Use remote gateways`** on `vnet-spoke1` even if `vnet-spoke1` already has its own local ExpressRoute or VPN Gateway deployed inside `vnet-spoke1/GatewaySubnet`. | ○ | ○ |
| 3. Simply enabling VNet peering between `vnet-spoke1 ↔ vnet-hub` and `vnet-spoke2 ↔ vnet-hub` automatically lets `vnet-spoke1` talk directly to `vnet-spoke2` with zero User-Defined Routes (UDRs) or Hub NVA/Firewall. | ○ | ○ |

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:** **1. Yes | 2. No | 3. No**
- **Rationale:**
  1. **Yes:** Exact AZ-104 Gateway Transit pairing: **Hub = `Allow gateway transit`**, **Spoke = `Use remote gateways`** (plus `Allow forwarded traffic`).
  2. **No:** Brutal AZ-104 trap! A spoke VNet **cannot** enable `Use remote gateways` if it **already has its own local Virtual Network Gateway** configured!
  3. **No:** VNet Peering is **non-transitive**. Spoke-to-Spoke traffic requires either direct spoke-to-spoke peering, Virtual WAN, or **UDRs pointing next-hop `VirtualAppliance` to an Azure Firewall / NVA in `vnet-hub`** (with `Allow forwarded traffic` enabled on the peerings).

</details>

---

### Question 20 — Drag-and-Drop Matching (4-Way Azure Load-Balancing Architecture Matrix)
Match each traffic-routing requirement to the exact Azure load-balancing service.

| Traffic-Routing Requirement | Azure Service |
| :--- | :--- |
| 1. **Global** Layer-7 HTTP/HTTPS reverse proxy with Anycast edge caching, SSL offloading, URL path routing, and integrated global WAF across `East US`, `West Europe`, and `Japan East`. | `[ Service A ]` |
| 2. **Regional** Layer-7 HTTP/HTTPS reverse proxy injected into a dedicated VNet subnet supporting cookie-based session affinity, host/path routing, mTLS, and OWASP WAF v2 for VMs/containers in `East US`. | `[ Service B ]` |
| 3. **Global DNS-level** traffic router returning the lowest-latency or priority endpoint IP/CNAME across Azure and non-Azure on-premises datacenters for **non-HTTP** (UDP/TCP custom game server) or HTTP workloads without proxying payload packets. | `[ Service C ]` |
| 4. **Regional Layer-4** ultra-low-latency TCP/UDP packet pass-through balancer distributing SQL (`TCP 1433`) or custom binary RPC traffic across zonal VMs inside `East US`. | `[ Service D ]` |

*Choices:* `Azure Front Door` | `Azure Application Gateway` | `Azure Traffic Manager` | `Azure Load Balancer`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Azure Front Door`** *(Global + Layer 7 HTTP/S + Anycast CDN/WAF)*
  - **2 → `Azure Application Gateway`** *(Regional + Layer 7 HTTP/S + VNet-resident + WAF)*
  - **3 → `Azure Traffic Manager`** *(Global + DNS-based + Any protocol; clients connect directly to resolved endpoint IP)*
  - **4 → `Azure Load Balancer`** *(Regional + Layer 4 TCP/UDP)*

</details>

---

### Question 21 — Single Choice (Azure Bastion SKUs & Native SSH/RDP Client Tunneling)
Security policy forbids Public IP addresses on all VMs and mandates that engineers connect to Linux/Windows VMs directly from their local **Windows Terminal (`ssh` / `mstsc.exe`)** via `az network bastion ssh` / `az network bastion rdp` (including local file transfer and custom TCP port tunneling), rather than solely through an HTML5 browser tab. Which minimum **Azure Bastion SKU** and subnet requirements apply?

- A. **Azure Bastion `Standard` SKU** (or `Premium`, with *"Native client support"* enabled) deployed into a dedicated subnet named **`AzureBastionSubnet`** with a minimum CIDR prefix of **`/26`** (or larger, e.g., `/25`).
- B. Azure Bastion `Developer` or `Basic` SKU deployed inside `GatewaySubnet` (`/29`).
- C. Azure Bastion `Basic` SKU deployed in `snet-vms` alongside the target VMs.
- D. Azure NAT Gateway `Standard` SKU on `AzureFirewallSubnet`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. Dedicated subnet name must be **exact**: **`AzureBastionSubnet`**, minimum size **`/26`** (supports host scaling from 2 to 50 instances on Standard/Premium).
  2. **`Basic` SKU** supports **browser-only** RDP/SSH on fixed ports (`3389`/`22`). **Native client tunneling (`az network bastion ssh/rdp/tunnel`)**, custom ports, browser file upload/download, and Kerberos auth require **`Standard` SKU** (and session screen recording / zero-VNet private-only deployment belong to **`Premium` SKU**).

</details>

---

### Question 22 — Single Choice (Service Endpoints vs. Private Endpoints DNS & Exfiltration Trap)
A VM `vm-etl-01` in `vnet-analytics` connects to `stwarehouse.blob.core.windows.net`. Compare enabling a **`Microsoft.Storage` Service Endpoint** on the subnet versus deploying an **Azure Private Endpoint** for `stwarehouse` (`blob` sub-resource). Which technical distinction is **100% accurate**?

- A. With a **Service Endpoint**, `stwarehouse.blob.core.windows.net` still resolves to its **public IP**, traffic routes optimally over the Azure backbone using the VNet private source IP, **on-premises VPN/ExpressRoute hosts CANNOT reach `stwarehouse` through that Service Endpoint**, and unless **Service Endpoint Policies** are added, a rogue insider inside `vm-etl-01` could still write stolen data out to *their own external* Azure Storage Account in the same region; whereas a **Private Endpoint** assigns a **private IP (`10.x.x.x`) from your VNet subnet** to *only that specific storage account instance*, is reachable from **on-premises over VPN/ExpressRoute**, and inherently blocks exfiltration to other storage accounts.
- B. A Service Endpoint assigns a private NIC IP inside your subnet and requires `privatelink.blob.core.windows.net` Private DNS records.
- C. On-premises servers over ExpressRoute Private Peering natively traverse VNet Service Endpoints without any proxy or Private Endpoint.
- D. Private Endpoints work only for Azure VMs and cannot target PaaS services like Key Vault, SQL Database, or Storage.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Masterclass comparison tested across AZ-104, AZ-305, AZ-500, and AZ-700:
  - **Service Endpoint:** Keeps **public IP** in DNS, switches source identity from VM public IP to VNet/Subnet ID, **not accessible from on-premises**, and permits outbound access to *any* Azure Storage account unless constrained by **Service Endpoint Policies**.
  - **Private Endpoint (Private Link):** Maps **one specific PaaS resource instance** (`blob`, `file`, `vault`, `sqlServer`) to a **private NIC IP** in your subnet (requires **`privatelink.<service>` DNS** resolution), works seamlessly from **on-premises over VPN/ExpressRoute** and peered VNets, and prevents data exfiltration to unauthorized accounts!

</details>

---

### Question 23 — Single Choice (Public IP SKU Upgrade & `GatewaySubnet` NSG/UDR Hazard)
An administrator is modernizing hybrid networking in `vnet-core`. Which action will **immediately fail or break Azure platform routing**?

- A. Associating a **Network Security Group (NSG)** to **`GatewaySubnet`** (where the VPN/ExpressRoute Virtual Network Gateway lives), or associating a User-Defined Route (UDR) on `GatewaySubnet` with a `0.0.0.0/0` default route.
- B. Disassociating a `Basic` Dynamic Public IP from a stopped VM NIC, changing its allocation to `Static`, and upgrading its SKU to `Standard` (for resources that support in-place Basic → Standard IP upgrade before retirement).
- C. Attaching an NSG to a standard workload subnet `snet-app` and an ASG to its VM NICs.
- D. Creating a `/27` `GatewaySubnet` to accommodate coexisting ExpressRoute and Site-to-Site VPN Gateways.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Explicit Microsoft Azure networking rule:
  1. **NEVER associate an NSG with `GatewaySubnet`**—it disrupts gateway control/keepalive traffic and causes VPN/ExpressRoute gateways to stop functioning (ARM actively blocks or warns against this).
  2. **NEVER attach a `0.0.0.0/0` default UDR to `GatewaySubnet`** (only `propagateGatewayRoutes: true` specific return routes to spoke NVAs when inspecting traffic via Firewall).
  3. Notice *D* is a great best practice: Microsoft explicitly recommends **`/27` or larger** for `GatewaySubnet`!

</details>

---

### Question 24 — Drag-and-Drop Matching (Network Watcher Diagnostic Tools)
Match each live troubleshooting symptom to the single most targeted **Azure Network Watcher** tool.

| Troubleshooting Symptom | Network Watcher Tool |
| :--- | :--- |
| 1. Quickly test whether an inbound or outbound TCP packet (`10.1.0.4:51423 → 10.2.0.10:443`) is allowed or denied by NSG/Azure Virtual Network Manager security admin rules—and return the exact offending rule name. | `[ Tool A ]` |
| 2. Determine why packets from `vm-app` (`10.1.0.4`) destined for `192.168.50.10` are being black-holed instead of reaching the Hub NVA—by returning the exact `NextHopType` (`VirtualAppliance`, `VirtualNetworkGateway`, `Internet`, or `None`) and route table ID. | `[ Tool B ]` |
| 3. Compute the merged union of Subnet-level and NIC-level NSG rules currently active on `vm-app-nic01` to resolve a dual-NSG conflict. | `[ Tool C ]` |
| 4. Diagnose an intermittent Site-to-Site IPsec IKEv2 VPN tunnel drop by generating diagnostic logs on the Virtual Network Gateway into a Storage Account. | `[ Tool D ]` |

*Choices:* `IP Flow Verify` | `Next Hop` | `Effective Security Rules` | `VPN Troubleshoot`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `IP Flow Verify`** *(5-tuple simulation against active NSG & AVNM rules specifying `Access: Allow/Deny` + exact rule name.)*
  - **2 → `Next Hop`** *(Inspects effective system + BGP + UDR routing table for a specific destination IP; returns `None` when no valid route exists.)*
  - **3 → `Effective Security Rules`** *(Displays aggregated Subnet + NIC NSG rules evaluated on a VM NIC.)*
  - **4 → `VPN Troubleshoot`** *(Runs health & IKE handshake diagnostics on Virtual Network Gateways and Connections, writing detailed zip logs to Blob Storage.)*

</details>

---

### Question 25 — Multiple Select (Point-to-Site [P2S] VPN Protocols & Authentication Matrix)
Remote engineers on Windows, macOS, and Linux laptops connect to `vnet-hub` over a **Point-to-Site (P2S) VPN Gateway (`VpnGw2AZ`)**. Leadership mandates **Microsoft Entra ID native authentication with Conditional Access MFA** (no client certificates distributed to laptops). Which **two** requirements must be configured? (Choose two.)

- A. Select **`OpenVPN (SSL)`** as the P2S tunnel type (because Microsoft Entra ID native authentication is supported **exclusively with `OpenVPN`**, NOT `IKEv2` or `SSTP`!).
- B. Deploy and configure the **Azure VPN Client** app (granting admin consent to the Azure VPN Enterprise Application in Microsoft Entra ID and importing the downloaded `azurevpnconfig.xml` profile).
- C. Select **`SSTP` only** so macOS and Linux laptops authenticate natively over TCP 443 with Entra MFA.
- D. Deploy a `Basic` SKU VPN Gateway (`Basic` VPN SKU supports OpenVPN + Entra ID authentication + Zone Redundancy).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Classic AZ-104 & AZ-700 P2S matrix trap!
  - **Microsoft Entra ID authentication** on P2S VPN requires **1) `OpenVPN` protocol**, **2) Non-Basic VPN SKU (`VpnGw1..5` / `AZ`)**, and **3) Azure VPN Client**!
- **Why Distractors Fail:**
  - *C:* **SSTP** is **Windows-only** and does **not** support native Entra ID OAuth/Conditional Access MFA!
  - *D:* `Basic` VPN Gateway SKU does **not** support OpenVPN, IKEv2 P2S, Entra ID auth, RADIUS, or Availability Zones.

</details>


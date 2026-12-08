# AZ-700 Brutal MCQs: Designing and Implementing Microsoft Azure Networking Solutions (20 Questions)

- **Exam:** AZ-700 — Microsoft Certified: Azure Network Engineer Associate
- **Domains Covered:** Core Networking (`20–25%`), Connectivity Services (`20–25%`), Application Delivery (`20–25%`), Private Access (`5–10%`), Secure Network Connectivity (`15–20%`)
- **Formats Included:** Single Choice, Multiple Select, Hotspot (BGP / Private DNS Resolver / Virtual WAN / ExpressRoute), Build List, Drag-and-Drop

---

### Question 1 — Drag-and-Drop Matching (ExpressRoute SKUs: Local vs. Standard vs. Premium & Add-Ons)
Match each enterprise hybrid WAN requirement to the exact **Azure ExpressRoute** SKU or feature.

| Enterprise Hybrid WAN Requirement | ExpressRoute SKU / Feature |
| :--- | :--- |
| 1. Connect an on-premises colocation rack in Ashburn exclusively to Azure `East US` (located next to that peering location) with **unlimited inbound AND unlimited outbound data transfer included** in the fixed monthly port charge (cannot reach other Azure regions over the circuit). | `[ Option A ]` |
| 2. Connect a London datacenter to **all Azure regions within the Europe geopolitical boundary** (`West Europe`, `North Europe`, `UK South`, `Germany West Central`), supporting up to **4,000 IPv4 BGP routes** on Private Peering. | `[ Option B ]` |
| 3. Connect a New York headquarters circuit to Azure VNets **globally across continents** (including `Japan East` and `Brazil South`), increase the Private Peering BGP route limit to **10,000 prefixes**, and link up to **100 VNets** (depending on bandwidth). | `[ Option C ]` |
| 4. Enable direct datacenter-to-datacenter WAN traffic between your **Tokyo on-premises branch** (on ExpressRoute Circuit 1) and your **Frankfurt on-premises branch** (on ExpressRoute Circuit 2) riding directly across **Microsoft's global fiber backbone** instead of buying a separate MPLS carrier circuit. | `[ Option D ]` |

*Choices:* `ExpressRoute Local` | `ExpressRoute Standard` | `ExpressRoute Premium` | `ExpressRoute Global Reach`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `ExpressRoute Local`** *(Single metro-adjacent Azure region [1–2 regions near peering site] + **Unlimited Data** included!)*
  - **2 → `ExpressRoute Standard`** *(All regions within the **same geopolitical region**, max 4,000 private routes, default 10 VNet links.)*
  - **3 → `ExpressRoute Premium`** *(**Global cross-geopolitical** Azure region reach, **10,000 BGP routes**, expanded VNet link limits.)*
  - **4 → `ExpressRoute Global Reach`** *(Links two ExpressRoute circuits together so **on-premises ↔ on-premises** traffic traverses Microsoft's global WAN!)*

</details>

---

### Question 2 — Single Choice (ExpressRoute FastPath, UltraPerformance Gateway & MACsec Encryption)
A high-frequency financial market data feed runs over a **100-Gbps ExpressRoute Direct** port into an Azure VNet hosting 80 Linux trading VMs. Network engineers want:
1. Data-plane packets from on-premises to **bypass the ExpressRoute Virtual Network Gateway** and flow directly from the Microsoft Enterprise Edge (`MSEE`) routers to the trading VM NICs in the VNet to minimize hop latency and bypass gateway bandwidth ceilings, AND
2. **Layer-2 hardware wire-speed encryption** between the customer's edge router and Microsoft's `MSEE` ports, plus **Layer-3 end-to-end encryption** all the way into the Azure VNet.

Which architecture satisfies **all** requirements?

- A. Deploy an **`ErGw3AZ` or `UltraPerformance` ExpressRoute Gateway** and enable **ExpressRoute FastPath** (note: even with FastPath bypassing the gateway on the data plane, **an `UltraPerformance` or `ErGw3AZ` gateway MUST still exist in `GatewaySubnet` to exchange BGP control-plane routes!**), enable **MACsec (IEEE 802.1AE)** on the **ExpressRoute Direct** physical ports for Layer-2 Customer-Router ↔ MSEE encryption, and run an **IPsec VPN tunnel over ExpressRoute Private Peering** for end-to-end Layer-3 encryption into the VNet!
- B. Delete the ExpressRoute Virtual Network Gateway completely once FastPath is checked (`FastPath` eliminates the need for any gateway in `GatewaySubnet`).
- C. Enable MACsec on a standard 50-Mbps third-party provider-managed layer-3 circuit (`MACsec` is supported on all shared provider circuits without ExpressRoute Direct).
- D. Use a `Basic` SKU ExpressRoute Gateway with `FastPath`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Triple AZ-700 ExpressRoute trap!
  1. **FastPath** bypasses the ExpressRoute VNet Gateway on the **data plane**, **but you STILL MUST deploy an `UltraPerformance` or `ErGw3AZ` gateway** in `GatewaySubnet` because the gateway handles **control-plane BGP route programming** (*B & D fail*)!
  2. **MACsec** encrypts Layer-2 point-to-point links between customer routers and MSEE **exclusively on `ExpressRoute Direct` (10 Gbps / 100 Gbps dedicated ports)**—never on shared provider circuits (*C fails*), and MACsec terminates at the MSEE edge, so end-to-end encryption into the VNet adds **IPsec S2S VPN over ExpressRoute Private Peering**!

</details>

---

### Question 3 — Hotspot: Azure DNS Private Resolver (Inbound vs. Outbound Endpoints & Forwarding Rulesets)
Your enterprise replaces custom IaaS BIND/Windows DNS forwarder VMs in `vnet-hub` (`10.0.0.0/16`) with **Azure DNS Private Resolver** to achieve bidirectional hybrid DNS resolution between on-premises Active Directory (`corp.contoso.internal` on `192.168.10.53`) and Azure Private Endpoints (`privatelink.blob.core.windows.net`). Complete the exact subnet and endpoint rules:

```text
1. Component & Subnet Requirement Allowing On-Premises DNS Servers (`192.168.10.53`) to Forward Queries for `*.privatelink.blob.core.windows.net` INTO Azure:
   [ Inbound Endpoint assigned a static/dynamic Private IP inside a dedicated `/28` to `/24` subnet delegated exclusively to `Microsoft.Network/dnsResolvers` / Outbound Endpoint / Public DNS Alias Record ]

2. Component Required Allowing Azure VMs in Spoke VNets to Conditionally Forward Queries for `*.corp.contoso.internal` OUT Over ExpressRoute to `192.168.10.53`:
   [ Outbound Endpoint (in a SECOND separate `/28` to `/24` delegated subnet!) + DNS Forwarding Ruleset linked to the Spoke VNets / Inbound Endpoint alone / Private DNS Zone Auto-Registration ]

3. Can an Inbound Endpoint and an Outbound Endpoint of the Same Azure DNS Private Resolver Share the Same Subnet, or Sit Inside `GatewaySubnet`?
   [ No — Inbound and Outbound Endpoints MUST reside in separate dedicated subnets (minimum `/28`, maximum `/24`), cannot overlap with `GatewaySubnet` or any other resource, and cannot use `10.0.1.0/24–10.0.16.0/24` reserved ranges! / Yes — both share one `/29` subnet ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`Inbound Endpoint` in a dedicated `/28`–`/24` subnet delegated to `Microsoft.Network/dnsResolvers`** *(On-prem conditional forwarders point to this Inbound Endpoint's private IP!)*
  2. **`Outbound Endpoint` (in a second separate `/28`–`/24` subnet) + `DNS Forwarding Ruleset` linked to Spoke VNets** *(Spoke VNets do NOT need their own Private Resolvers—just link the Hub's **DNS Forwarding Ruleset** to every Spoke VNet!)*
  3. **`No — separate dedicated /28 to /24 subnets are mandatory, plus Microsoft documents restricted IP ranges (e.g., 10.0.1.0/24 through 10.0.16.0/24) that cannot be used by DNS Private Resolver!`** *(Classic brutal AZ-700 CIDR reservation trap!)*

</details>

---

### Question 4 — Single Choice (Azure Virtual WAN: Standard vs. Basic & Secure Virtual Hub Routing Intent)
A global retailer deploys **Azure Virtual WAN** across 3 regional hubs (`vwan-hub-eus`, `vwan-hub-weu`, `vwan-hub-sea`) connecting 120 branch SD-WAN VPN sites, 2 ExpressRoute circuits, and 45 Spoke VNets. Security mandates:
1. Full mesh **any-to-any transit** (VNet-to-VNet across hubs, Branch-to-VNet, Branch-to-Branch, VPN-to-ExpressRoute), AND
2. **All Internet-bound (`0.0.0.0/0`) AND all Private RFC1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`) East-West / Hybrid traffic** must automatically traverse an **Azure Firewall** deployed inside each Virtual Hub without manually maintaining hundreds of custom hub route tables.

Which Virtual WAN SKU and feature must you configure?

- A. **Standard Virtual WAN** with **Azure Firewall Manager** converting each hub into a **Secured Virtual Hub**, configuring **Routing Intent and Routing Policies** (*Internet traffic = Azure Firewall* and *Private traffic = Azure Firewall*).
- B. **Basic Virtual WAN** (Basic Virtual WAN supports Site-to-Site VPN only—**no** ExpressRoute, **no** P2S User VPN, **no** inter-hub VNet-to-VNet transit, and **no** Azure Firewall Secure Hub!).
- C. Manually attach Network Security Groups directly onto Virtual WAN `defaultRouteTable` inside the Microsoft-managed hub VNet.
- D. Enable `AllowGatewayTransit` manually between two Virtual WAN managed hubs.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. **Basic vs. Standard Virtual WAN:** `Basic` supports **Site-to-Site VPN ONLY** inside a single hub. `Standard` unlocks **ExpressRoute, User VPN (P2S), Inter-hub any-to-any mesh, VPN↔ExpressRoute transit, Custom Route Tables/Labels, and Secured Virtual Hubs (Azure Firewall / NVA)**!
  2. **Routing Intent & Routing Policies** on a Secured Virtual Hub declaratively program `0.0.0.0/0` and RFC1918 (`10/8`, `172.16/12`, `192.168/16`) next-hops through the hub Azure Firewall across all spoke VNets and branches automatically!

</details>

---

### Question 5 — Single Choice (Active-Active VPN Gateway with BGP over Dual On-Premises ISP Devices)
Your company has **two redundant on-premises VPN firewalls** (`203.0.113.10` on ISP-A and `198.51.100.20` on ISP-B) and requires a fully redundant **Active-Active IPsec IKEv2 Site-to-Site VPN** to Azure with automatic dynamic route failover (** zero single points of failure** on either side, resulting in **4 active IPsec tunnels**). What exact resources and settings must you configure in Azure?

- A. Deploy a zone-redundant **Virtual Network Gateway (`VpnGw2AZ`)** with **`Active-active mode = Enabled`** (which requires assigning **two** Standard Public IP addresses onto the Azure VPN Gateway!) + **`Enable BGP` (`ASN 65515` default)**, create **two Local Network Gateways** (`lng-ispa` for `203.0.113.10` and `lng-ispb` for `198.51.100.20`, each with BGP peer IP & ASN enabled), and create **two `IPsec` Connections**—establishing a **`2 × 2 = 4` full-mesh tunnel topology** using ECMP!
- B. Deploy an Active-Standby `Basic` VPN Gateway with 1 Public IP and static policy-based selectors (`UsePolicyBasedTrafficSelectors` without BGP).
- C. Assign `ASN 65515` to both the on-premises firewalls AND the Azure VPN Gateway (`eBGP` requires distinct ASNs; `65515` is reserved by Azure VPN/ExpressRoute Gateways by default!).
- D. Create 1 Local Network Gateway listing both public IPs separated by a semicolon without enabling Active-Active on the Azure Gateway.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-700 full-redundancy VPN architecture:
  - **2 Azure Gateway instances** (`Active-Active` = 2 Public IPs) × **2 On-Premises VPN devices** (`2 Local Network Gateways`) = **4 concurrent IPsec tunnels** balanced via **BGP ECMP**!
  - Note *C*'s BGP ASN trap: Azure's default VPN Gateway ASN is **`65515`** (and `65517–65520` are Azure-reserved internal ASNs)—on-premises BGP peers must use a **different** private/public ASN (e.g., `65001`)!

</details>

---

### Question 6 — Multiple Select (BGP Route Selection & Asymmetric Routing Prevention Across Coexisting ExpressRoute + S2S VPN Backup)
An enterprise connects its datacenter to `vnet-hub` via **both** a primary **10-Gbps ExpressRoute circuit** and a backup **Site-to-Site IPsec VPN** (`GatewaySubnet` `/27` hosting both gateways). Which **two** routing rules govern Azure's path selection and prevent asymmetric routing? (Choose two.)

- A. When both ExpressRoute and S2S VPN advertise the **exact same CIDR prefix length** (e.g., `10.50.0.0/16`), **Azure automatically prefers ExpressRoute over Site-to-Site VPN** regardless of BGP AS-Path prepending on the VPN—**HOWEVER**, **Longest Prefix Match (LPM) always wins first**, so if the S2S VPN advertises a more specific `/24` (`10.50.1.0/24`) while ExpressRoute advertises `/16`, Azure WILL route `10.50.1.0/24` over the slower VPN!
- B. To accelerate link-failure detection on ExpressRoute Private Peering from ~180 seconds (default BGP hold timer) down to **sub-second failover**, enable **Bidirectional Forwarding Detection (`BFD`)** on your customer edge (`CE`/`PE`) routers (BFD is enabled by default on all Microsoft `MSEE` Private Peering interfaces!).
- C. Azure prefers static S2S VPN over ExpressRoute when both advertise identical `/16` prefixes.
- D. BFD must be manually purchased as a separate Azure resource in the Azure Portal before MSEE routers respond to BFD packets.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:**
  1. **Azure Effective Route Precedence:** **Longest Prefix Match (LPM)** *always* evaluates first! For **identical prefix lengths**: `User-Defined Route (UDR) > BGP (ExpressRoute preferred over VPN BGP) > System routes` (**A**).
  2. **BFD on ExpressRoute:** Microsoft enables **BFD (`300 ms × 3 ≈ <1 second` detection)** out-of-the-box on `MSEE` Private & Microsoft Peering—you simply configure BFD on your on-premises router (*D is false*) (**B**)!

</details>

---

### Question 7 — Single Choice (Azure Traffic Manager Nested Profiles & `MinChildEndpoints` Failover Logic)
A global SaaS application uses **Azure Traffic Manager** to route users with **Performance** (lowest latency) routing across Europe and North America. Inside Europe (`West Europe`), there are **two deployment stamps** (`stamp-weu-a` receiving 80% canary weight and `stamp-weu-b` receiving 20% canary weight)—and if **both** stamps drop unhealthy (or fewer than 2 stay up), all European traffic must fail over automatically to `North Europe`. How do you model multi-method composition (`Performance` outer + `Weighted`/`Priority` inner) in Traffic Manager?

- A. Configure **Nested Traffic Manager Profiles**: create a **Parent Profile** (`Performance` routing) pointing to a **Child Profile** for `West Europe` (`Weighted` routing across `stamp-weu-a` [80] and `stamp-weu-b` [20]), setting **`MinChildEndpoints = 2`** on the nested endpoint reference so the Parent treats `West Europe` as degraded and fails over to `North Europe` if either stamp fails!
- B. Combine `Performance` and `Weighted` simultaneously on a single flat Traffic Manager profile without nesting.
- C. Use Azure Load Balancer cross-region Basic SKU to balance DNS records.
- D. Set DNS TTL to `86400` seconds (24 hours) to achieve sub-minute DNS failover.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** A single Traffic Manager profile supports only **one** routing method (`Priority`, `Weighted`, `Performance`, `Geographic`, `Multivalue`, or `Subnet`). **Nested Traffic Manager Profiles** combine multiple routing methods hierarchically and expose **`MinChildEndpoints`** (default `1`) to control the exact healthy-endpoint quorum threshold before the parent profile fails over!

</details>

---

### Question 8 — Hotspot: Azure Application Gateway v2 Architecture, Autoscaling & End-to-End TLS
Complete the **Azure Application Gateway v2 (`Standard_v2` / `WAF_v2`)** networking and certificate requirements below:

```text
1. Dedicated Subnet Constraint for Application Gateway v2:
   Can VMs, Private Endpoints, or Application Gateway v1 instances be deployed inside the same subnet as Application Gateway v2?
   [ No — Application Gateway v2 subnet can ONLY contain Application Gateway v2 instances (recommended `/24` to support up to 125 autoscaled instances + maintenance upgrades!) / Yes — mix VMs, Bastion, and AppGW v2 freely ]

2. Requirement When `outing` End-to-End TLS (`HTTPS Listener → HTTPS Backend Settings` on Port `443`) to Backend VMs Using Certificates Signed by an Internal Enterprise Root CA (`ContosoInternalRootCA`):
   [ Upload the `.cer` Public Root Certificate of `ContosoInternalRootCA` to Application Gateway v2 Backend Settings (Trusted Root Certificates) AND ensure the backend VM cert's `CN`/`SAN` matches the Backend Settings host header / Pick host name from backend target! / Upload v1 `.pfx` private key to Backend Settings / Disable health probes ]

3. Can Application Gateway v2 Be Deployed Purely Private-Only (Internal Frontend IP ONLY, Zero Public Frontend IP)?
   [ Yes — modern Application Gateway v2 supports private-only frontend IP deployments (when internet egress / private management link requirements are met; earlier v2 previews required a public IP, now private-only v2 is GA!) / Only v1 Basic supports private IPs ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`No — Application Gateway v2 subnet can ONLY contain Application Gateway v2 instances`**
  2. **`Upload the .cer Public Root Certificate of ContosoInternalRootCA to Backend Settings AND ensure CN/SAN hostname matches`** *(In **AppGW v1**, you uploaded individual leaf `.cer` certs; in **AppGW v2**, you upload the **Trusted Root CA `.cer`**—and if `CN`/`SAN` mismatches `10.x.x.x` backend IP, Backend Health fails with `CertificateCommonNameMismatch` unless host-header override / `Pick host name from backend target` aligns with the cert FQDN!)*
  3. **`Yes — private-only frontend IP deployments on Application Gateway v2 are supported`**

</details>

---

### Question 9 — Single Choice (Azure Virtual Network Manager [AVNM]: Security Admin Rules vs. NSGs!)
A central NetSec team manages **300 Virtual Networks across 40 subscriptions** using **Azure Virtual Network Manager (AVNM)**. Application owners hold `Network Contributor` inside their own Landing Zone subscriptions and manage their own subnet **NSGs**. NetSec must **globally block inbound TCP ports `22` (SSH), `3389` (RDP), and `445` (SMB) from the Internet** across all 300 VNets so that **even if an application owner adds an NSG rule `Priority 100 Allow Any → 3389` on their VM subnet, the traffic is STILL dropped**, while still allowing NetSec to carve out a safe exception where traffic evaluates down to local NSGs for approved Bastion hosts. How do **AVNM Security Admin Rules** work?

- A. **AVNM Security Admin Rules are evaluated BEFORE Network Security Groups (NSGs)!**
  - An AVNM **`Deny`** rule drops traffic immediately (local NSG `Allow` rules **cannot** override it!).
  - An AVNM **`Always Allow`** rule permits traffic immediately (skipping NSG evaluation completely—use cautiously for mandatory monitoring/SOC agents!).
  - An AVNM **`Allow`** rule permits traffic past the AVNM layer **AND passes the packet onward to be evaluated by local Subnet/NIC NSGs**!
- B. Local NIC NSGs always evaluate before AVNM Security Admin Rules and override AVNM `Deny` rules.
- C. AVNM `Allow` and AVNM `Always Allow` behave identically and both bypass all NSGs.
- D. AVNM only supports hub-and-spoke topologies inside a single subscription (cannot span Management Groups).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** One of the sharpest modern AZ-700 & AZ-500 questions! Memorize the **3 AVNM Security Admin Rule actions** evaluated **prior to NSGs**:
  1. **`Deny`**: Stops packet immediately; NSGs never see it.
  2. **`Always Allow`**: Forces allow immediately; **bypasses NSGs completely**!
  3. **`Allow`**: Passes AVNM check and **hands evaluation over to NSGs** (so local teams can still restrict further via NSGs)!

</details>

---

### Question 10 — Single Choice (Azure Private Link Service [Custom Provider] Behind Standard Internal Load Balancer — NAT IP Trap)
A SaaS ISV runs its multi-tenant payment processing cluster on VMs inside `vnet-provider` (`10.100.0.0/16`) behind a **Standard Internal Load Balancer** and exposes it via **Azure Private Link Service (PLS)** to 50 enterprise bank customers—**five of whom ALSO use the exact overlapping CIDR `10.100.0.0/16` in their own consumer VNets**! How does **Azure Private Link Service** prevent IP address conflict despite identical `10.100.0.0/16` CIDRs on both sides, and why did connection attempts fail when the ISV allocated only **1 Private Link Service NAT IP** during a 90,000-concurrent-connection spike?

- A. **Private Link Service** performs bidirectional source/destination **NAT** at the provider edge using **PLS NAT IP Configurations** allocated from a subnet in `vnet-provider`—completely hiding overlapping `10.100.0.0/16` address spaces from consumers! Each single PLS NAT IP supports up to ~**64,000 concurrent TCP flows per backend VM**, so exceeding 64,000 concurrent connections from one consumer to one backend requires assigning **multiple PLS NAT IP addresses (up to 8 NAT IPs)** on the Private Link Service!
- B. Private Link Service requires VNet Peering between `vnet-provider` and all 50 customers and fails whenever CIDRs overlap.
- C. Private Link Service works behind a `Basic` Public Load Balancer.
- D. Private Link Service requires enabling `Floating IP` on the PLS NAT subnet NSG.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Hits every core AZ-700 **Private Link Service** mechanic:
  - Must attach to the frontend of a **Standard Internal Load Balancer** (*C fails*).
  - **Overlapping CIDRs ARE fully supported** (*B fails*) because consumer Private Endpoints connect through the provider's **PLS NAT IP(s)**—translating consumer source IPs into the provider's NAT subnet IP!
  - Adding **up to 8 PLS NAT IPs** scales beyond single-IP 64k ephemeral TCP port exhaustion.

</details>

---

### Question 11 — Single Choice (Cross-Region Load Balancer [Global Standard Load Balancer] Floating IP & Backend Rule)
You need a **Global Layer-4 anycast TCP/UDP frontend IP** spanning two regional Standard Public Load Balancers (`lb-eastus` and `lb-westeurope`) so non-HTTP gaming UDP packets automatically route to the closest healthy region with **client source IP preservation** (zero SNAT rewriting of the gamer's real public IP!). What does **Azure Cross-Region Load Balancer** require and enforce?

- A. Attach existing regional **Standard Public Load Balancers** as the backends of a **Cross-Region Standard Load Balancer**, noting that Cross-Region Load Balancer **automatically enforces Floating IP (preserving the original client public source IP end-to-end)** and supports only **Public** Standard Load Balancers (no internal private cross-region LB).
- B. Attach `Basic` Internal Load Balancers directly to a Cross-Region Load Balancer.
- C. Cross-Region Load Balancer terminates TLS 1.3 certificates and rewrites HTTP URL paths.
- D. Cross-Region Load Balancer rewrites every client's source IP to `168.63.129.16`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Cross-Region Load Balancer** provides global Geo-Anycast Layer-4 high availability across participating Azure regions, stacks strictly on top of regional **Standard Public Load Balancers**, and **preserves the original client IP** via mandatory Floating IP semantics!

</details>

---

### Question 12 — Build List / Sequence Ordering (Hub-and-Spoke Forced Tunneling Inspection Through Azure Firewall Without Asymmetric Drop)
Spoke VNet `vnet-app` (`10.1.0.0/16`) is peered to Hub VNet `vnet-hub` (`10.0.0.0/16`), which contains an **ExpressRoute Gateway** (`GatewaySubnet`) and **Azure Firewall** (`10.0.1.4` in `AzureFirewallSubnet`). On-premises networks (`192.168.0.0/16`) connect via ExpressRoute. Currently, packets from `192.168.0.0/16 → 10.1.0.10` bypass Azure Firewall directly from `GatewaySubnet` to `vnet-app`, while return packets from `10.1.0.10 → 192.168.0.0/16` hit Azure Firewall via spoke UDR—causing **stateful firewall asymmetric packet drops**! Place the **4 exact routing configurations** required for symmetrical bidirectional inspection:

**Candidate Configurations:**
1. On the `vnet-app` spoke workload subnet Route Table (`rt-spoke`), add a UDR for **`192.168.0.0/16` (or `0.0.0.0/0`) → Next hop `VirtualAppliance` (`10.0.1.4` Azure Firewall)** AND set **`Propagate gateway routes = No (Disabled)`** so ExpressRoute BGP doesn't override or bypass the firewall!
2. On **`GatewaySubnet`** in `vnet-hub`, associate a Route Table (`rt-gw`) containing a specific UDR for **`10.1.0.0/16` → Next hop `VirtualAppliance` (`10.0.1.4` Azure Firewall)** with **`Propagate gateway routes = Yes (Enabled)`** (NEVER put a `0.0.0.0/0` UDR on `GatewaySubnet`!).
3. On **`AzureFirewallSubnet`**, ensure either default system/BGP routes reach `192.168.0.0/16` via `VirtualNetworkGateway` and `10.1.0.0/16` via VNet Peering (with `Propagate gateway routes = Yes`), and create explicit **Network Rules** allowing `192.168.0.0/16 ↔ 10.1.0.0/16`.
4. Ensure VNet peering between `vnet-hub` and `vnet-app` has **`Allow forwarded traffic = Enabled`** (plus Gateway Transit as appropriate).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Sequence:** **1 → 2 → 3 → 4**
- **Why Correct:** The classic AZ-700 asymmetric routing killer! Without Step 2 (**UDR on `GatewaySubnet` for the spoke CIDR `10.1.0.0/16 → 10.0.1.4`**) + Step 1 (**`Propagate gateway routes = Disabled` on the spoke subnet**), inbound on-prem → spoke packets take the direct VNet Peering system route bypassing Azure Firewall while outbound spoke → on-prem packets traverse Azure Firewall—causing TCP `SYN-ACK` asymmetric drops!

</details>

---

### Question 13 — Single Choice (Azure Front Door Origin Groups, Health Probes & `X-Azure-FDID` Origin Lockdown)
You deploy **Azure Front Door Standard** in front of a multi-region **Azure App Service** (`app-eus.azurewebsites.net` and `app-weu.azurewebsites.net`) where Budget constraints preclude Front Door Premium Private Link. Even though you add an App Service **Access Restriction** allowing only the **`AzureFrontDoor.Backend`** service tag, a penetration tester creates *their own* rogue Azure Front Door profile in *their own* subscription pointing at `app-eus.azurewebsites.net`—**and bypasses your WAF** because their rogue Front Door ALSO originates from the `AzureFrontDoor.Backend` IP space! How do you close this multi-tenant Front Door bypass hole completely?

- A. On the App Service **Access Restrictions** rule for Service Tag `AzureFrontDoor.Backend`, add an **HTTP Header filter** requiring **`X-Azure-FDID` equal to your exact Azure Front Door Profile's immutable Front Door ID GUID**!
- B. Allow `AzureCloud` service tag on priority `100`.
- C. Filter on `User-Agent: Mozilla/5.0` in Access Restrictions.
- D. Disable WAF on Front Door and rely solely on DNS obscurity.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Famous real-world & AZ-700/AZ-500 security exam question! The `AzureFrontDoor.Backend` service tag is shared by **all** Azure Front Door tenants globally. Azure Front Door strips any client-supplied `X-Azure-FDID` header and stamps every origin request with your profile's unique GUID—so locking App Service / Application Gateway / Firewall down to **`Service Tag = AzureFrontDoor.Backend` + `X-Azure-FDID = <your-FDID-GUID>`** guarantees **only your Front Door instance** can reach the origin!

</details>

---

### Question 14 — Multiple Select (Azure Route Server [ARS] Architecture & Dynamic NVA BGP Peering)
An enterprise deploys a third-party SD-WAN / Next-Gen Firewall **Network Virtual Appliance (NVA)** cluster inside `vnet-hub` alongside an **ExpressRoute Gateway** and wants dynamic BGP route exchange between the NVA, the VNet's VM NICs, and ExpressRoute **without manually updating UDR Route Tables** whenever SD-WAN branches come online. Which **two** technical rules govern **Azure Route Server (ARS)**? (Choose two.)

- A. **Azure Route Server** must be deployed into a dedicated subnet named **`RouteServerSubnet`** (minimum **`/27`** or larger) using BGP ASN **`65515`**, where it peers via BGP with your NVA to automatically inject NVA-advertised routes into every VM NIC inside the Hub VNet (and directly peered Spoke VNets!).
- B. Enabling **`Branch-to-branch` (`allowBranchToBranchTraffic`)** on Azure Route Server allows ARS to dynamically exchange BGP routes **between your third-party SD-WAN NVA and your Azure ExpressRoute / Azure VPN Virtual Network Gateway**!
- C. Azure Route Server sits in the **data plane** and inspects/forwards every gigabit of TCP payload packets between VMs and the NVA.
- D. You can assign any custom BGP ASN (such as `64512`) to Azure Route Server itself.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:**
  - **Control-Plane Only (*C is false!*):** Azure Route Server is purely a **BGP control-plane route reflector**—zero data-plane packets flow *through* `RouteServerSubnet`; packets go directly VM ↔ NVA!
  - **Fixed ASN `65515` (*D is false!*):** ARS strictly uses ASN **`65515`** (so your NVA must use a different ASN via eBGP, or iBGP multi-hop rules as documented—standard design uses a distinct NVA ASN!).

</details>

---

### Question 15 — Single Choice (VNet Traffic Analytics & VNet Flow Logs vs. Legacy NSG Flow Logs Retirement)
Microsoft has transitioned flow-logging recommendations from legacy **NSG Flow Logs** (scheduled for retirement; new creations blocked after June 2025, full retirement September 2027) to **Virtual Network (VNet) Flow Logs** integrated with **Traffic Analytics**. Which architectural advantage do **VNet Flow Logs** introduce that legacy NSG Flow Logs missed?

- A. **VNet Flow Logs** capture Layer-4 IP flow telemetry directly at the **Virtual Network, Subnet, or NIC scope—even on subnets or NICs that do NOT have an NSG attached** (such as `AzureFirewallSubnet` or `GatewaySubnet`!), recording encryption status (`ExpressRoute` / `VNet encryption`), ACL rule verdicts, and streaming directly into Storage + Log Analytics **Traffic Analytics**!
- B. VNet Flow Logs capture full Layer-7 unencrypted HTTP JSON request bodies (`POST /login` passwords) into `.pcap` files.
- C. VNet Flow Logs automatically block DDoS attacks without an NSG or Firewall.
- D. VNet Flow Logs store logs exclusively inside `Standard_GRS` storage accounts in a different region from the VNet (`Flow log storage account MUST be in the SAME region as the monitored VNet!`).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. Legacy NSG Flow Logs were blind to any subnet without an NSG (e.g., **`GatewaySubnet`**, where NSGs are forbidden!). **VNet Flow Logs** capture flows across the entire VNet regardless of NSG presence!
  2. Look at *D*'s classic placement trap: The destination **Storage Account** for Flow Logs **MUST reside in the EXACT SAME Azure Region** as the VNet/NSG being logged (whereas the **Traffic Analytics Log Analytics Workspace** can reside in any supported region!).

</details>

---

### Question 16 — Hotspot: Virtual Network Encryption (Accelerated Networking DTLS) Requirements
To meet strict zero-trust wire-encryption mandates inside Azure datacenters, you enable **Azure Virtual Network Encryption** (`enforcement: DropUnencrypted`) on `vnet-secure`. Complete the technical requirements:

```text
1. Underlying Transport Protocol & Hardware Offload Required on Participating VM SKUs for Wire-Speed Line-Rate VM-to-VM Encryption Inside/Across Peered VNets:
   [ DTLS 1.2 offloaded onto SmartNIC hardware requiring Accelerated Networking–supported VM SKUs / Guest OS OpenVPN TAP driver / TLS 1.0 in IIS ]

2. Behavior When `enforcement = DropUnencrypted` Is Configured on `vnet-secure` and a Legacy `B2s` VM SKU (Lacking VNet Encryption Support) Attempts to Talk to an Encrypted `D4s_v5` VM:
   [ Packets to/from unsupported non-encrypted VM NICs are dropped (whereas `AllowUnencrypted` falls back opportunistically) / Azure upgrades B2s to D4s_v5 free ]

3. Does Virtual Network Encryption Encrypt Traffic Traversing Private Endpoints or Public Internet Endpoints End-to-End?
   [ No — VNet Encryption specifically encrypts VM-to-VM NIC traffic across same-VNet, Regional VNet Peering, and Global VNet Peering! / Yes — replaces HTTPS on public internet ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`DTLS 1.2 offloaded onto SmartNIC hardware (Accelerated Networking–capable Gen 4/5+ VM sizes)`** *(Zero guest VM CPU overhead!)*
  2. **`Packets to/from unsupported non-encrypted VM NICs are dropped`**
  3. **`No — VNet Encryption specifically encrypts VM-to-VM NIC traffic across same-VNet, Regional Peering, and Global Peering`**

</details>

---

### Question 17 — Single Choice (Subnet Delegation & Dedicated Service Subnet Sizing Reference Trap)
An architect is carving out CIDR blocks inside Hub VNet `10.0.0.0/16` (`65,536` IPs). Which subnet naming or minimum CIDR prefix below is **INVALID** and will cause ARM deployment failure?

- A. **`AzureFirewallSubnet` with a `/26` CIDR (`64` IPs)**, **`AzureFirewallManagementSubnet` with a `/26` CIDR** (mandatory for Firewall Basic SKU or Forced Tunneling), **`AzureBastionSubnet` with a `/26` CIDR**, and **`RouteServerSubnet` with a `/27` CIDR (`32` IPs)** — all **VALID**; whereas creating **`AzureFirewallSubnet` with a `/27` CIDR** is **INVALID and fails**!
- B. Creating `AzureFirewallSubnet` as `/26` fails because Azure Firewall requires a minimum `/24`.
- C. Creating `GatewaySubnet` as `/27` fails because `GatewaySubnet` requires `/24`.
- D. Creating `RouteServerSubnet` as `/27` fails because Route Server requires `/25`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Memorize this exact **AZ-700 / AZ-104 Dedicated Subnet Minimum CIDR Cheat Table**:
  - **`AzureFirewallSubnet`**: Exact name, minimum **`/26`**!
  - **`AzureFirewallManagementSubnet`**: Exact name, minimum **`/26`**!
  - **`AzureBastionSubnet`**: Exact name, minimum **`/26`**!
  - **`RouteServerSubnet`**: Exact name, minimum **`/27`**!
  - **`GatewaySubnet`**: Exact name, technical minimum `/29` (legacy policy VPN), **official Microsoft recommended minimum `/27`** (required `/27`+ for coexisting ER+VPN or AZ SKUs)!
  - **Azure DNS Private Resolver Inbound/Outbound Subnets**: Arbitrary names, delegated, minimum **`/28`** to maximum **`/24`**!

</details>

---

### Question 18 — Single Choice (ExpressRoute Microsoft Peering + Route Filters / BGP Communities)
Historically, enterprises used **ExpressRoute Private Peering** for VNets and **ExpressRoute Microsoft Peering** when compliance mandated routing **Microsoft 365 (Exchange Online, SharePoint, Teams)** or **Azure PaaS public IPs (Azure Storage / SQL in `East US` ONLY)** over dedicated private circuits instead of the public internet. If you enable **Microsoft Peering** on an ExpressRoute circuit solely to reach **Azure SQL Database and Azure Storage public endpoints in `East US`** without accidentally flooding your on-premises router table with 2,000+ global Microsoft public prefixes across 60 regions, what must you attach to Microsoft Peering?

- A. Create an **Azure Route Filter** containing a rule matching the regional **BGP Community value** for `East US` (`12076:51004` style `12076:5xxxx` regional community tags) and attach the Route Filter to the circuit's **Microsoft Peering**!
- B. Attach a Network Security Group to the ExpressRoute Circuit resource.
- C. Enable `FastPath` on Microsoft Peering without a Route Filter (by default, newly enabled Microsoft Peering advertises **ZERO** prefixes until a **Route Filter** is attached!).
- D. Use Azure Private DNS Resolver to filter BGP `12076:*` communities.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Look at the huge operational fact in *C* too: when you first turn on **ExpressRoute Microsoft Peering**, Microsoft advertises **0 routes** to your router until you create and attach a **Route Filter** selecting the exact **BGP Community tags (`12076:...`)** for the specific Azure regions / M365 services (note M365 over ExpressRoute requires specific Microsoft authorization because M365 is optimized for direct local internet breakout)!

</details>

---

### Question 19 — Single Choice (Application Gateway URL Rewrite vs. Redirect & Mutual TLS [mTLS] Client Authentication)
A B2B Open Banking API hosted behind **Azure Application Gateway WAF v2** requires:
1. Strict **Mutual TLS (`mTLS`)** at the Application Gateway listener—verifying X.509 client certificates issued exclusively by `OpenBankingCA` (checking revocation via **OCSP**) and forwarding the verified client certificate's **`Subject DN` (`{var_client_certificate_subject}`)** in an HTTP header `X-Client-Cert-Subject` to the backend AKS pod!
2. Transparently translating external partner requests for `https://api.bank.com/v1/accounts/99` to backend path `/internal/ledger/accounts/99` **without** sending an HTTP `301/302` browser redirect changing the client's visible URL.

Which two Application Gateway v2 features implement 1 and 2?

- A. Attach an **SSL Profile** with **Client Authentication (Mutual TLS + Verify client certificate revocation = OCSP)** to the HTTPS Listener, AND attach a **Rewrite Set** rewriting the **URL Path** (`v1/accounts/(.*)` → `/internal/ledger/accounts/{uri_path_1}`) and setting request header `X-Client-Cert-Subject = {var_client_certificate_subject}`!
- B. Configure an HTTP `301 Permanent Redirect` rule on the Listener (which sends `Location:` back to the client exposing `/internal/ledger/...` externally!).
- C. Terminate mTLS on a Layer-4 Standard Load Balancer using `HA Ports`.
- D. Use Azure Traffic Manager header-rewrite rules (Traffic Manager is DNS-only and never sees HTTP headers or TLS handshakes!).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  - **SSL Profiles on AppGW v2** enforce edge **mTLS client certificate chain + OCSP revocation verification** and expose `var_client_certificate_*` server variables to the **Rewrite Engine**!
  - **URL Rewrite** mutates paths/query strings/headers **in-flight to the backend silently**, whereas **Redirect (`301/302/307/308`)** bounces the client to a new visible URL!

</details>

---

### Question 20 — Multiple Select (IPv6 Dual-Stack Virtual Networks in Azure)
An organization is modernizing its Azure virtual networks to support **IPv6 connectivity** for mobile carrier clients. Which **two** architectural rules govern **IPv6 in Azure Virtual Networks**? (Choose two.)

- A. Azure Virtual Networks do **not** support IPv6-only subnets—IPv6 in Azure VNets must be deployed as **Dual-Stack (`IPv4 + IPv6`)** on both the Virtual Network and participating Subnets, where each dual-stack subnet's IPv6 prefix **must be exactly a `/64` CIDR size**!
- B. A VM NIC using IPv6 must have **both** an IPv4 IP configuration and an IPv6 IP configuration, and Network Security Groups (NSGs), User-Defined Routes (UDRs), Standard Public/Internal Load Balancers, and VNet Peering all support IPv6 rules/prefixes alongside IPv4.
- C. Azure requires dual-stack subnets to use `/120` IPv6 prefixes and deletes all IPv4 addresses once IPv6 is added.
- D. Basic SKU Load Balancers support dual-stack IPv6 zone-redundant frontends.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** High-yield AZ-700 IPv6 rules:
  1. **Dual-Stack Only** (`IPv4 + IPv6`—never IPv6-only VNet).
  2. **Exact `/64` IPv6 subnet size requirement** (recommend allocating a `/48` or `/56` IPv6 space to the VNet so you can carve out clean `/64` subnets!) (**A**).
  3. **Standard SKU** Load Balancer & Public IPv6 are required (*D is false*) (**B**).

</details>

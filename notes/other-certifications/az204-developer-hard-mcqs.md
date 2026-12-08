# AZ-204 Brutal MCQs: Developing Solutions for Microsoft Azure (20 Questions)

- **Exam:** AZ-204 — Developing Solutions for Microsoft Azure (Associate — Companion Prerequisite to AZ-400)
- **Domains Covered:** Compute (`25–30%`), Storage (`15–20%`), Security (`15–20%`), Monitor/Optimize (`10–15%`), Connect & Consume Services (`20–25%`)
- **Formats Included:** Single Choice, Multiple Select, Hotspot (C# / CLI / APIM XML / Cosmos DB), Build List, Drag-and-Drop

---

### Question 1 — Single Choice (Azure Functions Hosting Plans & Timeout / Cold-Start Trap)
A C# isolated-worker **Azure Function** processes large financial PDF attachments triggered by an HTTP webhook from an enterprise partner that strictly times out if the HTTP connection exceeds **230 seconds**, while the PDF OCR processing itself takes **18 minutes** per document and requires **outbound VNet Integration** to reach a private SQL Server. Why does a single synchronous HTTP-triggered Function on the classic **Consumption Plan** fail on **three** separate counts, and what architecture resolves all three?

- A. Classic Consumption fails because (1) HTTP requests hitting Azure Load Balancer / App Service frontends enforce a hard **230-second idle TCP timeout** regardless of `functionTimeout`, (2) Classic Consumption caps total `functionTimeout` at **10 minutes** (default 5 min), and (3) Classic Consumption lacks VNet integration; use **Durable Functions (Async HTTP API pattern)** on the **Flex Consumption** or **Functions Premium (`EP1`)** plan—returning HTTP `202 Accepted` + a status polling URL in milliseconds while orchestrating the 18-minute background Activity Function over private VNet integration!
- B. Set `functionTimeout` to `"02:00:00"` in `host.json` on the Classic Consumption Plan and keep the synchronous HTTP connection open for 18 minutes.
- C. Deploy the HTTP Function inside Azure Queue Storage (`64 KB` max execution runtime).
- D. Disable `AzureWebJobsStorage` so the Function runs statelessly for 60 minutes.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic triple-layered AZ-204 trap!
  1. **230-second HTTP idle timeout:** Azure's frontend load balancer drops any silent HTTP request after **230 seconds** even on Premium/Dedicated plans! Long HTTP workflows **must** use the **Durable Functions Async HTTP (`202 Accepted` + `Location` polling)** pattern.
  2. **Plan Timeouts:** Classic Consumption = default `5 min`, max **`10 min`**; **Premium (`EP1–EP3`) / Flex Consumption / Dedicated** = default `30 min`, unbounded (`-1` / unlimited, subject to 60-min guaranteed scale-in grace).
  3. **VNet Integration:** Requires **Flex Consumption**, **Functions Premium**, or **Dedicated App Service** plan (unsupported on legacy Consumption).

</details>

---

### Question 2 — Drag-and-Drop Matching (Durable Functions Application Patterns)
Match each distributed workflow scenario to the exact **Azure Durable Functions** pattern.

| Distributed Workflow Scenario | Durable Functions Pattern |
| :--- | :--- |
| 1. Execute `ValidateOrder` → `ChargeCard` → `ReserveInventory` → `SendReceipt` strictly in sequence where each step's output feeds the next step's input. | `[ Pattern A ]` |
| 2. Dispatch 500 image-thumbnail resize tasks concurrently across scaled-out workers and wait for **all 500 tasks (`Task.WhenAll`)** to finish before writing a single summary manifest. | `[ Pattern B ]` |
| 3. Pause an expense-report workflow for up to **72 hours** waiting for an external `ManagerApproval` webhook event (`WaitForExternalEvent`), automatically escalating to the VP if a `CreateTimer` 72-hour deadline fires first (`Task.WhenAny`). | `[ Pattern C ]` |
| 4. Poll a legacy third-party mainframe SOAP job status endpoint every 5 minutes inside an eternal `ContinueAsNew` loop until the job reports `COMPLETED` without leaking orchestration history memory. | `[ Pattern D ]` |

*Choices:* `Function Chaining` | `Fan-out / Fan-in` | `Human Interaction` | `Monitor`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Function Chaining`**
  - **2 → `Fan-out / Fan-in`**
  - **3 → `Human Interaction`** *(Combines `WaitForExternalEvent` + `CreateTimer` inside `Task.WhenAny`—consuming **zero** compute charges while dehydrated in Azure Storage waiting for human approval!)*
  - **4 → `Monitor`** *(Flexible recurring polling with `CreateTimer` + `ContinueAsNew`.)*

</details>

---

### Question 3 — Single Choice (Deterministic Orchestrator Code Rules in Durable Functions)
During event-sourcing replay of an **Azure Durable Functions Orchestrator** function, which C# call inside the orchestrator method body causes a **`Non-Deterministic Workflow Error`** and must be replaced by a Durable replay-safe API or moved into an **Activity Function**?

- A. Calling `DateTime.UtcNow`, `Guid.NewGuid()`, `Thread.Sleep()`, or `HttpClient.GetAsync()` directly inside the Orchestrator function (instead of `context.CurrentUtcDateTime`, `context.NewGuid()`, `context.CreateTimer()`, and `context.CallActivityAsync()`).
- B. Calling `await context.CallActivityAsync<string>("ProcessInvoice", orderId)`.
- C. Using `Task.WhenAll` over a deterministic list of `CallActivityAsync` tasks.
- D. Reading the deserialized orchestration input via `context.GetInput<OrderDto>()`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Durable Orchestrators replay from line 1 every time an Activity completes! Any non-deterministic API (`DateTime.UtcNow`, `Guid.NewGuid()`, `Random`), blocking thread sleep (`Thread.Sleep`), or direct I/O (`HttpClient`, SQL queries, environment variables that change) produces a different value on replay and corrupts the execution history table!

</details>

---

### Question 4 — Drag-and-Drop Matching (Azure Cosmos DB Five Consistency Levels — Strongest to Weakest)
Order and match the **five Azure Cosmos DB consistency levels** from **Strongest (`1`)** to **Weakest / Lowest Read Latency & Highest Throughput (`5`)**.

| Rank & Guarantee | Cosmos DB Consistency Level |
| :--- | :--- |
| 1. Linearizability: reads are guaranteed to return the most recent committed write globally across all regions (cannot be configured on multi-region active-active write accounts; highest write latency). | `[ Level 1 ]` |
| 2. Reads may lag behind writes by at most **`K` item versions** (e.g., 100,000 updates) or **`T` time interval** (e.g., 5 minutes), maintaining total global order outside the staleness window. | `[ Level 2 ]` |
| 3. Scoped to a client session token (`x-ms-session-token`): guarantees **read-your-own-writes**, monotonic reads, and write-follows-reads for that client (**Cosmos DB's default consistency level!**). | `[ Level 3 ]` |
| 4. Guarantees that readers **never see out-of-order writes** (if writes occur `A → B → C`, a reader sees `A`, `A,B`, or `A,B,C`, never `B,A` or `A,C`), without bounding lag time. | `[ Level 4 ]` |
| 5. No ordering guarantee across replicas; replicas converge asynchronously in the absence of further writes (lowest RU cost and highest availability/throughput). | `[ Level 5 ]` |

*Choices:* `Strong` | `Bounded Staleness` | `Session` | `Consistent Prefix` | `Eventual`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers (Strongest → Weakest):**
  1. **`Strong`** *(Note: Single-region read inside a region costs `2x` RUs compared to Eventual/Session/Consistent Prefix; `Strong` + `Bounded Staleness` read quorum = 2 replicas = double RU cost of single-replica reads!)*
  2. **`Bounded Staleness`** *(Minimum `T` in multi-region accounts is **5 minutes** / `K = 100,000`; in single-region accounts `T = 5 seconds` / `K = 10`.)*
  3. **`Session`** *(Default for all new Cosmos DB for NoSQL accounts!)*
  4. **`Consistent Prefix`**
  5. **`Eventual`**

</details>

---

### Question 5 — Single Choice (Cosmos DB Partition Key Design & 20-GB Logical Partition Limit Trap)
An IoT telemetry container in **Azure Cosmos DB for NoSQL** ingests 15,000 writes/second across 2 million smart meters (`deviceId`), mostly queried by `SELECT * FROM c WHERE c.deviceId = @id AND c.date = @today`. A developer initially chose `/billingMonth` (`"2026-12"`) as the partition key. Two days into December, writes fail with **`HTTP 403 PartitionKeyReachedMaximumSize`** and **`HTTP 429 RequestRateTooLarge`** even though the container has 100,000 RU/s provisioned across 10 physical partitions! Why did both errors happen, and what fixes the schema?

- A. Every write in December hashed to a **single hot logical partition** (`"2026-12"`), which (1) received only **1/10th (`10,000 RU/s`)** of the container's 100,000 RU/s (throttling at `429` while 9 physical partitions sat idle!) AND (2) hit the hard **20-GB maximum size per logical partition** (`403`); recreate the container with a high-cardinality **Hierarchical Partition Key** (`["/tenantId", "/deviceId"]` or `/deviceId`) and migrate documents via Change Feed / Data Explorer!
- B. Update the existing container's partition key in-place via `az cosmosdb sql container update --partition-key-path /deviceId` with zero data migration.
- C. Increase provisioned throughput from 100,000 RU/s to 500,000 RU/s while keeping `/billingMonth` (raising total container RU/s bypasses the 20-GB logical partition limit and single-partition 10,000 RU/s physical ceiling).
- D. Switch consistency from `Session` to `Strong`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Triple Cosmos DB exam trap:
  1. **Logical partition hard cap = `20 GB`**; **Physical partition hard throughput cap = `10,000 RU/s`** (provisioned RU/s is divided **evenly** across all physical partitions!).
  2. **Partition key paths are immutable** after container creation (*B fails!*—changing a partition key requires creating a new container and migrating documents).
  3. **Hierarchical Partition Keys (Subpartitioning, up to 3 levels)** let you exceed 20 GB per top-level tenant while still routing point reads (`id` + full partition key) for **1 RU** per 1-KB item!

</details>

---

### Question 6 — Hotspot: Cosmos DB Change Feed Processor C# SDK Components
Complete the four required components of the **Azure Cosmos DB Change Feed Processor** library in C# so multiple App Service worker instances consume newly inserted/updated documents automatically in parallel with checkpoint persistence:

```text
1. Monitored Container: The source Cosmos container whose inserts and updates emit events (note: does basic default Change Feed capture hard `DELETE` operations without soft-delete TTL flags or All-Versions-and-Deletes mode? [ No — default Latest-Version Change Feed omits hard deletes unless soft-delete + TTL or All-Versions-and-Deletes mode is used / Yes — all hard deletes always appear forever by default ])
2. Lease Container: A second Cosmos container (typically partitioned by `/id`) that coordinates [ distributed partition ownership, load balancing across worker instances, and continuation-token checkpoints / blob binary attachments / SQL T-SQL stored procedures ]
3. Compute Host Instance Name (`WithInstanceName`): Must be [ unique per running worker host instance (e.g., Environment.MachineName / Pod Name) / identical hardcoded "worker1" across all 10 pods ]
4. Processor Name (`WithProcessorName`): Must be [ identical across cooperating instances of the SAME consumer group, and DIFFERENT for a second independent microservice consuming the same feed / random Guid per restart ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`No — default Latest-Version Change Feed omits hard deletes unless soft-delete + TTL or All-Versions-and-Deletes mode is used`** *(Classic AZ-204 pattern: set `"isDeleted": true` + `ttl: 300` so downstream Change Feed consumers see the deletion update before Cosmos purges the item!)*
  2. **`distributed partition ownership, load balancing across worker instances, and continuation-token checkpoints`**
  3. **`unique per running worker host instance`** *(If two pods share the same `InstanceName`, lease stealing breaks!)*
  4. **`identical across cooperating instances of the SAME consumer group, and DIFFERENT for a second independent microservice`** *(`ProcessorName` acts as the lease prefix / consumer group identifier!)*

</details>

---

### Question 7 — Single Choice (Azure Blob Storage SDK: Optimistic Concurrency `ETag` vs. Pessimistic `BlobLeaseClient`)
Two distributed microservices coordinate updates to a shared JSON state blob `config/routing.json`:
- **Scenario 1:** High-read, rare-write JSON updates where you want zero lock contention—allowing concurrent readers/writers to proceed, but **rejecting a `UploadAsync` write with HTTP `412 Precondition Failed`** if another process modified the blob since it was downloaded.
- **Scenario 2:** Exclusive single-writer coordination where Process A must lock `config/routing.json` exclusively for **45 seconds** so all other writers fail immediately with HTTP `412 LeaseIdMissing` until the lock expires or is released.

Which pair of HTTP/SDK primitives implements Scenario 1 and Scenario 2?

- A. **Scenario 1:** Optimistic concurrency using **`If-Match: <ETag>`** (`BlobRequestConditions { IfMatch = properties.ETag }`); **Scenario 2:** Pessimistic concurrency acquiring an exclusive write lock via **`BlobLeaseClient.AcquireAsync(TimeSpan.FromSeconds(45))`** (valid finite lease durations are **15 to 60 seconds**, or `-1` for an infinite lease!).
- B. **Scenario 1:** `If-None-Match: *` (which blocks *all* overwrites once a blob exists); **Scenario 2:** `BlobLeaseClient.AcquireAsync(TimeSpan.FromMinutes(10))` (finite blob leases support 10-minute durations).
- C. **Scenario 1:** Container Legal Hold; **Scenario 2:** Blob Soft Delete.
- D. **Scenario 1:** Stored Access Policy; **Scenario 2:** AzCopy `--cap-mbps`.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  - **Optimistic Concurrency:** Pass `If-Match = originalETag`—Azure Storage checks atomically whether the blob's current `ETag` still matches; if mutated, returns **`412 Precondition Failed`**. (`If-None-Match = "*"` only succeeds if the blob **does not yet exist**!)
  - **Pessimistic Concurrency (Blob Lease):** Valid finite lease durations are strictly **`15` to `60` seconds** (or **`-1`** infinite lease renewed/released explicitly)—so *B*'s 10-minute finite lease throws an `ArgumentOutOfRangeException` / `400 InvalidHeaderValue`!

</details>

---

### Question 8 — Drag-and-Drop Matching (4-Way Azure Messaging & Eventing Architecture Selection)
Match each decoupling scenario to the single best Azure service (**Service Bus**, **Queue Storage**, **Event Grid**, or **Event Hubs**).

| Decoupling Scenario | Azure Service |
| :--- | :--- |
| 1. Enterprise financial order commands requiring **strict FIFO ordering per `SessionId`**, duplicate message detection, atomic multi-queue transactions, **`PeekLock` at-least-once delivery**, and automatic **Dead-Letter Queue (`/$DeadLetterQueue`)** routing after `MaxDeliveryCount = 10`. | `[ Service A ]` |
| 2. Simple, ultra-low-cost buffer storing **400 GB** of asynchronous `32-KB` background thumbnail work items (beyond Service Bus's 80-GB non-partitioned queue size) accessed via REST `Get/Put/Peek` where occasional out-of-order processing is acceptable. | `[ Service B ]` |
| 3. Reactive push-based serverless event router delivering discrete *"BlobCreated"* or custom CloudEvents (`HTTP Webhook` / Function trigger) in sub-second latency with declarative subject/attribute filtering (no polling). | `[ Service C ]` |
| 4. High-throughput big-data telemetry streaming pipeline ingesting **2 million clickstream/IoT events per second** into partitioned append-only commit logs with Kafka protocol compatibility and **Capture** auto-archiving to Parquet/Avro in ADLS Gen2. | `[ Service D ]` |

*Choices:* `Azure Service Bus` | `Azure Queue Storage` | `Azure Event Grid` | `Azure Event Hubs`

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  - **1 → `Azure Service Bus`** *(Enterprise **Messages** [high-value commands/money]: Sessions = strict FIFO, `PeekLock` vs `ReceiveAndDelete`, duplicate detection, DLQ, Topics/Subscriptions; max message size `256 KB` Standard / `100 MB` Premium!)*
  - **2 → `Azure Queue Storage`** *(Simple storage-backed queue up to storage account capacity [hundreds of TiBs!], max message size **`64 KB`** raw [`48 KB` Base64], visibility timeout lease, peek up to 32 messages—featured heavily in classic Azure interviews & AZ-204!)*
  - **3 → `Azure Event Grid`** *(Discrete reactive **Events** [state change notifications] pushed via pub/sub filters.)*
  - **4 → `Azure Event Hubs`** *(Continuous **Event Streaming** [millions/sec Partitioned Consumer Pull + Event Hubs Capture to Blob/ADLS].)*

</details>

---

### Question 9 — Single Choice (Service Bus `PeekLock` vs. `ReceiveAndDelete` & Dead-Letter Queue Triggers)
A C# worker consumes payment settlement messages from an **Azure Service Bus Queue** (`LockDuration = 60s`, `MaxDeliveryCount = 5`). In production, if the worker pod crashes due to `OutOfMemoryException` halfway through processing a message, **zero messages may ever be lost**, and poison messages failing 5 times must land automatically in the **Dead-Letter Queue (`$DeadLetterQueue`)**. Which receive mode and completion lifecycle must the developer code?

- A. Configure **`ServiceBusReceiveMode.PeekLock`** (default): Service Bus hides the locked message from other receivers until the worker explicitly calls **`CompleteMessageAsync`** after database commit; if the pod crashes, the 60-second lock expires, **`DeliveryCount` increments**, the message becomes visible again, and once `DeliveryCount` exceeds `MaxDeliveryCount` (`5`), Service Bus automatically moves it to **`$DeadLetterQueue`** (or immediately on `DeadLetterMessageAsync`).
- B. Configure `ServiceBusReceiveMode.ReceiveAndDelete`, which restores crashed messages from memory automatically.
- C. Call `AbandonMessageAsync` *after* `CompleteMessageAsync` on every successful message.
- D. Set `MaxDeliveryCount = 0` so messages delete immediately on first exception.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic AZ-204 (and user's uploaded PDF Q17/Q40!) Service Bus question:
  - **`ReceiveAndDelete`** (*at-most-once*): deletes the message from the broker **the instant the broker sends it over the wire**—if the consumer crashes before finishing work, **the message is lost forever**!
  - **`PeekLock`** (*at-least-once*): two-phase receive (`Lock → Process → Complete / Abandon / Defer / DeadLetter`).
  - **Three Automatic Dead-Letter Triggers:** (1) `DeliveryCount > MaxDeliveryCount`, (2) `TimeToLive` (TTL) expires **when `DeadLetteringOnMessageExpiration = true`**, or (3) Subscription SQL rule filter evaluation exception (when enabled).

</details>

---

### Question 10 — Hotspot: Azure API Management (APIM) Policy XML Sections & Execution Order
Complete this **Azure API Management** policy XML so that incoming API calls:
1. Validate a Microsoft Entra JWT (`aud` & `iss`) **before** hitting your backend,
2. Cache `GET` responses for 60 seconds,
3. Forward the user's `sub` claim to the backend microservice, and
4. Strip internal `X-AspNet-Version` and `Server` headers from the HTTP response returned to clients:

```xml
<policies>
    <inbound>
        <!-- 1. Must placement of <base /> come FIRST to inherit Global/Product policies before API-level policies? -->
        <base />
        <[ validate-jwt / check-header / authentication-basic ] header-name="Authorization" failed-validation-httpcode="401">
            <openid-config url="https://login.microsoftonline.com/contoso.onmicrosoft.com/v2.0/.well-known/openid-configuration" />
            <audiences><audience>api://orders-api</audience></audiences>
        </[ validate-jwt ]>
        <cache-lookup vary-by-developer="false" vary-by-developer-groups="false" />
    </inbound>
    <backend>
        <base />
    </backend>
    <[ outbound / on-error / backend ]>
        <base />
        <cache-store duration="60" />
        <set-header name="X-AspNet-Version" exists-action="[ delete / skip / append ]" />
    </[ outbound ]>
    <on-error>
        <base />
    </on-error>
</policies>
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`validate-jwt`** *(Validates OAuth2/OIDC JWT signature against Entra JWKS URI, expiration, `iss`, `aud`, and required claims right at the APIM gateway in `<inbound>`!)*
  2. **`outbound`** *(Pairs `<cache-lookup>` in `<inbound>` with **`<cache-store>` in `<outbound>`**, and mutates response headers before returning to the caller.)*
  3. **`delete`** *(`exists-action="delete"` strips sensitive backend technology fingerprint headers; note omitting `<base />` inside any section **skips parent Global/Workspace/Product/API policies**—a classic AZ-204 APIM policy inheritance trap!)*

</details>

---

### Question 11 — Single Choice (Microsoft Identity Platform: OAuth 2.0 On-Behalf-Of [OBO] Flow vs. Client Credentials)
A user signs into a React SPA using **MSAL.js** (Authorization Code Flow with **PKCE**) and calls your ASP.NET Core middle-tier `Orders API` passing `Authorization: Bearer <token-A>`. Inside `Orders API`, your C# code must call **Microsoft Graph (`https://graph.microsoft.com/v1.0/me/sendMail`)** to send a confirmation email **from that specific signed-in user's mailbox** using delegated user permissions (`Mail.Send`), NOT an organization-wide daemon permission. Which OAuth 2.0 grant flow must `Orders API` execute via `Microsoft.Identity.Web` (`ITokenAcquisition`)?

- A. **OAuth 2.0 On-Behalf-Of (OBO) flow** (`urn:ietf:params:oauth:grant-type:jwt-bearer`), exchanging incoming `<token-A>` (whose `aud` is `Orders API`) at Entra's `/oauth2/v2.0/token` endpoint for a downstream `<token-B>` whose `aud` is Microsoft Graph while preserving the user's identity & Conditional Access context!
- B. OAuth 2.0 Client Credentials flow (`grant_type=client_credentials`), which runs with no user context (`Application` permission only).
- C. Implicit Grant flow (`response_type=token` in URL hash, deprecated for security).
- D. Forward `<token-A>` unmodified directly in the `Authorization` header to `graph.microsoft.com` (Graph rejects tokens whose `aud` claim targets `api://orders-api`!).

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Directly tests AZ-204's core MSAL / Entra authentication scenarios:
  - **SPA:** Authorization Code Flow + **PKCE** (replaces legacy Implicit flow).
  - **Daemon / Service-to-Service (no user):** **Client Credentials** (`/.default` scope, Application permissions).
  - **Middle-Tier API calling Downstream API as the Signed-In User:** **On-Behalf-Of (OBO) Flow** (never forward a token issued for Audience A directly to Audience B!).
  - **Headless CLI / IoT / Smart TV without browser:** **Device Code Flow**.

</details>

---

### Question 12 — Single Choice (Microsoft Graph SDK: Batching Requests, `$select` & `429 Retry-After` Throttling)
Your synchronization worker queries **Microsoft Graph** for 15 distinct user properties and calendar snippets on sign-in, and during morning 09:00 peaks occasionally receives **`HTTP 429 Too Many Requests`**. Which combination implements Microsoft Graph best practices?

- A. Combine up to **20 independent Graph REST requests** into a single **`POST https://graph.microsoft.com/v1.0/$batch`** JSON payload, project only needed fields via **`$select=id,displayName,mail`**, use **Delta Query (`/users/delta`)** to fetch only incremental changes rather than full-directory scans, and honor the **`Retry-After` HTTP response header** (handled automatically by `GraphServiceClient`'s built-in `RetryHandler`) before retrying `429`/`503` responses!
- B. Fire 500 parallel `GET /users` requests without `$select` inside a tight `while(true)` loop with 0-ms retry delay whenever `429` occurs.
- C. Scrape `portal.azure.com` HTML DOM using Selenium instead of calling Microsoft Graph.
- D. Append `?bypassThrottling=true` to every Graph URL.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Hits all four AZ-204 Microsoft Graph optimization rules:
  1. **`POST /$batch`** bundles **up to 20** heterogeneous requests into 1 HTTPS round-trip.
  2. **`$select`** trims payload bandwidth (several heavy properties are omitted by default unless listed in `$select`).
  3. **Delta Queries (`/delta`)** return `@odata.nextLink` (pagination) followed by **`@odata.deltaLink`** (state token for future incremental diffs).
  4. **`Retry-After` header** MUST always be respected on `429` throttling responses!

</details>

---

### Question 13 — Single Choice (Azure Cache for Redis: Cache-Aside Pattern, Eviction Policies & Connection Pooling)
A high-traffic `.NET` API uses **Azure Cache for Redis** (`StackExchange.Redis`). During peak load, developers instantiate `new ConnectionMultiplexer(...)` inside every HTTP controller request (`using var redis = await ConnectionMultiplexer.ConnectAsync(...)`), causing massive socket exhaustion and Redis server disconnects, AND cached session keys without an explicit `EXPIRY` eventually fill 100% of Redis memory. Which **two** engineering fixes follow official Azure Cache for Redis guidance?

- A. Register **`ConnectionMultiplexer` as a long-lived thread-safe Singleton** (or small pooled instance set for extreme throughput) reused across the entire application lifetime with resilient reconnect timeouts—NEVER created/disposed per HTTP request!—AND always set explicit **TTL expirations** on cached keys paired with an appropriate **`maxmemory-policy`** (such as **`volatile-lru`** to evict only keys with an expiry set, or **`allkeys-lru`** for pure caches).
- B. Create and dispose a brand-new TCP/TLS `ConnectionMultiplexer` on every single `StringGetAsync` call and set `maxmemory-policy` to `noeviction` with zero TTLs (so all writes fail with `OOM command not allowed` once memory fills!).
- C. Store 500-MB video blobs as single Redis String values on a `Basic C0` (250 MB, no SLA) cache in production.
- D. Split 10 logical Redis databases (`db0..db9`) expecting each logical database to get its own isolated 53-GB physical RAM chip on a single `C6` instance.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:**
  1. `StackExchange.Redis`'s **`ConnectionMultiplexer`** is engineered explicitly to multiplex concurrent async operations over a **shared Singleton connection**—instantiating it per request causes catastrophic SNAT/socket exhaustion and TLS handshake storms!
  2. Look at *D* (also from your uploaded interview PDF Q30!): Logical Redis databases (`SELECT 0..15`) **share the same single instance memory pool**—they do not add memory or isolate CPU!

</details>

---

### Question 14 — Multiple Select (App Service Authentication ["Easy Auth"] Architecture & Headers)
You enable built-in **App Service Authentication / Authorization ("Easy Auth")** configured with Microsoft Entra ID on a Linux containerized Python web app (`Unauthenticated requests = HTTP 401 Unauthorized` for API clients). Your Python code does **not** import MSAL, yet needs to read the caller's verified identity claims. Which **two** statements accurately describe how App Service Easy Auth works on Linux containers? (Choose two.)

- A. Easy Auth runs as a platform **ambassador/middleware sidecar container** in front of your app container, validating incoming bearer tokens / OAuth cookies **before** traffic reaches your Python process.
- B. Easy Auth injects verified identity headers into every proxied request—specifically **`X-MS-CLIENT-PRINCIPAL-ID`**, **`X-MS-CLIENT-PRINCIPAL-NAME`**, and Base64-encoded JSON claims in **`X-MS-CLIENT-PRINCIPAL`** (plus `X-MS-TOKEN-AAD-ID-TOKEN` / `ACCESS-TOKEN` when token store is enabled)—while stripping any spoofed incoming `X-MS-CLIENT-PRINCIPAL*` headers sent directly by external clients!
- C. Easy Auth modifies your Python `Dockerfile` source code and recompiles Python into C#.
- D. External attackers can spoof `X-MS-CLIENT-PRINCIPAL-NAME: admin@contoso.com` on unauthenticated requests and Easy Auth passes the spoofed header untouched to your app.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** On Linux App Service / Containers, Easy Auth runs in a sidecar proxy container (**A**), sanitizes external `X-MS-*` headers to prevent spoofing, and injects **`X-MS-CLIENT-PRINCIPAL`** Base64 JSON claims (**B**). (And for browser apps vs. REST APIs: browser apps configure `HTTP 302 Found redirect to login`, whereas REST APIs configure **`HTTP 401 Unauthorized`**!)

</details>

---

### Question 15 — Single Choice (`DefaultAzureCredential` Authentication Chain Order for Local Dev vs. Deployed Azure)
A developer uses `new SecretClient(vaultUri, new DefaultAzureCredential())` from **`Azure.Identity`** so the exact same compiled C# code authenticates seamlessly on a developer's local workstation AND inside a production **Azure App Service with a User-Assigned Managed Identity (`clientId: 1111-2222...`)** without any `if (isLocal)` branches or secrets in `appsettings.json`. What configuration detail is **mandatory** in production when using a **User-Assigned** (rather than System-Assigned) Managed Identity with parameterless `new DefaultAzureCredential()`?

- A. Set the **`AZURE_CLIENT_ID`** environment variable (App Setting) on the App Service to `1111-2222...` (or pass `ManagedIdentityClientId` in `DefaultAzureCredentialOptions`), because a resource can have **multiple** User-Assigned Managed Identities and IMDS must be told which `client_id` to request!
- B. Set `AZURE_CLIENT_SECRET` to the Managed Identity's plaintext password (Managed Identities have rotating plaintext client secrets).
- C. Install Azure CLI inside the production container and run `az login --use-device-code` interactively on every container boot.
- D. `DefaultAzureCredential` works only locally and throws `NotSupportedException` inside Azure App Service.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Classic real-world & AZ-204 `DefaultAzureCredential` trap!
  - Evaluation chain order: **`EnvironmentCredential` → `WorkloadIdentityCredential` → `ManagedIdentityCredential` → IDE/CLI developer credentials (`VisualStudio`, `AzureCli`, `AzurePowerShell`, `AzureDeveloperCli`)**.
  - **System-Assigned Managed Identity** works out-of-the-box with zero config, **but User-Assigned Managed Identity REQUIRES specifying `AZURE_CLIENT_ID`** (via env var or `DefaultAzureCredentialOptions.ManagedIdentityClientId`) so `ManagedIdentityCredential` tells the IMDS endpoint which identity to acquire a token for!

</details>

---

### Question 16 — Hotspot: Azure Event Grid Webhook Subscription Validation Handshake
When you register a custom HTTPS endpoint (`https://hooks.contoso.com/events`) as an **Azure Event Grid** webhook destination, Event Grid refuses to deliver production events until **endpoint ownership validation** succeeds. Complete the two supported validation mechanisms:

```text
1. Synchronous Handshake (Event Type `Microsoft.EventGrid.SubscriptionValidationEvent`): Your webhook inspects `data.validationCode` in the POST JSON array and immediately returns HTTP 200 OK with JSON body: [ { "validationResponse": "<validationCode>" } / { "status": "ok" } / Plaintext "CONFIRMED" ]
2. Asynchronous Handshake (When You Cannot Modify Third-Party Webhook Code): Event Grid includes a `data.validationUrl` property (valid for 5–10 minutes); an operator completes validation by making an [ HTTP GET request to `validationUrl` / FTP upload to Event Grid / DNS TXT record ]
3. Delivery Retry Behavior When Your Webhook Returns HTTP `500` or `503`: Event Grid retries with [ exponential backoff up to 24 hours (30 attempts max by default) before dropping or dead-lettering to a configured Blob Storage container / zero retries, deleting immediately on first 500 ]
```

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Answers:**
  1. **`{ "validationResponse": "<validationCode>" }`** *(Or for CloudEvents v1.0 schema, responding to the HTTP **`OPTIONS`** preflight request echoing `WebHook-Allowed-Origin`!)*
  2. **`HTTP GET request to validationUrl`**
  3. **`exponential backoff up to 24 hours (30 attempts max by default) before dropping or dead-lettering to a configured Blob Storage container`** *(Note: `400 Bad Request` and `413` are treated as permanent failures and dead-lettered immediately without 24-hour retries, whereas `429`, `500`, `502`, `503`, `504` trigger exponential backoff!)*

</details>

---

### Question 17 — Single Choice (Azure Container Apps Dapr Building Blocks Integration)
Two polyglot microservices deployed inside the same **Azure Container Apps Environment** (`order-service` in Go and `inventory-service` in Python) want mTLS-encrypted service-to-service invocation with automatic retries, pub/sub messaging over Service Bus, and state persistence in Cosmos DB—**without** importing Azure Service Bus or Cosmos DB vendor SDKs into their Go or Python code. Which built-in Azure Container Apps integration provides a `localhost:3500` HTTP/gRPC sidecar API for these building blocks?

- A. **Dapr (Distributed Application Runtime)** enabled on the Container Apps + Dapr Components (`state.azure.cosmosdb`, `pubsub.azure.servicebus`) scoped to the Container Apps Environment.
- B. Azure File Sync agent sidecar.
- C. Classic Cloud Services `csrun.exe` emulator.
- D. Azure Traffic Manager DNS sidecar.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** **Dapr** injects a lightweight sidecar alongside each Container App replica exposing portable `http://localhost:3500/v1.0/invoke/...`, `/state/...`, `/publish/...`, and `/secrets/...` APIs backed declaratively by Azure components via Managed Identity!

</details>

---

### Question 18 — Single Choice (Azure CDN / Front Door Caching: Cache-Control, Purge vs. Load & Query String Behavior)
An e-commerce company fronts its static product catalog API behind **Azure Front Door Standard/Premium** caching. Marketing appends unique tracking parameters (`?utm_source=email&fbclid=99812`) to every product URL (`https://shop.contoso.com/products/shoe-42?utm_source=...`), causing cache-hit ratios to collapse from **96% down to 4%** and overwhelming the origin App Service! Which caching configuration restores the **96% cache-hit ratio** immediately without changing marketing links?

- A. Configure the Front Door route's **Query string caching behavior** to **`IgnoreQueryString`** (or **`IgnoreSpecifiedQueryStrings`** listing `utm_source,utm_medium,fbclid` so functional query parameters like `?currency=EUR` still vary the cache while marketing tracking tags share one cached entry!).
- B. Set `Query string caching behavior` to `UseQueryString` (which caches every unique `fbclid` value as a separate cache miss!).
- C. Schedule an `az afd endpoint purge --content-paths "/*"` every 60 seconds.
- D. Return `Cache-Control: no-store, private` from the origin App Service.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Unique per-click marketing query parameters (`fbclid`, `gclid`, `utm_*`) bust edge caches when `UseQueryString` is active. **`IgnoreQueryString`** (when the route doesn't vary by query params) or **`IgnoreSpecifiedQueryStrings`** (in Front Door Rules Engine) collapses all tracking URLs onto a single warm cached asset!

</details>

---

### Question 19 — Multiple Select (Application Insights SDK Custom Telemetry & Telemetry Processors / Initializers)
In an ASP.NET Core microservice instrumented with **Application Insights / OpenTelemetry**, you must:
1. Stamp every emitted `request`, `dependency`, and `exception` record with a custom `TenantTier` dimension (`"Enterprise"` / `"Free"`), AND
2. Completely filter out noisy HTTP `200 OK` `/healthz` Kubernetes readiness probes **on the client before network transmission** so they consume **$0.00 in Log Analytics ingestion billing**.

Which **two** extensibility mechanisms accomplish 1 and 2? (Choose two.)

- A. Implement a custom **`ITelemetryInitializer`** (or OpenTelemetry `BaseProcessor<Activity>` enriching tags) to attach the `TenantTier` custom property across all telemetry items.
- B. Implement a custom **`ITelemetryProcessor`** (or OpenTelemetry `Sampler` / Filtering Processor) that drops `/healthz` items with `ResponseCode == "200"` **in-process before transmission** to the ingestion endpoint!
- C. Rely on **Ingestion Sampling** inside the Azure Portal workspace settings to prevent `/healthz` HTTP traffic from leaving the AKS pod's NIC.
- D. Use `TelemetryClient.Flush()` to delete data already committed inside Log Analytics tables.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answers:** **A, B**
- **Why Correct:** Classic AZ-204 & AZ-400 SDK distinction:
  - **`ITelemetryInitializer` / Enriching Processor** (**A**): **adds or modifies properties** (`cloud_RoleName`, `TenantTier`) on telemetry items; cannot drop items.
  - **`ITelemetryProcessor` / Filtering Sampler** (**B**): **filters/drops** whole telemetry items client-side before serialization, saving both egress bandwidth and ingestion quota! (*C* runs server-side *after* network transmission and applies uniform random percentage sampling rather than surgical `/healthz` exclusion.)

</details>

---

### Question 20 — Single Choice (Azure Event Hubs Checkpointing, Partitions & `EventProcessorClient`)
An **Azure Event Hub** configured with **16 partitions** ingests live vehicle GPS telemetry. You deploy a Consumer Group `"fraud-engine"` running the .NET **`EventProcessorClient`** backed by an Azure Blob Storage checkpoint store across **24 Kubernetes pods**. How many pods actively receive events simultaneously, and why is **Blob Checkpointing** critical?

- A. At most **16 pods** actively process events (1 pod owns 1 partition within a single Consumer Group, leaving **8 pods idle** as hot standbys!), and calling **`UpdateCheckpointAsync`** writes the processed sequence/offset per partition to Blob Storage so that on pod scale-in or crash, the new partition owner resumes right after the last checkpoint instead of replaying from the start of the retention window!
- B. All 24 pods share all 16 partitions round-robin simultaneously within the same Consumer Group without ordering.
- C. Checkpointing deletes the event immediately from Event Hubs so other Consumer Groups (`"archival"`, `"ml-scoring"`) can no longer read it.
- D. You can dynamically reduce the Event Hub's partition count from 16 down to 4 in-place via `az eventhubs eventhub update` on a Standard namespace.

<details>
<summary><strong>Answer & Deep Technical Rationale</strong></summary>

- **Correct Answer:** **A**
- **Why Correct:** Three foundational Event Hubs rules:
  1. Within a single **Consumer Group**, **at most ONE active receiver reads a given partition at a time** (preserving strict per-partition ordering)—so `16 partitions` caps active consumer parallelism per Consumer Group at **`16` instances**!
  2. Unlike queues, Event Hubs is a **non-destructive append-only log**: checkpointing (`UpdateCheckpointAsync` in Blob Storage) moves *that Consumer Group's* offset cursor without deleting events from other Consumer Groups (*C is false*)!
  3. On Standard tier, partition count cannot be decreased (nor changed at all after creation on Standard; Dedicated/Premium only allow *increasing* partitions, never decreasing!).

</details>

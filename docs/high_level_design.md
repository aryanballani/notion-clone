# 🚀 Design Document: Resolution (Distributed Collaborative Editor)

**Status:** Phase 1 – Walking Skeleton  

## 1. System Overview
**Resolution** is a high-availability, distributed collaborative workspace (Notion clone) designed to support **5,000+ concurrent users** with a target **end-to-end latency of 50ms**. The system prioritizes eventual consistency and conflict resolution through a decentralized clocking mechanism and mathematical CRDT properties.

---

## 2. Distributed System Model
### 2.1 Conflict Resolution (LWW-Map CRDT)
The system treats a workspace as a **LWW-Map (Last-Write-Wins Map)**.
* **Structure:** Each `block_id` (key) maps to an **LWW-Register** containing the block's content.
* **Commutativity:** Operations are independent at the block level, ensuring that edits to different blocks never conflict.
* **Deletions:** Handled via **Tombstones** (`is_deleted` flags paired with HLCs) to prevent the "Resurrection Bug" where a lagging update brings back a deleted block.

### 2.2 Ordering & Causality (Hybrid Logical Clocks)
Resolution utilizes **Hybrid Logical Clocks (HLC)** to provide a total order of events.
* **Why HLC:** Unlike physical clocks, HLCs are resilient to clock skew and drift. Unlike pure Lamport clocks, they maintain a "close enough" relationship to real-world physical time, preventing UX bugs where old edits appear newer simply due to high logical counters.
* **Implementation:** Clocks are implemented in both the **Next.js client** and **Go backend**.

---

## 3. Tech Stack & Infrastructure (AWS)


### 3.1 Web & Real-time Tier
* **Compute:** Go (Gin) REST API and WebSockets running on **AWS EC2**, distributed via an **Application Load Balancer (ALB)**.
* **Pub/Sub:** **Redis (ElastiCache)** facilitates cross-server message fan-out. When a server persists a change, it `PUBLISH`es to Redis; all other subbed servers then push the update to their connected clients via WebSockets.
* **Concurrency:** **Lua scripts** in Redis perform atomic "Compare-and-Swap" (CAS) operations to ensure HLC-based updates are consistent before hitting the DB.

### 3.2 Persistence & Storage Tier
* **Database:** **PostgreSQL on EC2**, sharded by `workspace_id`.
* **Fencing Tokens:** SQL queries use HLC timestamps in `WHERE` clauses (e.g., `WHERE hlc_token < incoming_hlc`) to reject "zombie" writes from lagging or partitioned servers.
* **Binary Storage:** **S3** for images, with **SQS and Lambda** for asynchronous processing and deletion tasks.

---

## 4. Data Model & Sharding
### 4.1 Sharding Logic
Data is partitioned using **Workspace-Based Sharding**.
* **Shard Key:** `workspace_id`.
* **Routing:** `shard_id = hash(workspace_id) % num_shards`.
* **Benefit:** All blocks within a single workspace live on the same physical shard, eliminating the need for expensive cross-shard joins.

### 4.2 Core Schema Summary
| Table | Description |
| :--- | :--- |
| **User** | Global table (replicated or central) containing `user_id`, `email`, and `name`. |
| **Workspace** | Defines the boundary; contains `workspace_id` and metadata. |
| **Workspace_Member** | Manages RBAC permissions (Admin, Editor, Viewer) at the workspace level. |
| **Block** | The atomic unit. Contains `block_id`, `parent_id` (for recursion), `content`, `position` (fractional indexing), and `hlc_token`. |

---

## 5. Failure Model & Quality Assurance
### 5.1 Resilience Strategies
* **Availability:** Multi-AZ replication is enabled for Redis via ElastiCache.
* **Network Partitions:** An "Airplane Mode" toggle in the web app allows for local optimistic updates that sync via HLC-merge once reconnected.
* **Optimistic UI:** Clients update the UI instantly and only "snap back" if the server explicitly rejects an update via fencing logic.

### 5.2 Load & Stress Testing (k6)
| Test Type | Objective |
| :--- | :--- |
| **Happy Path** | 5,000 VUs typing every 2s to check ALB and EC2 CPU limits. |
| **Race Condition** | 100 VUs updating the *same block* simultaneously to verify HLC LWW logic in Postgres logs. |
| **Chaos Test** | Triggering Redis failover to ensure Go servers recover and clients re-sync from Postgres. |
| **Zombie Process** | Pausing a Go server (SIGSTOP) to ensure "late" writes are rejected by DB fencing tokens. |

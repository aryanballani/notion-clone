# Architecture

## System Model

Client-Server architecture designed for high availability and 50ms end-to-end latency, supporting 5,000+ concurrent users.

## Conflict Resolution

**LWW-Map CRDT** (Last-Write-Wins Map). The workspace is a Map where each key (`block_id`) points to an **LWW-Register** (the block content).

## Ordering and Causality

**Hybrid Logical Clocks (HLC)** implemented in both the Next.js client and the Go backend. Provides a total order of events and captures causality without a central master clock.

## Tech Stack (AWS Infrastructure)

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Web Tier** | Go (Gin) on AWS EC2 | REST API + WebSocket endpoints |
| **Load Balancer** | AWS ALB | Round-robin across EC2 instances |
| **Real-time** | Redis (ElastiCache) | Pub/Sub for cross-server fan-out |
| **Concurrency** | Redis Lua scripts | Atomic Compare-and-Swap (CAS) with HLC |
| **Persistence** | PostgreSQL on EC2 | Sharded by `workspace_id` |
| **Binary Storage** | AWS S3 | Image uploads |
| **Async Processing** | SQS + Lambda | Image deletion, upload-complete events |
| **Frontend** | React (Vite) | Block editor UI |

## Key Distributed System Properties

### Convergence
Guaranteed via CRDT mathematical properties: **Commutativity, Associativity, Idempotency**.

### Deletion Logic
**Tombstones** (`is_deleted` flags with HLCs) prevent the "Resurrection Bug" in a distributed environment.

### Optimistic UI
Clients "tick" their local HLC and update the UI instantly. Incoming WebSocket state is merged only if the incoming HLC is greater than the local state.

### Fencing Tokens
HLC timestamps in PostgreSQL `WHERE` clauses ensure "zombie" writes from lagging servers are rejected.

## Topology

- Stateless Go/Gin servers on EC2 behind an AWS ALB
- Redis Pub/Sub used for cross-server fan-out and Lua-based CAS checks
- PostgreSQL sharded by `workspace_id` using `hash(workspace_id) % num_shards`
- Each WebSocket connection scoped to a single `workspace_id`

## Diagram

![Architecture v2](architecture-v2.png)

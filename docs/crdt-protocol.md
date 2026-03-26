# Block-Based CRDT Design
This document outlines the Conflict-free Replicated Data Type (CRDT) strategy for a distributed, real-time collaborative workspace. Our architecture treats each Notion-style "block" as an independent CRDT entity to minimize conflict surface area and maximize performance.

## Failure Model and Assumptions

### Failures in Scope
The system is designed to gracefully handle the following "standard" distributed failures:

- **Packet Loss and Reordering:** The network is assumed to be asynchronous; messages may arrive out of sequence or not at all.
- **Transient Network Partitioning:** Clients may lose internet connection for seconds or minutes (e.g., traveling through a tunnel) and must resync upon reconnection.
- **Process Crashes:** If a client browser tab closes or a backend server restarts, the system must recover state from the last persisted block version.
- **Concurrent Updates:** Multiple users may update the same block or block attribute simultaneously.

### Failures Not in Scope
This is subject to change. As of right now, this is planned to be out of scope:
- **Byzantine Faults:** We do not protect against malicious nodes sending corrupted data or spoofed identities.
- **Total Database Corruption:** We assume the PostgreSQL storage layer maintains its own internal ACID integrity.
- **Infinite Partitions:** We do not support "Permanent Offline" mode where clients diverge for weeks and expect a clean merge.
- **Region-Scale Failure:** We assume the AWS region stays available; this design does not include cross-region failover.

### Assumptions
- **Read-Your-Writes UX:** Users expect to see their own edits immediately through optimistic local application.
- **Unique Identity:** Every client and every block has a universally unique identifier (UUID).
- **Workspace Affinity:** All blocks within a workspace are routed to the same PostgreSQL shard using `hash(workspace_id) % num_shards`.
- **Monotonic HLCs:** Both the client and backend maintain Hybrid Logical Clocks that never move backward for accepted events.


## Protocol Sketch
### Roles
- **Client (Replica):** Maintains a local block map, generates HLC timestamps, applies optimistic updates, and merges remote state using LWW rules.
- **Go Server:** Validates workspace-scoped operations, persists accepted updates to PostgreSQL, and publishes them to Redis for cross-server fan-out.
- **Redis (Pub/Sub + Lua CAS):** Provides atomic compare-and-swap checks for HLC-gated acceptance and distributes accepted updates to other servers.
- **PostgreSQL (Persistent Store):** Stores the latest accepted state for each block, including tombstones and HLC fencing tokens.

### Message Types
- `BLOCK_OP`: A client-to-server mutation against a block or page title. Includes `block_id` or equivalent target fields, the payload, and the client's HLC.
- `BLOCK_BROADCAST`: A server-to-client broadcast of an accepted mutation, including the winning HLC and sender identity.
- `INIT_STATE`: Sent on connect or reconnect; contains the current page tree plus active users.
- `REJECT`: Optional server response when a write loses the HLC fencing check and the optimistic client state must snap back.

### Normal Operation
1. **Generation:** A user edits a block. The client ticks its local HLC, applies the change optimistically, and sends the mutation over WebSocket.
2. **Admission Check:** The receiving Go server validates workspace membership and performs an HLC compare-and-swap check, using Redis Lua for atomicity before persistence.
3. **Persistence:** If the incoming HLC wins, PostgreSQL updates the block row with `WHERE hlc_token < incoming_hlc`.
4. **Fan-Out:** The server publishes the accepted mutation to Redis. All subscribed servers broadcast it to their connected clients in that workspace.
5. **Merge:** Clients merge the incoming state by treating the workspace as an LWW-Map keyed by `block_id`. The higher HLC wins; deletes remain sticky through tombstones.

### Recovery
Recovery is the process of resolving the "knowledge gap" between a disconnected client and the server when a WebSocket connection is re-established.

1. **Reconnect:** The client reconnects to the workspace WebSocket and requests current state.
2. **Snapshot Reload:** The server responds with `INIT_STATE` built from PostgreSQL for the relevant page/workspace scope.
3. **Client Merge:** The client reconciles its optimistic local state with the server snapshot using HLC comparison per block.
4. **Late Write Protection:** Any stale local mutation that loses against a persisted `hlc_token` is discarded; tombstoned blocks stay deleted.


## Invariants/Safety Claims and Liveness Assumptions
- Strong Eventual Consistency (SEC): Nodes receiving the same updates reach the same state without manual resolution.
- Delete-Wins Against Stale Updates: Tombstones paired with HLCs prevent deleted blocks from reappearing due to lagging writes.
- Safety (Fencing): A server cannot overwrite a newer value with an older HLC because both Redis CAS and PostgreSQL `WHERE hlc_token < incoming_hlc` reject stale writes.
- Liveness: Every local edit eventually propagates to all participants.


## Observability Plan
### Key Metrics
- **Convergence Latency:** Time delta between Client A's edit and Client B's update.
- **Conflict Rate:** Frequency of competing writes to the same `block_id`.
- **Recovery Duration:** Time taken to rebuild a client from PostgreSQL after reconnection.

### Logging & Debugging
- **Operation Trace:** Log accepted and rejected mutations with `workspace_id`, `block_id`, incoming HLC, stored HLC, and decision.
- **Visualizing Fractional Indices:** A debug overlay showing block `position` values for reorder operations.
- **State Checksums:** Periodic Hashes of block content. If Client and Server hashes differ, a "State Divergence" alert is triggered.

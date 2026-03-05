# Block-Based CRDT Design
This document outlines the Conflict-free Replicated Data Type (CRDT) strategy for a distributed, real-time collaborative workspace. Our architecture treats each Notion-style "block" as an independent CRDT entity to minimize conflict surface area and maximize performance.

## Failure Model and Assumptions

### Failures in Scope
The system is designed to gracefully handle the following "standard" distributed failures:

- **Packet Loss and Reordering:** The network is assumed to be asynchronous; messages may arrive out of sequence or not at all.
- **Transient Network Partitioning:** Clients may lose internet connection for seconds or minutes (e.g., traveling through a tunnel) and must resync upon reconnection.
- **Process Crashes:** If a client browser tab closes or a backend Manager node restarts, the system must recover state from the last persisted block version.
- **Concurrent Updates:** Multiple users editing the exact same character position or block attribute simultaneously.

### Failures Not in Scope
This is subject to change. As of right now, this is planned to be out of scope:
- **Byzantine Faults:** We do not protect against malicious nodes sending corrupted data or spoofed identities.
- **Total Database Corruption:** We assume the PostgreSQL storage layer maintains its own internal ACID integrity.
- **Infinite Partitions:** We do not support "Permanent Offline" mode where clients diverge for weeks and expect a clean merge.
- **Simultaneous Manager Node Failure:** We assume at least one Manager/Load Balancer remains healthy to coordinate the ~4 DB shards.

### Assumptions
- **Causal Consistency:** Users expect to see their own edits in the order they made them (Read-Your-Writes).
- **Unique Identity:** Every client and every block has a universally unique identifier (UUID).
- **Eventually Consistent Storage:** While the DB is sharded, we assume the Manager node can eventually route the "winning" state to the correct shard.
- **Monotonic Clocks:** While physical clocks drift, we assume our Logical Clocks (Lamport Clocks) will strictly increase per operation.


## Protocol Sketch
### Roles
- **Client (Replica):** Maintains a local CRDT state, performs optimistic updates, and tracks a local VectorClock. It is responsible for bufferring unacknowledged operations.
- **Manager Node (Sequencer/Router):** Acts as the "Source of Truth" for ordering. It receives operations, assigns a global sequence number, persists them to the correct PostgreSQL shard, and broadcasts to other clients.
- **Database (Persistent Store):** Stores the current snapshot of blocks and an operation log for high-fidelity recovery.

### Message Types
- `OP_MSG`: Sent by Client to Manager. Contains the mutation (insert/delete), the target `block_id`, and the current `VectorClock`.
- `OP_ACK`: Sent by Manager to Client. Confirms the operation is persisted and provides the official `Server_Sequence_ID`.
- `OP_BROADCAST`: Sent by Manager to all active clients in a workspace. Contains the mutation to be applied to remote states.
- `SYNC_REQUEST`: Sent by a reconnecting Client. Contains the last known `Server_Sequence_ID` or a `StateVector`.
- `CATCH_UP_MSG`: An envelope containing an ordered array of missed operations and the current server-side authoritative state vector to bring the client to the present.

### Normal Operation
1. **Generation:** A user types. The Client generates an `OP_MSG`, applies it to the local CRDT, and updates the UI instantly.
2. **Transmission:** The `OP_MSG` is placed in an outbound buffer and sent via WebSocket.
3. **Ordering:** The Manager receives the `OP_MSG`. If the `vector_clock` indicates no missing causal dependencies, it assigns a global version number.
4. **Persistence & Broadcast:** The Manager writes to PostgreSQL and broadcasts the `OP_MSG` to all other clients connected to that `workspace_id`.
5. **Finalization:** The originating Client receives an `OP_ACK` and clears that operation from its outbound buffer.

### Recovery
Recovery is the process of resolving the "knowledge gap" between a disconnected client and the server (whenever a WebSocket connection is re-established after a drop). We use a Delta-based Recovery mechanism:

1. **State Handshake:** The Client sends a `SYNC_REQUEST` containing its current **State Vector** (a map of the last observed sequence number for every other active writer).
2. **Delta Calculation:** The Manager compares the Client’s State Vector against the actual state in the Sharded DB.
3. **Log Replay:** The Manager fetches all operations from the `op_log` table that have occurred since the Client's last known version.
4. **Conflict Resolution:** The Client receives the `CATCH_UP_MSG`. It must replay these missed operations through its local CRDT engine. Because the CRDT is commutative and associative, these missed "remote" operations will merge correctly with any "local" operations the user performed while offline.
5. **Buffer Purge:** Any local operations that were pending but now exist in the `CATCH_UP_MSG` (meaning they hit the server but the ACK was lost) are discarded to prevent duplication.


## Invariants/Safety Claims and Liveness Assumptions
- Strong Eventual Consistency (SEC): Nodes receiving the same updates reach the same state without manual resolution.
- Intention Preservation: Operations like "Bold" remain valid even if the text block is moved.
- Safety (Causality): Operations are buffered until their predecessors arrive.
- Liveness: Every local edit eventually propagates to all participants.


## Observability Plan
### Key Metrics
- **Convergence Latency:** Time delta between Client A's edit and Client B's update.
- **Conflict Rate:** Frequency of operations targeting the same logical clock index.
- **Recovery Duration:** Time taken to process a `CATCH_UP_MSG` after reconnection.

### Logging & Debugging
- **Operation Trace:** Each block maintains a `history_log` for the last 50 operations.
- **Visualizing Fractional Indices:** A debug overlay showing the CRDT "position" of characters (e.g., `pos: [0.5, 0.25]`).
- **State Checksums:** Periodic Hashes of block content. If Client and Server hashes differ, a "State Divergence" alert is triggered.

# Known Failures and Open Questions

## Documented Failure Scenarios

### Concurrent Deletion and Modification

When one client deletes a block while another simultaneously modifies it, the system must decide which operation wins. This is a core challenge for the CRDT layer.

**Current approach:** Tombstone-based deletion with HLC ordering. A deleted block is marked `is_deleted` rather than physically removed, preventing the "Resurrection Bug" where a late-arriving update re-creates a block that was already deleted.

**Open question:** What happens to child blocks when a parent is tombstoned? Cascade delete or orphan?

## Failures in Scope (from CRDT design)

- Packet loss and reordering
- Transient network partitioning (seconds to minutes)
- Process crashes (browser tab close, server restart)
- Concurrent updates to same block/position

## Failures Not in Scope

- Byzantine faults (malicious nodes)
- Total database corruption (trust PostgreSQL ACID)
- Infinite partitions (weeks-long offline divergence)
- Simultaneous manager node failure (assume at least one healthy)

# Phase 1 Backend Workstream

## Goal

Align the Go backend with the distributed Phase 1 contract: remote PostgreSQL connection, explicit `workspace_id` flow, HLC fencing, stale-write rejection, and tombstone-safe persistence.

## Tasks

### Connection and Routing

- [ ] Keep `DATABASE_URL` as the DB connection source
- [ ] Connect from the app server to `3.134.83.13:5432`
- [ ] Keep `workspaceID` explicit in REST and WebSocket handlers
- [ ] Keep store calls keyed by `workspaceID`

### Protocol

- [ ] Add `hlc` fields to all mutating backend message structs
- [ ] Add `reject { reason, page }` response type
- [ ] Broadcast accepted mutations with `userId` and `hlc`

### Error Semantics

- [ ] Add `ErrStaleWrite`
- [ ] Keep `ErrNotFound` for missing scope only
- [ ] Convert `RowsAffected() == 0` on HLC-gated writes into `ErrStaleWrite`
- [ ] Return `reject` to sender on stale writes

### Persistence

- [ ] Add live DB migration:
  - `is_deleted`
  - `hlc_node`
- [ ] Parse wire HLC and persist:
  - `hlc_token`
  - `hlc_node`
- [ ] Remove server-generated write HLC usage from accepted write paths
- [ ] Fence all writes using incoming HLC
- [ ] Exclude tombstoned blocks from snapshots
- [ ] Replace physical deletes with tombstones
- [ ] Tombstone descendants in the same transaction
- [ ] Keep page root block as canonical page title

## Done When

- [ ] App server can read/write the remote PostgreSQL shard
- [ ] All mutating messages are HLC-gated
- [ ] Stale writes return `reject`
- [ ] Tombstoned blocks never reappear in snapshots
- [ ] Two clients converge after concurrent edits and reconnects

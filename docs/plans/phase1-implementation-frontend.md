# Phase 1 Frontend Workstream

## Goal

Make the frontend boot from live backend data, speak the Phase 1 HLC protocol, and stay within the read-only workspace/page-management scope.

## Tasks

- [ ] Keep the current backend-backed boot flow in `App.tsx`
- [ ] Keep read-only scope for unsupported CRUD in sidebar/workspace/member UI
- [ ] Keep and use `frontend/src/services/api.ts` for page bootstrap
- [ ] Add `VITE_WORKSPACE_ID` and use seeded workspace ID
- [ ] Ensure `VITE_API_URL` and `VITE_WS_URL` point to the app server
- [ ] Add `hlc` to all mutating outbound message types
- [ ] Add `hlc` to inbound accepted mutation messages
- [ ] Add `reject` message type
- [ ] Implement HLC generator using `<physical_ms>:<logical_counter>:<node_id>`
- [ ] Use `userId` as default `node_id`
- [ ] Track last accepted HLC per block and page title
- [ ] Ignore stale inbound mutations
- [ ] Reset local merge state on `init`
- [ ] Apply `reject` by replacing the current page with the authoritative page snapshot

## Done When

- [ ] Initial page load comes entirely from REST + WS, not local mock state
- [ ] All editor mutations carry `hlc`
- [ ] Reconnect restores the latest server state
- [ ] Stale remote messages do not overwrite newer local state
- [ ] Unsupported workspace/page/member CRUD remains hidden or inert

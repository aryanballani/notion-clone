# Phase 1 Implementation Checklist

This checklist breaks Phase 1 into executable workstreams. Complete them in order unless a dependency explicitly says otherwise.

## 1. Frontend

### Bootstrap and Read-Only Scope

- [ ] Keep backend-backed initialization in `frontend/src/App.tsx`
  - Done when the app no longer creates random local workspaces/pages on boot.
- [ ] Keep `Sidebar`, `WorkspaceSwitcher`, and `MemberList` read-only
  - Done when UI no longer offers unsupported workspace/page/member CRUD actions.
- [ ] Keep `frontend/src/services/api.ts` as the page bootstrap path
  - Done when page list + page content are loaded from REST before WebSocket connect.
- [ ] Add `VITE_WORKSPACE_ID`
  - Default: `11111111-1111-1111-1111-111111111111`
  - Done when frontend boot is deterministic against seeded DB data.

### Protocol Alignment

- [ ] Add `hlc` to all mutating outbound message types
  - `block:insert`, `block:update`, `block:delete`, `block:transform`, `block:move`, `block:indent`, `block:outdent`, `block:merge`, `page:title`
- [ ] Extend inbound accepted mutation message types to include `hlc`
- [ ] Add `reject` message type
  - Shape: `reject { reason, page }`
- [ ] Add client-side HLC generator
  - Wire format: `<physical_ms>:<logical_counter>:<node_id>`
  - `node_id` default: `userId`
- [ ] Add local HLC merge tracking
  - per block
  - page title
- [ ] Reset local merge state on `init`
- [ ] Apply `reject` by replacing local page state with the server snapshot

### Frontend Verification

- [ ] Boot with seeded workspace/page only
- [ ] Load page list before WebSocket connect
- [ ] Send `hlc` on every mutation
- [ ] Ignore stale remote mutations
- [ ] Recover cleanly from reconnect with `init`

## 2. Backend

### Database Connection and Routing Readiness

- [ ] Keep `DATABASE_URL` as the only DB connection entrypoint in `backend/main.go`
- [ ] Configure pgx connection to remote DB host `3.134.83.13:5432`
  - Done when the app server can run with `DATABASE_URL=postgres://notion_admin:${DB_PASSWORD}@3.134.83.13:5432/project_notion?sslmode=disable`
- [ ] Keep `workspace_id` explicit through handler and store calls
  - REST routes use `:workspaceID`
  - WebSocket uses `?workspace=...`
  - store APIs continue to accept `workspaceID`
  - Done when no write path relies on page-only scope

### Protocol and Error Contract

- [ ] Add `hlc` to all mutating backend message structs
- [ ] Add `reject` response type
- [ ] Add dedicated stale-write error
  - Recommended: `ErrStaleWrite`
- [ ] Reserve `ErrNotFound` for true missing scope
- [ ] Map stale fenced writes to `reject` instead of silent log-and-continue

### HLC Fencing

- [ ] Parse client-supplied wire HLC
- [ ] Stop using server-generated write tokens for accepted mutations
- [ ] Persist:
  - `hlc_token BIGINT`
  - `hlc_node TEXT`
- [ ] Implement comparison rule:
  - accept if stored `hlc_token < incoming_hlc_token`
  - if equal, accept only if stored `hlc_node < incoming_hlc_node`
- [ ] Broadcast original wire `hlc` back to clients
- [ ] Refactor write paths so `RowsAffected() == 0` becomes stale-write rejection

### Tombstones and Persistence

- [ ] Add migration for live DB:
  - `ALTER TABLE blocks ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;`
  - `ALTER TABLE blocks ADD COLUMN IF NOT EXISTS hlc_node TEXT NOT NULL DEFAULT '';`
- [ ] Exclude tombstoned blocks from page snapshots
- [ ] Replace physical deletes with tombstones
- [ ] Tombstone descendants on parent delete in one transaction
- [ ] Update merge flow to tombstone the source subtree
- [ ] Apply HLC fencing consistently to:
  - insert
  - update
  - transform
  - move
  - indent
  - outdent
  - merge
  - page:title

### Backend Verification

- [ ] `/ws` rejects missing workspace/page
- [ ] Accepted writes persist and broadcast
- [ ] Stale writes return `reject`
- [ ] Delete beats stale update
- [ ] Page snapshots hide tombstoned rows

## 3. Infrastructure and Deployment

### Seed Data

- [ ] Seed workspace ID `11111111-1111-1111-1111-111111111111`
  - Name: `My Workspace`
- [ ] Seed page ID `22222222-2222-2222-2222-222222222222`
  - Name: `Welcome`
- [ ] Seed at least one child text block
- [ ] Make seed idempotent

### App Server

- [ ] Copy repo to `resolution_web_server_0` (`18.191.16.167`)
- [ ] Confirm Go from snap is usable for build/run
- [ ] Install frontend build dependencies if frontend will be served there
- [ ] Build backend binary on the app server
- [ ] Configure backend env file
  - `DATABASE_URL=postgres://notion_admin:${DB_PASSWORD}@3.134.83.13:5432/project_notion?sslmode=disable`
  - `PORT=8080`
- [ ] Create `systemd` service for backend
- [ ] Start and enable the service

### Frontend Hosting

- [ ] Build frontend with:
  - `VITE_API_URL=http://18.191.16.167`
  - `VITE_WS_URL=ws://18.191.16.167`
  - `VITE_WORKSPACE_ID=11111111-1111-1111-1111-111111111111`
- [ ] If using nginx, serve static frontend from the app server
- [ ] Reverse proxy:
  - `/v1` -> backend
  - `/ws` -> backend with upgrade headers

### Verification

- [ ] App server can connect to remote PostgreSQL
- [ ] Backend health endpoint responds
- [ ] Frontend loads from the app-tier host
- [ ] REST page bootstrap works through deployed host
- [ ] WebSocket upgrades correctly
- [ ] Two browser tabs converge on the same final page state

# Phase 1 Core Application Alignment Plan

## Summary

Implement the Phase 1 walking skeleton only: one seeded workspace, DB-backed page loading, single-web-server WebSocket collaboration, HLC-tagged mutations, tombstone-safe deletes, and presence updates. Do not include Redis fan-out, sharding, S3, SQS, Lambda, ALB, or stretch features in this phase.

This plan is now aligned to the live AWS layout described by the team:

- **App tier:** `resolution_web_server_0` on Ubuntu at `18.191.16.167`
- **Data tier:** PostgreSQL 16 on `resolution_shard0` at `3.134.83.13:5432`
- **Database:** `project_notion`
- **Database user:** `notion_admin`
- **Go runtime:** already installed on the web server via snap

The current local frontend changes should be preserved and treated as pending implementation work, not as already-landed repo baseline:

- bootstrap from backend page APIs instead of random local workspace/page IDs
- keep workspace/member/page management UI read-only until backed by real APIs
- show loading/error states during backend-backed startup
- use a dedicated frontend API service for page fetches

## Key Changes

### Frontend

- Keep the current backend-backed initialization flow in `frontend/src/App.tsx`.
- Keep the current read-only behavior in:
  - `frontend/src/components/Sidebar.tsx`
  - `frontend/src/components/WorkspaceSwitcher.tsx`
  - `frontend/src/components/MemberList.tsx`
- Keep `frontend/src/services/api.ts` as the page bootstrap path.
- Continue to boot from one seeded workspace instead of creating local mock workspaces/pages.
- Add `VITE_WORKSPACE_ID` and use it as the canonical seeded workspace selector.
  - Default: `11111111-1111-1111-1111-111111111111`
- Keep:
  - `VITE_API_URL`
  - `VITE_WS_URL`
- Point frontend to the app-tier host, not the database host.
- Add client-side HLC generation for every mutating outbound message:
  - `block:insert`
  - `block:update`
  - `block:delete`
  - `block:transform`
  - `block:move`
  - `block:indent`
  - `block:outdent`
  - `block:merge`
  - `page:title`
- Leave `presence:*` messages unfenced.
- Extend frontend message types so server echoes for accepted mutations also include `hlc`.
- Add local LWW merge tracking:
  - track the last accepted HLC per block
  - track the last accepted HLC for page title
  - ignore stale remote mutations
- On reconnect, treat `init` as authoritative and reset local HLC tracking for that page.
- Add explicit `reject` handling:
  - server sends a fresh page snapshot when a mutation loses fencing
  - frontend replaces local page state with the authoritative snapshot

### Backend API, Routing, and WebSocket

- Keep the existing Phase 1 API surface:
  - `GET /v1/workspaces/:workspaceID/pages`
  - `GET /v1/workspaces/:workspaceID/pages/:pageID`
  - `GET /ws?workspace=<id>&page=<id>&userId=<id>`
- Do not add page/workspace/member CRUD in this phase.
- Keep using the existing `DATABASE_URL` entrypoint in `backend/main.go`.
- Configure the Go driver to connect from the web server to the remote shard host using a `DATABASE_URL` that targets `3.134.83.13:5432`.
- Make `workspace_id` explicit in handler flow for future shard routing:
  - keep extracting `workspaceID` in REST routes from `:workspaceID`
  - keep extracting `workspaceID` in WebSocket from `?workspace=...`
  - thread `workspaceID` through store calls as the canonical shard key
  - do not introduce routing abstraction yet, but keep the handler/store boundary ready for `workspace_id -> shard` lookup later
- Update backend message structs to require `hlc` on all mutating WebSocket messages.
- Add a `reject` response type for stale writes:

```json
{
  "type": "reject",
  "reason": "stale_hlc",
  "page": { "...": "authoritative page snapshot" }
}
```

- For each mutating inbound message:
  - validate workspace/page scope
  - parse and validate `hlc`
  - persist only if the incoming mutation wins fencing
  - broadcast accepted writes with `userId` and `hlc`
  - send `reject` only to the sender on stale failure
- Keep single-process in-memory hub logic for Phase 1.
- Preserve `user:join`, `user:leave`, and presence broadcast behavior.

### HLC and Fencing

- Use wire-format HLC exactly as documented:
  - `<physical_ms>:<logical_counter>:<node_id>`
- Keep frontend and backend protocol definitions in lockstep.
- Replace server-generated write HLCs with client-supplied HLCs after validation.
- Make the storage representation explicit:
  - keep `blocks.hlc_token BIGINT`
  - add `blocks.hlc_node TEXT NOT NULL DEFAULT ''`
- Convert wire HLC into sortable persistence fields:
  - `hlc_token = physical_ms * 1000000 + logical_counter`
  - `hlc_node = node_id`
- Fencing rule:
  - accept if stored `hlc_token < incoming_hlc_token`
  - if equal, accept only if stored `hlc_node < incoming_hlc_node`
- Broadcast the original wire `hlc` string back to clients.
- Frontend HLC generator should use a stable session-local `node_id`.
  - Default: reuse `userId`
- Refactor backend update paths so `RowsAffected() == 0` on an HLC-gated write is treated as a stale-write rejection, not as generic not-found.
- Recommended store behavior:
  - use a dedicated stale-write error such as `ErrStaleWrite`
  - reserve `ErrNotFound` for missing workspace/page/block scope
  - map `ErrStaleWrite` to `reject`

### Persistence and Tombstones

- Update the real schema to match the docs:
  - add `is_deleted BOOLEAN NOT NULL DEFAULT FALSE`
  - add `hlc_node TEXT NOT NULL DEFAULT ''`
- Do not rely on rerunning `backend/schema.sql` against the live DB.
- Add an explicit Phase 1 migration step for the existing database:
  - `ALTER TABLE blocks ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;`
  - `ALTER TABLE blocks ADD COLUMN IF NOT EXISTS hlc_node TEXT NOT NULL DEFAULT '';`
- Keep page root blocks as:
  - `type = 'page'`
  - `parent_id IS NULL`
  - `content = page title`
- Exclude tombstoned blocks from page snapshots.
- Never physically delete blocks in Phase 1.
- Delete semantics:
  - tombstone the target block and all descendants in one transaction
- Merge semantics:
  - update target content
  - tombstone source block subtree
  - do both in one transaction
- Apply HLC fencing consistently to:
  - updates
  - transforms
  - moves
  - indent/outdent
  - merges
  - page title changes
  - inserts
- Keep `heading` plus `properties.level` as the canonical block representation.

### Seed Data and Deployment

- Seed one fixed workspace and one fixed page so the frontend can boot deterministically.
- Use these IDs:
  - workspace: `11111111-1111-1111-1111-111111111111`
  - page: `22222222-2222-2222-2222-222222222222`
- Seed names:
  - workspace: `My Workspace`
  - page: `Welcome`
- Add at least one child text block under the page root.

- App-tier deployment steps:
  - copy the repository to `resolution_web_server_0`
  - ensure Go via snap is usable for build/run
  - install frontend build dependencies on the web server if frontend will also be served there
  - build backend binary on the web server
  - configure backend env
  - run backend under `systemd`
  - optionally serve frontend static assets and reverse proxy `/v1` and `/ws` via `nginx`

- Backend env:
  - `DATABASE_URL=postgres://notion_admin:${DB_PASSWORD}@3.134.83.13:5432/project_notion?sslmode=disable`
  - `PORT=8080`
- Frontend env should point to the app-tier host:
  - `VITE_API_URL=http://18.191.16.167`
  - `VITE_WS_URL=ws://18.191.16.167`
  - `VITE_WORKSPACE_ID=11111111-1111-1111-1111-111111111111`
- Do not commit the live DB password into the repository or plan text.
  - use an env file or systemd environment file on the web server

### Infrastructure Notes

- Phase 1 uses the remote PostgreSQL host directly from the app server.
- Security groups are currently described as already open for DB access; this phase does not require redesigning networking before backend integration.
- If frontend is served from the same web server, expose:
  - `80/tcp` publicly
  - `8080/tcp` optionally private behind nginx
- Keep future shard routing keyed off `workspace_id`, but do not implement multi-shard dispatch yet.

## Important Public Interfaces / Contract Changes

- Frontend env:
  - `VITE_API_URL`
  - `VITE_WS_URL`
  - `VITE_WORKSPACE_ID`
- All mutating WebSocket messages require `hlc`.
- Accepted mutation broadcasts include `hlc`.
- New server message:
  - `reject { reason, page }`
- Database schema additions:
  - `blocks.is_deleted BOOLEAN NOT NULL DEFAULT FALSE`
  - `blocks.hlc_node TEXT NOT NULL DEFAULT ''`
- New internal backend error contract:
  - stale fenced write -> `ErrStaleWrite`
  - missing block/page/workspace -> `ErrNotFound`

## Test Plan

- Frontend:
  - seeded workspace page list loads on first render
  - first page detail loads before WebSocket connect
  - every mutating outbound message includes `hlc`
  - reconnect restores authoritative snapshot
  - stale remote mutations are ignored
  - reject response replaces local state with authoritative snapshot
- Backend:
  - app server connects successfully to `3.134.83.13:5432`
  - `/ws` rejects missing workspace/page params
  - `init` returns correct page tree and active users
  - accepted mutations persist and broadcast only to other clients
  - stale HLC mutation returns `reject` and does not overwrite newer state
  - `RowsAffected() == 0` on a fenced write is surfaced as stale rejection
  - tombstoned blocks stay hidden from snapshots
  - delete beats stale update
  - move/indent/outdent preserve valid tree structure
- Integration:
  - two browser sessions editing the same page converge
  - disconnect/reconnect reloads authoritative page state from DB
  - presence join/leave updates the member list
  - fresh app start can load seeded data, open the page, edit blocks, refresh, and see persisted state
- Deployment:
  - backend is reachable on the app-tier host
  - app-tier backend can query the remote shard database
  - if nginx is used, `/v1` works through nginx and `/ws` upgrades correctly
  - backend restarts cleanly under `systemd`

## Assumptions

- Scope is Phase 1 core only.
- Redis, sharding, S3, SQS/Lambda, load testing, and ALB are deferred.
- Workspace/member/page creation remains out of scope until real APIs exist.
- The current live `blocks` table already has `hlc_token` and `position`.
- The app server is `18.191.16.167`, and the database server is `3.134.83.13`.
- The Phase 1 deployment may keep frontend and backend on the web server, but PostgreSQL remains on the separate shard host.

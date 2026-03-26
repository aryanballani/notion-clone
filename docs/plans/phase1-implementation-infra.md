# Phase 1 Infrastructure Workstream

## Goal

Deploy the walking skeleton to the live AWS setup with one app server and one PostgreSQL shard.

## Environment

- App server: `resolution_web_server_0` at `18.191.16.167`
- Database server: `resolution_shard0` at `3.134.83.13:5432`
- Database: `project_notion`
- User: `notion_admin`

## Tasks

### Database

- [ ] Apply Phase 1 migration for `is_deleted` and `hlc_node`
- [ ] Seed workspace `11111111-1111-1111-1111-111111111111`
- [ ] Seed page `22222222-2222-2222-2222-222222222222`
- [ ] Seed at least one child text block
- [ ] Make the seed script idempotent

### App Server

- [ ] Copy repo to `18.191.16.167`
- [ ] Confirm Go via snap is available
- [ ] Install Node/npm if frontend will be built on the app server
- [ ] Build backend binary
- [ ] Configure backend env file with remote `DATABASE_URL`
- [ ] Create and enable backend `systemd` service

### Frontend Hosting

- [ ] Build frontend with app-tier URLs
- [ ] Serve frontend from nginx or equivalent on the app server
- [ ] Reverse proxy `/v1`
- [ ] Reverse proxy `/ws` with WebSocket upgrade support

### Validation

- [ ] Backend health check passes on the app server
- [ ] Backend can query the remote shard
- [ ] Frontend loads from the app-tier host
- [ ] REST and WebSocket both work through the deployed host
- [ ] Two tabs editing the same page converge and persist after refresh

## Done When

- [ ] A browser can open the deployed app from the app-tier host
- [ ] The app loads the seeded workspace/page
- [ ] Editing persists to the remote PostgreSQL server
- [ ] WebSocket collaboration works between multiple sessions

# Phase 2 Minimal Routing Plan

## Goal

Build the smallest believable Phase 2 slice that lets the team demonstrate:

- one more web server
- one more database server
- request routing by `workspace_id`
- a clear story for sharding and horizontal growth

This is not the full target architecture. It is the minimum extension on top of the current deployed Phase 1 so the team can explain multi-node routing without overbuilding.

## Current Starting Point

Phase 1 is currently:

- 1 web EC2 serving frontend + Go backend
- 1 PostgreSQL EC2
- workspace-scoped WebSocket connections
- HLC-based fencing in PostgreSQL
- seeded workspace plus minimal workspace/page CRUD
- no ALB
- no Redis fan-out
- no real shard router

## Target for Minimal Phase 2

Add just enough infrastructure and code to support:

- `resolution_web_server_1`
- `resolution_shard1`
- backend shard selection using `hash(workspace_id) % 2`
- at least 2 workspaces stored on different DB instances
- the ability to explain which workspace lands on which shard

## Scope

### In Scope

- create one additional web EC2
- create one additional PostgreSQL EC2
- deploy the same Go backend to both web nodes
- deploy the same frontend to both web nodes
- add backend shard routing abstraction
- configure two database connection strings
- map workspaces to shards using deterministic routing
- prove that different workspaces can be created and loaded from different DB instances
- document request flow and tradeoffs

### Explicitly Out of Scope

- Redis / ElastiCache pub-sub
- cross-node WebSocket fan-out
- S3 / Lambda / SQS
- production authentication
- automatic service discovery
- autoscaling
- full ALB-based correctness for collaborative sessions across web nodes

## Architecture for This Slice

### Web Tier

- Keep both web nodes stateless from an HTTP perspective.
- Deploy the same Go binary and frontend assets to:
  - `resolution_web_server_0`
  - `resolution_web_server_1`

### Database Tier

- Keep one PostgreSQL instance per shard:
  - `resolution_shard0`
  - `resolution_shard1`

### Routing Rule

- Add a shard router in backend code:
  - `shard = hash(workspace_id) % 2`
- Route all REST and WebSocket DB access through that router.
- Keep `workspace_id` as the only shard key.

### Request Flow

1. Client sends REST or WebSocket request with `workspace_id`.
2. Go handler passes `workspace_id` into shard router.
3. Router selects DB pool `shard0` or `shard1`.
4. Read/write is executed only against that shard.

## Why This Is the Right Minimum

- It demonstrates real shard-aware request routing.
- It keeps the existing Phase 1 app model intact.
- It avoids the hardest missing distributed piece: cross-web-node fan-out.
- It is small enough to explain clearly in a demo or report.

## Known Limitation to State Explicitly

Without Redis fan-out, multi-web-node collaboration on the same page is not fully correct if clients for the same workspace/page connect to different web nodes.

For this minimal Phase 2, the team should say:

- database sharding and request routing are demonstrated
- horizontal web scaling is partially demonstrated
- cross-node live collaboration remains a next-step item gated on Redis pub-sub

## Suggested Implementation Steps

### 1. Provision Infra

- Launch `resolution_web_server_1`
- Launch `resolution_shard1`
- mirror security-group rules from current nodes
- install Go, Node, nginx, PostgreSQL as needed

### 2. Prepare Shard 1

- apply the same schema as shard 0
- seed at least one workspace and one page on shard 1
- choose fixed demo workspace IDs for shard 0 and shard 1

### 3. Add Backend Router

- introduce a router interface in backend:
  - input: `workspaceID`
  - output: `*db.Store` or shard pool key
- configure:
  - `DATABASE_URL_SHARD0`
  - `DATABASE_URL_SHARD1`
- update handlers to resolve the store from `workspaceID` before performing reads/writes

### 4. Keep Frontend Mostly Unchanged

- frontend already sends `workspace_id` in REST paths and WebSocket query params
- use workspace switching to demonstrate different shard-backed workspaces
- no frontend shard awareness is required

### 5. Optional Load Balancer

- If time allows, add an ALB in front of the 2 web nodes.
- If ALB is added, be explicit that WebSocket correctness across nodes still needs Redis.
- If ALB is not added, direct-node access is acceptable for the demo as long as routing is explained clearly.

## Minimal Demo Script

1. Open workspace A and show it loads from shard 0.
2. Open workspace B and show it loads from shard 1.
3. Create or edit pages in each workspace and show persistence on the correct DB host.
4. Explain that request routing now depends on `workspace_id`, not a single global database.
5. Explain that Redis is the next step for cross-node collaboration coherence.

## Deliverables

- backend shard router code
- second DB node with schema + seed
- second web node with deployed app
- short architecture diagram update
- short demo script showing:
  - workspace to shard mapping
  - request routing
  - limitations without Redis

## Success Criteria

- app can load at least 2 workspaces backed by different PostgreSQL hosts
- backend selects shard deterministically from `workspace_id`
- the team can explain the routing path cleanly
- the team can explain what is still missing for a fully correct distributed collaborative system

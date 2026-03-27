# Phase 2 Routing And Scaling Plan

## Goal

Build a believable Phase 2 that is stronger than a toy demo but still realistic to finish and explain:

- add one more web server
- add one more database server
- route requests by `workspace_id`
- show horizontal growth across 2 DB shards
- optionally show 2 web nodes behind one entrypoint

The target is not the full final architecture. The target is a clean Phase 2 slice the team can both demo and defend.

## Current Reality After Phase 1

The deployed system currently has:

- `resolution_web_server_0`
- `resolution_shard0`
- frontend and Go backend running on the web server
- one PostgreSQL instance
- workspace/page CRUD and editing working
- WebSocket collaboration working on a single web node
- no shard routing
- no Redis fan-out
- no ALB in front of multiple web nodes

This matters because the docs still describe a more advanced target architecture than what is actually running today.

## Current Reality After Phase 2

The deployed system now has:

- `resolution_web_server_0`
- `resolution_web_server_1`
- `resolution_shard0`
- `resolution_shard1`
- backend shard routing using `hash(workspace_id) % 2`
- aggregated workspace listing across both shards
- workspace creation routed onto the computed shard
- one ALB entrypoint in front of both web nodes

Shared entrypoint:

- `http://resolution-web-alb-55495280.us-east-2.elb.amazonaws.com/`

## Recommended Phase 2 Target

### Core

This is the recommended implementation target.

- launch `resolution_web_server_1`
- launch `resolution_shard1`
- add backend shard routing using `hash(workspace_id) % 2`
- connect backend to both shard databases
- ensure workspace create/read/write routes hit the correct shard
- deploy the same app on both web nodes
- demonstrate at least 2 workspaces on different shards

### Stretch

The remaining stretch work is now mostly about correctness and polish.

- document the limitation that cross-node live collaboration is still incomplete without Redis
- add a friendly DNS name in front of the ALB
- add HTTPS

### Explicitly Deferred

- Redis / ElastiCache pub-sub
- Redis Lua CAS
- fully correct cross-node WebSocket fan-out
- S3 / Lambda / SQS
- production auth
- autoscaling and service discovery

## Why This Scope Is Right

- It is much more credible than a mock shard story.
- It gives the team a real routing implementation, not just a diagram.
- It avoids the most failure-prone distributed step, which is cross-node WebSocket coherence.
- It keeps the Phase 2 narrative clean: database sharding is real, multi-node app deployment is real, Redis is the next scaling step.

## Architecture For This Phase

### Web Tier

- `resolution_web_server_0`
- `resolution_web_server_1`
- both serve the same frontend assets
- both run the same Go backend binary

Current demo/default entrypoint is the ALB DNS name above. Direct node access is still useful for debugging.

### Database Tier

- `resolution_shard0`
- `resolution_shard1`
- one PostgreSQL instance per shard
- same schema on both shards

### Routing Rule

- shard key is `workspace_id`
- routing rule is `hash(workspace_id) % 2`
- every workspace is assigned to exactly one shard
- all reads and writes for that workspace go to the same shard

## Backend Design Changes

### 1. Introduce A Shard Router

Add a backend abstraction that resolves `workspaceID -> shard`.

Recommended shape:

- `ShardRouter` owns the list of shard stores
- `StoreForWorkspace(workspaceID string) (*db.Store, error)`
- `ShardIndexForWorkspace(workspaceID string) int`

This keeps the existing handler/store code mostly intact while making shard dispatch explicit.

### 2. Split Global And Shard-Scoped Operations

The current code assumes a single database for everything. Phase 2 should separate operations into 2 buckets.

#### Shard-Scoped

These should route by `workspace_id`.

- list pages
- get page
- create page
- block mutations
- WebSocket page load
- workspace rename
- workspace delete

#### Global Or Aggregated

These need special handling because there is no central metadata database today.

- list workspaces
- create workspace

Recommended approach for Phase 2:

- `list workspaces` queries all shards and concatenates results
- `create workspace` generates a new UUID first, computes target shard from that UUID, then inserts into that shard only

That keeps the design simple and avoids inventing a central control plane.

### 3. Configuration

Backend env should move from one DB URL to multiple shard URLs.

- `DATABASE_URL_SHARD0`
- `DATABASE_URL_SHARD1`

Optional:

- `NUM_SHARDS=2`

`main.go` should initialize one pool per shard and pass a router into handlers.

## Frontend Impact

Frontend changes should be minimal.

- keep workspace-based REST paths
- keep workspace/page in WebSocket query params
- keep workspace switching UI
- no frontend shard awareness

If the backend routing is correct, the frontend does not need to know which shard a workspace lives on.

## Infrastructure Work

### 1. Provision Nodes

- create `resolution_web_server_1`
- create `resolution_shard1`
- align Ubuntu packages and service setup with current nodes
- reuse the current deployment structure under `/opt/raven`

### 2. Prepare Shard 1

- install PostgreSQL
- apply the same schema/migration as shard 0
- create the same app database
- confirm the backend can connect

### 3. Security Groups

- web nodes should accept HTTP from the public internet
- database nodes should accept PostgreSQL only from the web-node security group
- avoid `5432` from `0.0.0.0/0`

### 4. ALB

- one ALB target group fronts both web nodes
- HTTP traffic is routed through a shared entrypoint
- Redis is still needed for correct cross-node WebSocket fan-out

## Demo Story

### Core Demo

1. Show workspace A and workspace B.
2. Show that they resolve to different shard indices.
3. Load each workspace and confirm reads come from different DB hosts.
4. Create or edit a page in each workspace.
5. Show persistence on the correct shard.

### If ALB Is Added

1. Show both web nodes registered behind the ALB.
2. Show the app reachable from one public entrypoint.
3. State clearly that request distribution across web nodes is real, but Redis is the next step for full collaboration correctness.

## Implementation Order

### Step 1

Refactor backend for multi-shard support locally.

- add shard router
- update handlers to choose store per workspace
- support aggregated workspace listing
- support workspace creation onto computed shard

### Step 2

Bring up `resolution_shard1` and verify shard-aware reads/writes.

### Step 3

Deploy the updated backend to `resolution_web_server_0`.

### Step 4

Provision and deploy `resolution_web_server_1`.

### Step 5

Add the ALB and move demos to the shared entrypoint.

## Risks To State Clearly

- Without Redis, two clients on different web nodes editing the same page will not fan out correctly in real time.
- Aggregated `list workspaces` gets slower as shard count grows.
- There is no central workspace registry yet, so routing depends on deterministic hashing rather than a metadata service.

These are acceptable tradeoffs for this Phase 2 slice.

## Success Criteria

- 2 PostgreSQL shards are running
- backend routes workspace-scoped requests deterministically
- 2 workspaces can live on different shards
- both web nodes can run the same app build
- the ALB entrypoint serves the app successfully
- the team can explain what works now and what Redis/ALB would add next

## Recommended Message For The Team

Phase 1 proved the collaborative editor on one web node and one DB node. Phase 2 should make sharding real by adding one more DB, making the backend route by `workspace_id`, and optionally adding one more web node in front of the same app. Redis is the next step after that for correct cross-node real-time fan-out.

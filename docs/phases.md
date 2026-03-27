# Implementation Phases

## Phase 1: Walking Skeleton

**Goal:** Lock the collaborative core on a single deployed slice: HLC-tagged optimistic updates, PostgreSQL fencing tokens, workspace-scoped block CRUD, and single-node WebSocket sync.

**Status:** One web EC2, one PostgreSQL EC2, React frontend + Go/Gin backend deployed, text-first editor surface.

### Tasks
- DB schema deployed
- Basic block CRUD (text only)
- WebSocket handshake and broadcast
- HLC synchronization between clients
- Single-node collaboration functional

## Phase 2: Multi Server, Text Only

**Status:** Two web EC2s, two PostgreSQL EC2s, shard routing by `workspace_id`, ALB entrypoint active, text-first collaboration still limited to single-node fan-out semantics.

### Tasks
- Add one more web EC2
- Add one more PostgreSQL EC2
- Implement `hash(workspace_id) % num_shards` routing in backend
- Make workspace create/list work across multiple shards
- Deploy the same app to both web nodes
- Add ALB in front of both web nodes
- Document the limitation without Redis fan-out

### Current Phase 2 Entrypoint
- `http://resolution-web-alb-55495280.us-east-2.elb.amazonaws.com/`

## Phase 3: Multi Server, Text + Code + Images

### Tasks
- Add Redis / ElastiCache pub-sub for cross-node WebSocket fan-out
- Add Redis Lua CAS if Redis becomes the admission-control layer
- Configure S3 bucket
  - Go endpoint for presigned URL generation
- SQS + Lambda:
  - Setup SQS queue
  - Write Lambda triggered on S3 "UploadComplete" and SQS "DeleteRequest"
- Real-time notifications:
  - Connect Lambda to Redis Pub/Sub for "Upload Complete" broadcasts
- Implement UI for additional block types (code, images, toggles)

## Phase 4: Polish

### Tasks
- Record demo video
- Deploy frontend
- Performance benchmarking
- Edge-case handling

## Original 6-Week Roadmap

| Week | Milestone | Focus |
|------|-----------|-------|
| 1 | Foundations | Schema, DB migrations, WebSocket handshake |
| 2 | Single-User MVP | Block-tree rendering, basic CRUD (Text/Code) |
| 3 | Sync Engine | LWW block sync with HLC ordering and tombstones |
| 4 | Distributed State | Presence awareness (cursors), workspace isolation |
| 5 | Media & Scaling | Image uploads, simulated DB partitioning |
| 6 | Polish & Demo | Performance benchmarking, edge-case handling |

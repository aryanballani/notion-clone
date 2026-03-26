# Implementation Phases

## Phase 1: Walking Skeleton

**Goal:** Lock the distributed core: HLC-tagged optimistic updates, Redis-backed cross-server fan-out, PostgreSQL fencing tokens, and workspace-scoped block CRUD.

**Status:** Go/Gin on EC2 behind ALB, Redis/ElastiCache for Pub/Sub, PostgreSQL on EC2, text-first editor surface.

### Tasks
- DB schema deployed
- Basic block CRUD (text only)
- WebSocket handshake and broadcast
- HLC synchronization between clients
- Redis Pub/Sub functional

## Phase 2: Multi Server, Text Only

### Tasks
- Add new EC2 instances
- Connect EC2s to ALB with round robin
- Sharding:
  - Add new EC2s + PostgreSQL instances
  - Implement `hash(workspace_id) % num_shards` routing
- Write Redis Lua script (atomic CAS)
- Testing multi-node convergence

## Phase 3: Multi Server, Text + Code + Images

### Tasks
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

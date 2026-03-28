# Phase 1 Infrastructure Gap Analysis

This document captures what remains from the target Resolution architecture after the Phase 1 setup is complete.

Phase 1 only aims to make the walking skeleton work with the infrastructure currently available:

- 1 web EC2
- 1 database EC2
- PostgreSQL-backed page loading
- WebSocket collaboration
- HLC-based last-write-wins fencing

## What Phase 1 Covers

After the Phase 1 setup, the following parts of the architecture are expected to be working:

- client connects to the web EC2 over HTTP and WebSocket
- web EC2 serves the frontend and backend
- web EC2 connects to the database EC2 over PostgreSQL
- seeded workspace and page load correctly
- collaborative edits persist to PostgreSQL
- conflict resolution uses HLC-based fencing tokens

In terms of the architecture diagram, this is effectively:

- one instance of the web tier
- one instance of the database tier
- no horizontal scaling
- no media pipeline
- no background job pipeline

## Remaining Infrastructure Not Yet Set Up

### Application Load Balancer (ALB)

Not set up in Phase 1.

What remains:

- HTTPS termination
- routing traffic to multiple web EC2 instances
- WebSocket-aware load balancing
- central public entrypoint instead of direct EC2 access

Current Phase 1 state:

- the client talks directly to the web EC2 host

### Multi-Instance Web Tier

Not set up in Phase 1.

What remains:

- multiple web EC2 instances running the Gin backend
- deployment process for more than one app node
- coordination across app nodes

Current Phase 1 state:

- only one web server is active

### Redis / ElastiCache

Not set up in Phase 1.

What remains:

- pub/sub for cross-node fan-out
- shared presence propagation across multiple app servers
- distributed cache layer

Current Phase 1 state:

- the app uses a single-process in-memory hub
- Redis is not required until multiple web nodes exist

### S3

Not set up in Phase 1.

What remains:

- object storage for uploaded images/files
- presigned upload flow
- media lifecycle management

Current Phase 1 state:

- no S3-backed media pipeline

### Lambda

Not set up in Phase 1.

What remains:

- image upload triggers
- async cleanup or processing jobs
- event-driven media handling

Current Phase 1 state:

- no Lambda-based processing pipeline

### SQS

Not set up in Phase 1.

What remains:

- background job queueing
- async delete/upload task processing
- decoupled work execution for media workflows

Current Phase 1 state:

- no queue-backed async workflow

### CloudWatch

Not set up as a full observability layer in Phase 1.

What remains:

- centralized logs
- metrics dashboards
- alarms and alerting
- operational visibility across services

Current Phase 1 state:

- logs may exist on the EC2 instances, but not as a full monitored stack

### Multi-Shard Database Tier

Not set up in Phase 1.

What remains:

- shard 1 through shard 4
- routing writes and reads by `workspace_id`
- operational management of multiple PostgreSQL shards

Current Phase 1 state:

- one PostgreSQL instance on one EC2
- no shard fan-out

### `workspace_id -> shard` Routing

Not set up in Phase 1.

What remains:

- shard lookup logic
- routing abstraction in the backend
- connection management for multiple shards

Current Phase 1 state:

- `workspace_id` is carried through the request flow, but real shard dispatch is not implemented

### Authentication and Authorization

Not fully set up in Phase 1.

What remains:

- real user authentication
- session or token validation
- workspace-level authorization checks
- production identity flow

Current Phase 1 state:

- `userId` is lightweight and collaboration-oriented, not production auth

## Practical Summary

After Phase 1, the system should be understood as:

- one web node
- one database node
- one seeded collaborative workspace
- no load balancer
- no cache/pub-sub layer
- no object storage pipeline
- no async worker pipeline
- no monitoring stack
- no sharding
- no production-grade auth

In short, Phase 1 implements the center of the architecture diagram as a working walking skeleton, but leaves most of the scaling, media, async, and production operations layers for later phases.

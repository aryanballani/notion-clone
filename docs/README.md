# Resolution Documentation

> CPSC 416 Distributed Systems Capstone — Team Raven

## Index

| Document | Description |
|----------|-------------|
| [Project Overview](overview.md) | Problem statement, scope, and team |
| [Features](features.md) | Block types, operations, stretch goals |
| [Architecture](architecture.md) | System design, tech stack, distributed properties |
| [Database Schema](database_schema.md) | PostgreSQL tables, DDL, sharding strategy |
| [CRDT Protocol](crdt-protocol.md) | LWW-Map model, HLC merge rules, failure handling |
| [WebSocket Protocol](websocket-protocol.md) | Client-server message spec |
| [REST API & User Flows](api.md) | Endpoints, image upload/deletion, text editing flow |
| [Design Decisions](decisions.md) | Key decisions with rationale (CRDT vs OT, HLC vs Lamport, etc.) |
| [Design Iterations](iterations/README.md) | Earlier alternatives and why we moved away from them |
| [Implementation Phases](phases.md) | Phase 1-4 breakdown with concrete tasks |
| [Rubric Strategy](rubric.md) | Grading dimensions and how we address them |
| [Known Failures](failures.md) | Documented failure scenarios and open questions |
| [Resources](resources.md) | Blog posts, videos, contacts |

## Architecture Diagram

![Architecture v2](architecture-v2.png)

[Excalidraw source](https://excalidraw.com/#json=577_HDQBO7eIx1lOyQAUV,cTGLwgpqN__TFHFViMK4NA)

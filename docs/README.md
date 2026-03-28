# Resolution Documentation

> CPSC 416 Distributed Systems Capstone submission for Team Raven

This folder contains both the final submission narrative and the supporting design artifacts produced during the project. If you only read a few files, start with the final submission summary and then drill into the architecture and iteration notes.

## Recommended Reading Order

| Document | Why it matters |
|----------|----------------|
| [Final Submission Summary](../final_submission.md) | Best entry point for the final deliverable: what we built, what changed, what resisted us, and how it maps to the rubric |
| [Project Overview](overview.md) | Scope, course context, team, and dates |
| [Architecture](architecture.md) | Final system structure and distributed-systems choices |
| [Design Decisions](decisions.md) | Concrete commitments and the tradeoffs behind them |
| [Design Iterations](iterations/README.md) | Evidence that we revised earlier plans instead of defending them blindly |
| [Known Failures](failures.md) | Limits, unresolved edge cases, and realism checks |

## Full Index

| Document | Description |
|----------|-------------|
| [Project Overview](overview.md) | Problem statement, scope, team, and submission context |
| [Final Submission Summary](../final_submission.md) | Rubric-oriented narrative for the final project handoff |
| [Features](features.md) | Supported editor features and block types |
| [Architecture](architecture.md) | System design, stack, and distributed properties |
| [High Level Design](high_level_design.md) | Earlier higher-level framing of the architecture and scaling targets |
| [Database Schema](database_schema.md) | PostgreSQL tables, DDL, and routing strategy |
| [CRDT Protocol](crdt-protocol.md) | LWW-Map model, HLC merge rules, and failure handling |
| [WebSocket Protocol](websocket-protocol.md) | Client-server real-time message format |
| [REST API & User Flows](api.md) | Public endpoints and core editor flows |
| [Design Decisions](decisions.md) | Key decisions with rationale |
| [Design Iterations](iterations/README.md) | Abandoned alternatives and why they were dropped |
| [Implementation Phases](phases.md) | Project breakdown by implementation phase |
| [Rubric Reflection](rubric.md) | Direct response to the capstone evaluation dimensions |
| [Known Failures](failures.md) | Failure scenarios, limits, and open questions |
| [Deploy Checklist](deploy-checklist.md) | Final deployment and smoke-test checklist |
| [Resources](resources.md) | References used during the project |

## Architecture Diagram

![Architecture v2](architecture-v2.png)

[Excalidraw source](https://excalidraw.com/#json=577_HDQBO7eIx1lOyQAUV,cTGLwgpqN__TFHFViMK4NA)

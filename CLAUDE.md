# Capstone Project — Nootion

## Course: CPSC 416 — Distributed Systems (UBC, 2025W T2)

### What this course is about

CPSC 416 is a senior-level distributed systems course at UBC. It is organized around **failure-first design**: every protocol and system is examined through the lens of what can go wrong (crash failures, network partitions, Byzantine behavior) and what properties must hold despite those failures.

Key themes:
- **Failure models**: fail-stop, crash-recovery, Byzantine
- **Consistency & replication**: primary-backup, Paxos, consensus
- **Evidence-bearing work**: all work must leave a verifiable trail — signed git commits, AI interaction logs, and design/testing evidence
- **GenAI is required** and must be disclosed. AI-assisted decisions are logged; AI output is never submitted as-is without verification.

### What the capstone is

The capstone is the core of the course. Teams design, implement, and evaluate a distributed system of their choosing. The emphasis is not on building a polished product but on **demonstrating learning** through evidence:

- **Design artifacts**: failure models, invariants, protocol sketches
- **Implementation**: working (or partially working) code that exercises the design
- **Evidence chain**: signed commits over time showing iterative progress
- **Reflection**: what worked, what didn't, what you learned

Key milestones:
| Milestone | Date |
|-----------|------|
| Team declaration | 2026-02-12 |
| Code submission | 2026-03-27 |
| Final reviews/demos | 2026-04-07 to 2026-04-09 |

### Instructor expectations (from Discord)

- "GitHub is the locus of everything" — all artifacts should live in git.
- Canvas is just a gradebook. Submit git hashes or links there.
- Completion grading means "submit something, get credit." But useful feedback requires real effort.
- "You can literally do nothing and get a passing grade if that's all you want." The capstone is where you demonstrate what you actually learned.

## This repo

This is the shared capstone repo for Nootion. All capstone development happens here.

Each team member also has a **personal repo** where they track individual evidence (weekly reports, AI logs, evidence ledger). This team repo is the source of truth for shared code and design.

## Project details

**Rebuild Notion** — a real-time collaborative workspace with a distributed block-based architecture.

### Core features

- Multi-user conflict-free editing (WebSockets + CRDT)
- Block types: text (headings + body), images, code, todo, toggle, pages
- Block CRUD: add, remove, move, transform between types
- Multi-select operations (move/edit/delete)
- Page linking with shortcut

### Architecture

- **Database:** PostgreSQL with recursive parent-child block model
- **Topology:** Manager node + 4 distributed DB nodes, sharded by `workspace_id`
- **Real-time:** WebSocket event broadcasting + CRDT for conflict resolution
- **Storage:** Local or S3-compatible for embedded images

### Team

Aryan · Wendy · Paul · Yuhei· Keisuke

### Roadmap

| Week | Milestone | Focus |
|------|-----------|-------|
| 1 | Foundations | Schema, DB migrations, WebSocket handshake |
| 2 | Single-User MVP | Block-tree rendering, basic CRUD (Text/Code) |
| 3 | Sync Engine | CRDT for character-level/block-level merging |
| 4 | Distributed State | Presence awareness (cursors), workspace isolation |
| 5 | Media & Scaling | Image uploads, simulated DB partitioning |
| 6 | Polish & Demo | Performance benchmarking, edge-case handling |

## Development guidelines
- Always prefer simplicity over pathological correctness. YAGNI, KISS, DRY. No backward-compat shims or fallback paths unless they come free without adding cyclomatic complexity.
- Make small, frequent, signed commits with meaningful messages
- Every design decision should be traceable
- Prefer working in branches and merging via PR when collaborating
- Keep the repo clean: use `.gitignore` for build artifacts, local configs, and large files

# Design Decisions

Key architectural decisions and their rationale. Useful for rubric dimension 5 (Narrative Coherence vs Epistemic Honesty) — shows clear reasoning, not just outcomes.

## CRDT over Operational Transform (OT)

**Decision:** Use a block-level **LWW-Map CRDT** for conflict resolution.

**Alternatives considered:** OT (used by Google Docs).

**Reasoning:**
- OT is notoriously hard to implement correctly
- CRDT semantics work offline without a central authority
- A block-level CRDT is a better fit for nested, block-based data than character-level OT
- LWW-Map gives us convergence with a bounded implementation surface: each `block_id` is an independent register ordered by HLC
- Tombstones let us make deletion safe without introducing the resurrection bug

**Tradeoff:** LWW-Map is less expressive than richer sequence CRDTs, but it is much easier to reason about and aligns with the walking-skeleton scope.

## HLC over Pure Lamport Clocks

**Decision:** Use Hybrid Logical Clocks (HLC) instead of pure Lamport clocks.

**Reasoning:**
- Pure Lamport clocks are purely logical — they only increment on events
- Problem: if User A makes 1 edit on Tuesday (clock=1) and User B makes 5000 edits on Monday (clock=5000), Lamport ordering would favor User B's state, which feels like a bug to users
- HLC combines physical time with a logical counter, giving a total order that respects wall-clock intuition
- When two HLCs have the same physical time, the logical counter breaks the tie; if those match too, NodeID is the ultimate tiebreaker
- HLC can be implemented in ~256 lines of JS (per James Long / "CRDTs for Mortals")

**Why not vector clocks?** Vector clocks detect concurrency perfectly (full causal history) but don't scale — they need a version entry per actor, and pruning is difficult. HLC always picks a winner; vector clocks say "these two are equal, you decide."

## Workspace-Level Permissions (not Block-Level)

**Decision:** Permissions are managed at the workspace level via `workspace_members` table with roles (admin, editor, viewer).

**Reasoning:**
- Notion's real system has block-level permissions, but that adds massive complexity
- For our scope, workspace-level is sufficient and keeps the permission model simple
- Users have access to all blocks within pages in workspaces they belong to
- This is an explicit "not to explore" decision (rubric dimension 1: Depth vs Breadth)

## Fencing Tokens for Zombie Write Prevention

**Decision:** Use HLC timestamps as fencing tokens in PostgreSQL `WHERE` clauses.

**Reasoning (from Kleppmann's "How to do distributed locking"):**
- In distributed systems, a process holding a lock can be delayed (GC pause, network stall, EBS read) long enough for the lock lease to expire
- Another process acquires the lock and writes
- When the first process resumes, it thinks it still holds the lock and does a stale write
- Fencing tokens solve this: each lock acquisition gets a monotonically increasing token, and the storage layer rejects writes with older tokens
- Our approach: HLC values serve as fencing tokens — PostgreSQL rejects writes where the incoming HLC is older than the stored HLC

## Self-Hosted PostgreSQL (not RDS)

**Decision:** Run PostgreSQL on EC2, not AWS RDS.

**Reasoning:**
- RDS handles consistency/replication for you — which defeats the learning purpose
- Self-hosting forces us to deal with replication and consistency ourselves
- Considered PostgreSQL Streaming Replication with Raft for leader election
- This is where the "messy, real behavior" shows up (rubric dimension 2: Control vs Realism)

## Notion's Actual Architecture (Reference)

From Notion's blog and the Reddit AMA, for context on what we're simplifying:
- Everything is a block (UUID v4), with parent-child relationships
- Block type is decoupled from content (same content, different rendering)
- Changes are batched into transactions committed as a group
- Local changes hit an LRU cache first (order of ms), then queue to server
- MessageStore handles real-time: clients subscribe to blocks via WebSocket, detect version differences, call `syncRecordValues`
- Notion uses memcached + Elasticsearch for QuickFind
- Offline mode tracks *reasons* a page is offline (not just a boolean), removes when len(reasons)==0

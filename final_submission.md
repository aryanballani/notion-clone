# Final Submission Summary

## Project

**Resolution** is a distributed, real-time collaborative workspace built by Team Raven for CPSC 416. The deployed application is available at:

- http://resolution-web-alb-55495280.us-east-2.elb.amazonaws.com/

The delivered repository combines:

- a React/Vite frontend
- a Go/Gin backend with REST and WebSocket endpoints
- PostgreSQL for persistence
- shard-aware backend routing
- deployment on public AWS infrastructure

## What We Actually Built

The implemented system supports shared workspaces, page navigation, block-based editing, and live synchronization across clients. The editor includes multiple block types such as text, headings, todos, code, images, toggles, bullets, quotes, dividers, numbered lists, and page links.

The core technical focus was not reproducing every feature of Notion. It was building a collaborative system where concurrent edits had a defined conflict-resolution story, the backend had clear ownership over page state, and the deployment was realistic enough to expose networking and synchronization issues.

## Final Technical Throughline

The stable design direction was:

- block-based data instead of character-level editing
- LWW-style CRDT reasoning for convergence
- HLC ordering instead of pure Lamport clocks
- optimistic client updates with authoritative backend persistence
- a load-balanced backend entrypoint rather than binding clients to one node

That combination kept the project small enough to finish while still forcing us to deal with real distributed-systems concerns: stale writes, ordering, reconnection, and deployment behavior across multiple moving parts.

## Rubric Reflection

### 1. Commitment vs Flexibility

We made several concrete commitments early:

- use a block editor rather than a plain document model
- use CRDT-style conflict resolution instead of OT
- deploy the application on AWS rather than keeping it purely local

Those commitments were specific enough to be falsified. Two revisions matter most:

- We considered OT first, then abandoned it after realizing it was the wrong complexity profile for a block-based editor and too expensive to implement correctly in our time budget.
- We moved from simpler infrastructure assumptions toward ALB-based entry and shard-aware backend routing once deployment and scaling concerns became concrete.

Some decisions did not change because they kept surviving contact with implementation. HLC-based ordering stayed because it gave a practical tie-break story that was easier to explain and debug than richer causal metadata.

### 2. Depth vs Breadth

The deepest subsystem was collaborative state synchronization. We spent real effort on:

- ordering concurrent writes
- preventing stale updates from overwriting newer state
- representing deletes safely with tombstones
- keeping the frontend optimistic without letting the backend drift silently

We deliberately did **not** go equally deep on every product feature. For example, auth and fine-grained permissions were not explored in depth. That was intentional. We chose to spend our complexity budget on synchronization, routing, and state correctness.

### 3. Control vs Realism

We simplified the system enough to stay understandable, but we still exposed ourselves to inconvenient behavior:

- live WebSocket synchronization instead of fake local collaboration
- deployment behind a public AWS load balancer
- backend/page routing concerns rather than a single in-memory demo
- stale-write handling and reconciliation behavior when concurrent updates race

The project therefore had both controlled and messy parts. The controlled part was the data model: block-level entities, bounded conflict rules, explicit message flow. The messy part was everything around timing, routing, and operating a deployed multi-component system.

### 4. Optimization vs Understanding

We did not begin with aggressive optimization. First we needed a system that worked and whose failure cases we could explain.

The clearest optimization-related decision was structural rather than micro-performance tuning:

- routing and grouping data by `workspace_id`
- using lightweight ordering metadata instead of heavier coordination schemes
- preserving optimistic UX while rejecting stale backend writes

That work taught us that optimization in distributed systems is usually a tradeoff between coordination cost and correctness guarantees, not just a matter of making requests faster.

### 5. Narrative Coherence vs Epistemic Honesty

The project has a coherent story, but it was not frictionless:

- we abandoned early ideas that looked elegant on paper
- some documentation still describes the full target architecture more ambitiously than the final codebase realizes
- there are unresolved questions around edge cases such as delete semantics for descendants and broader fault tolerance

We are treating those gaps as part of the final submission rather than hiding them. The relevant goal for this course was to make design reasoning visible, not to pretend every subsystem reached production maturity.

## Explicit Tradeoff

We deliberately sacrificed **fine-grained editing semantics** to preserve **a conflict model we could implement, reason about, and deploy within the course timeline**.

Concretely, choosing a block-oriented LWW-style approach instead of a richer sequence CRDT or OT model cost us precision. Concurrent edits to the same block are handled by winner-takes-latest ordering rather than by perfectly merging character-level intent. That is a real loss in editing fidelity, but it bought us a system whose synchronization behavior is understandable, testable, and compatible with the broader distributed architecture we wanted to explore.

## Where To Look Next

If you want the supporting evidence for the claims above, read these next:

- [Architecture](architecture.md)
- [Design Decisions](decisions.md)
- [Design Iterations](iterations/README.md)
- [Known Failures](failures.md)
- [Rubric Reflection](rubric.md)

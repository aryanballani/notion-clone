# Rubric Reflection

Source: [Capstone Rubric](https://canvas.ubc.ca/courses/175895/pages/capstone-rubric-how-to-read-it)

This file is the short version of how our project addresses the capstone dimensions. The fuller narrative is in [final_submission.md](final_submission.md).

## 1. Commitment vs Flexibility

Our early commitments were specific enough to fail:

- use a block-based collaborative editor
- treat synchronization as the core systems problem
- build around CRDT-style reasoning rather than central-lock coordination
- deploy on AWS rather than stopping at a local prototype

The main revisions were also concrete:

- we rejected OT after exploring it because it created more implementation risk than value for a block editor
- we moved away from simpler direct-node assumptions toward load-balanced entry and shard-aware routing as deployment became real

What stayed stable also matters. HLC ordering survived because it gave us a practical total-order story without dragging in vector-clock scale costs.

## 2. Depth vs Breadth

The deepest subsystem was collaborative consistency:

- HLC ordering
- stale-write rejection
- tombstone-based deletion
- optimistic client updates with backend reconciliation

We intentionally did not go equally deep on authentication, product polish, or rich permissioning. That was a real scope choice, not an omission by accident.

## 3. Control vs Realism

We kept the model understandable, but we did not sanitize away distributed friction.

Controlled aspects:

- bounded block model
- explicit message flow
- documented merge and delete rules

Realistic aspects:

- public deployment
- WebSocket synchronization
- multi-component backend behavior
- timing-sensitive stale-write and reconnection cases

This balance matters because the project is not just a toy mockup, but it is also not pretending to solve every production concern.

## 4. Optimization vs Understanding

We treated optimization as a consequence of understanding the system.

Relevant optimization and cost decisions:

- grouping data and routing by `workspace_id`
- preferring bounded metadata and conflict rules over richer but heavier coordination models
- preserving optimistic UX while rejecting older writes at the backend boundary

The lesson was that the interesting optimization questions were architectural: reducing coordination overhead without giving up explainable correctness.

## 5. Narrative Coherence vs Epistemic Honesty

Our documentation is trying to do two things at once:

- present a coherent account of the final system
- preserve evidence of uncertainty, dropped ideas, and open questions

That is why the docs include both final-state artifacts and design-iteration notes. We want the reader to see where the system resisted us, not just the polished endpoint.

## Required Tradeoff

We deliberately sacrificed **fine-grained merge precision** to preserve **an implementable and explainable synchronization model**.

Using a block-level LWW-style approach means concurrent edits to the same block do not preserve as much user intent as a richer character-sequence model might. The cost is lower editing fidelity in those races. The benefit is that the system stays small enough to build, reason about, and deploy while still exposing meaningful distributed-systems behavior.

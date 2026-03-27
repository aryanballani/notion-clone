# Iteration 02: Single Database Slice vs Real Shard Routing

## Earlier Direction

Phase 1 intentionally used a single web node and a single PostgreSQL node to lock the collaboration core first.

An earlier option was to keep that architecture all the way through the final submission and talk about sharding only as a future idea.

## Why It Was Attractive

- it reduced deployment complexity
- it kept local and cloud behavior closer together
- it avoided cross-shard routing logic in the backend

## Why We Did Not Keep It

- the project narrative explicitly benefits from showing real distributed routing rather than only describing it
- a single database makes the sharding story hypothetical
- we wanted a demonstrable `workspace_id -> shard` path, not just a diagram

## What We Chose Instead

We added a second PostgreSQL shard and implemented deterministic shard routing in the backend using:

`hash(workspace_id) % num_shards`

We also made workspace listing aggregate across shards, while workspace creation is routed onto the computed shard.

## What This Tradeoff Means

- The system is more credible as a distributed design.
- The code is more complex than Phase 1.
- Some operations, such as aggregated workspace listing, are still simplified and would need a metadata layer for larger scale.

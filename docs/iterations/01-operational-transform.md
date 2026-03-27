# Iteration 01: Operational Transform

## Earlier Direction

One early design direction was to model collaborative editing using Operational Transform (OT), similar to Google Docs style text editing.

## Why It Was Attractive

- OT is a familiar reference point for collaborative editors.
- It maps naturally to fine-grained text operations like insert/delete at a cursor position.
- It sounds strong in a distributed systems project because it emphasizes concurrency handling directly.

## Why We Did Not Keep It

- Our data model is block-oriented, not a single shared text buffer.
- OT becomes much harder once edits can affect nested blocks, block transforms, moves, indentation, and deletion semantics.
- We needed a design we could implement and defend end-to-end within project scope, including backend persistence and failure handling.

## What We Chose Instead

We adopted a block-level LWW-Map CRDT with HLC ordering.

This gave us:

- convergence without a central OT coordinator
- a smaller correctness surface
- a design that matches Notion-style block operations better than character-level transforms

## What This Tradeoff Means

We gave up some expressiveness compared with a richer sequence-oriented collaboration model, but gained a simpler and more believable walking skeleton.

# Rubric Strategy

Source: [Capstone Rubric](https://canvas.ubc.ca/courses/175895/pages/capstone-rubric-how-to-read-it)

## 1. Depth vs Breadth

> At least one subsystem explored in depth. Conscious decisions about what *not* to explore.

**Our depth:** CRDT conflict resolution with HLC ordering, Redis CAS, and tombstone-based deletion.

**Explicitly out of scope:** Actual auth management (no real login/session system).

## 2. Control vs Realism

> Allow the system to behave in ways that were inconvenient or surprising, while still being understandable.

High-quality work shows:
- Some simplification or modeling
- Some encounter with messy, real behavior
- Awareness of what is *not* controlled

## 3. (Implied) Problem Decomposition

Break the system into well-scoped subsystems with clear interfaces.

## 4. Optimization vs Understanding

> Delay optimization until you understand the system — then explore at least one optimization or cost concern.

High-quality work shows:
- Awareness of performance, cost, or reliability tradeoffs
- At least one optimization attempt or cost model
- Reflection on what that attempt revealed

## 5. Narrative Coherence vs Epistemic Honesty

> Explain your work clearly *without* smoothing away uncertainty or contradiction.

High-quality work shows:
- A coherent explanation across artifacts
- Explicit acknowledgment of mistakes, uncertainty, or unresolved questions
- Clear separation between belief, evidence, and speculation

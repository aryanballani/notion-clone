# Design Iterations

This folder records earlier design directions the team considered during the project.

The goal is not to present these as mistakes. The goal is to show:

- what we explored at each stage
- why the idea looked attractive at the time
- why we ultimately did not keep it as the main path

These notes complement [../decisions.md](../decisions.md), which focuses on the final decisions we adopted.

## Included Iterations

- [01-operational-transform.md](01-operational-transform.md) — why we did not build around OT
- [02-single-database-vs-sharding.md](02-single-database-vs-sharding.md) — why we moved from a single DB slice to real shard routing
- [03-direct-node-entry-vs-alb.md](03-direct-node-entry-vs-alb.md) — why we replaced direct EC2 entrypoints with an ALB

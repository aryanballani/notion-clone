# AI Assistance Log

This file is a concise record of AI-assisted work used during the project. It is not intended to be a full transcript of every prompt or every generated line. It is a reasonable summary of where AI tools helped and where the team still made the final engineering decisions.

## Primary Use

AI assistance, including Claude-based help, was mainly used for:

- brainstorming architecture alternatives and tradeoffs
- drafting or tightening documentation
- generating implementation sketches for backend and frontend components
- helping debug specific issues faster by suggesting likely causes or smaller test cases
- cleaning up wording, structure, and explanations for submission materials

## Implementation Areas Where AI Helped

The most plausible AI-assisted implementation work included some combination of:

- Go handler and routing scaffolding
- WebSocket message-shape iteration
- React component scaffolding for editor blocks and sidebar flows
- state-management helpers and utility functions
- SQL/schema drafting and migration cleanup
- deployment and infrastructure checklists

These suggestions were used as starting points, not as automatically trusted answers. The code still needed to be adapted to fit the repository structure, naming, and actual behavior of the project.

## What AI Did Not Replace

AI did not replace:

- choosing the final system boundaries
- deciding which tradeoffs were acceptable for the course project
- integrating pieces across the frontend, backend, and docs
- checking whether an answer matched the actual codebase
- final responsibility for bugs, omissions, or unsupported claims

## Notes on Reliability

The team treated AI output as fallible. In practice, the useful pattern was:

1. ask for a sketch, explanation, or debugging lead
2. compare it against the actual code and project goals
3. keep, modify, or discard it

That approach was helpful for speed, but it also meant AI suggestions occasionally had to be corrected when they were too generic, too optimistic, or mismatched with the code already in the repository.

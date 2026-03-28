# Resolution

Resolution is Team Raven's CPSC 416 distributed systems capstone: a real-time collaborative workspace with a block-based editor, a React/Vite frontend, and a Go backend that serves REST and WebSocket traffic.

The deployed application is here:

- http://resolution-web-alb-55495280.us-east-2.elb.amazonaws.com/

## Repository Layout

- `frontend/`: React client, editor UI, local store, WebSocket client, and block rendering
- `backend/`: Go server, routing, page persistence, WebSocket hub, and database access
- `docs/`: final submission narrative, design decisions, architecture notes, iterations, and deployment artifacts

## Project Summary

The main systems problem in this project is collaborative editing under concurrency. The design centers on a block-oriented data model, optimistic client updates, shard-aware backend routing, and HLC-based ordering to keep edits convergent and reject stale writes.

This is not a full Notion clone and does not pretend to be one. The project prioritizes a bounded but real distributed-systems slice: synchronization, routing, page/workspace state, and deployment on public infrastructure.

## Local Development

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Backend:

```bash
cd backend
go mod tidy
go run .
```

Backend environment variables currently documented in [backend/README.md](backend/README.md):

- `DATABASE_URL`
- `PORT` (optional, defaults to `8080`)

## Submission Guide

For the final submission, start with:

- [final_submission.md](final_submission.md)
- [docs/README.md](docs/README.md)
- [ai_logs.md](ai_logs.md)

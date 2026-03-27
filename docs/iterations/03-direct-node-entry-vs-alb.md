# Iteration 03: Direct EC2 Entry vs ALB

## Earlier Direction

Before the multi-node Phase 2 deployment was stabilized, the frontend was accessed directly through public EC2 instance IPs.

## Why It Was Attractive

- it was fast to stand up
- it made debugging individual nodes easier
- it avoided adding one more AWS component while the app was still changing quickly

## Why We Did Not Keep It

- direct IPs are brittle because instance replacement changes the public address
- users should not need to know which web node they are hitting
- a multi-web-node story is much cleaner when there is one shared entrypoint

## What We Chose Instead

We placed both web servers behind an AWS Application Load Balancer (ALB) and used the ALB DNS name as the main application entrypoint.

## What This Tradeoff Means

- the deployment story is cleaner and more realistic
- rolling updates are easier to explain
- WebSocket fan-out is still limited without Redis, so ALB solved routing and availability presentation, not full cross-node realtime consistency

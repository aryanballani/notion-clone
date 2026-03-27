# Deploy Checklist

Use this checklist before calling a deploy complete.

## Source Validation

- `frontend`: `npm run lint`
- `frontend`: `npm run build`
- `backend`: `go build ./...`

## Runtime Validation

Do not stop at local build output. Validate the live deployment.

- confirm the public entrypoint responds:
  - `curl -I http://resolution-web-alb-55495280.us-east-2.elb.amazonaws.com/`
- confirm the public API responds:
  - `curl http://resolution-web-alb-55495280.us-east-2.elb.amazonaws.com/v1/workspaces`
- confirm the live JS bundle is the expected one:
  - fetch `/`
  - read the referenced `/assets/index-*.js`
  - verify it does not contain stale hosts like old public IPs or `localhost`

## Rolling Update Rules

- only register new web nodes after their app process is healthy
- only remove old web nodes after:
  - the new nodes are `healthy` in the ALB target group
  - the ALB entrypoint returns the new asset hash
  - the ALB entrypoint returns a working API response

## UI Smoke Test

Run these checks against the public ALB URL.

- workspace list loads
- page list loads
- create page works
- delete page works
- empty page hint can be clicked to start typing
- basic typing and backspace behave normally

## Definition Of Done

A deploy is only done when the public URL is serving the expected bundle and the smoke-test flow passes.

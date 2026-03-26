# Backend Implementation Plan

## Context

Frontend WebSocket client is complete (`keisuke/websocket-client` branch). The frontend connects to:

```
ws://<host>/ws?workspace=<workspace_id>&page=<page_id>&userId=<user_id>
```

The backend needs to accept these connections, persist block operations to PostgreSQL, and broadcast them to other clients on the same page. This document is implementation-facing and inherits architectural constraints from `docs/high_level_design.md`.

---

## What the frontend expects

### 1. WebSocket endpoint

**URL:** `GET /ws?workspace=<uuid>&page=<uuid>&userId=<uuid>`

Upgrade to WebSocket. The `userId` query param identifies the connecting client.

### 2. On connect: send `init`

Fetch the page's block tree from DB and send:

```json
{
  "type": "init",
  "page": {
    "id": "page-uuid",
    "title": "Page Title",
    "blocks": [
      {
        "id": "block-uuid",
        "type": "text",
        "content": "Hello",
        "children": [],
        "properties": {}
      }
    ]
  },
  "users": [
    { "id": "user-uuid", "name": "User-a1b2", "color": "#e03e3e" }
  ]
}
```

Also broadcast `user:join` to other clients:

```json
{
  "type": "user:join",
  "user": { "id": "user-uuid", "name": "User-a1b2", "color": "#e03e3e" }
}
```

### 3. On message: persist + broadcast

When a client sends a message, the server should:
1. Parse the JSON
2. Validate the incoming HLC and workspace scope
3. Apply the operation to the DB only if it wins the HLC fencing check
4. Add `"userId": "<sender>"` to the message
5. Broadcast the augmented message to all **other** clients on the same page

### 4. On disconnect: broadcast `user:leave`

```json
{
  "type": "user:leave",
  "userId": "user-uuid"
}
```

---

## Message types the frontend sends

All defined in `frontend/src/types/messages.ts` (ClientMessage type).

| Type | Fields | DB operation |
|------|--------|-------------|
| `block:insert` | `afterId`, `block` | INSERT into blocks, set position after `afterId` |
| `block:update` | `blockId`, `content` | UPDATE blocks SET content WHERE block_id |
| `block:delete` | `blockId` | Tombstone block with `is_deleted = true` |
| `block:transform` | `blockId`, `blockType`, `properties` | UPDATE blocks SET type, properties WHERE block_id |
| `block:move` | `blockId`, `targetId`, `position` ("above"/"below") | UPDATE blocks SET position, parent_id |
| `block:indent` | `blockId` | UPDATE parent_id to previous sibling's id |
| `block:outdent` | `blockId` | UPDATE parent_id to grandparent |
| `block:merge` | `targetId`, `sourceId` | UPDATE target content += source content, DELETE source |
| `page:title` | `title` | UPDATE page title (blocks WHERE parent_id IS NULL?) |
| `presence:cursor` | `blockId`, `offset` | No DB — broadcast only |
| `presence:selection` | `blockId`, `start`, `end` | No DB — broadcast only |

---

## Architecture

### Phase 1: Walking Skeleton

```
Client A ── ALB ── EC2-1 ── Redis Pub/Sub ── EC2-2 ── Client B
                     │                          │
                     └──── PostgreSQL shard for workspace ───┘
```

This is the locked starting point. Even in the walking skeleton, the design assumes Redis-backed fan-out and HLC-based admission control rather than a purely in-memory hub.

#### Go packages

```
backend/
├── main.go              # Gin router setup, start server
├── handler/
│   └── ws.go            # WebSocket upgrade, read/write pump
├── hub/
│   └── hub.go           # Per-page client registry, broadcast
├── db/
│   ├── connect.go       # PostgreSQL connection pool
│   └── blocks.go        # Block CRUD queries
└── model/
    └── message.go       # Message structs (mirror frontend types)
```

#### Hub pattern (per page/workspace)

```go
type Hub struct {
    pageId     string
    clients    map[*Client]bool
    broadcast  chan []byte
    register   chan *Client
    unregister chan *Client
}

type Client struct {
    userId string
    name   string
    color  string
    conn   *websocket.Conn
    send   chan []byte
}
```

- One Hub per active page/workspace connection set (created on first connect, cleaned up when last client leaves)
- Hub.Run() is a goroutine with select on register/unregister/broadcast
- Broadcast sends to all clients except the sender

#### DB queries

**Get page blocks (recursive CTE):**
```sql
WITH RECURSIVE block_tree AS (
  SELECT *, 0 AS depth FROM blocks
  WHERE workspace_id = $1 AND parent_id IS NULL
  UNION ALL
  SELECT b.*, bt.depth + 1 FROM blocks b
  JOIN block_tree bt ON b.parent_id = bt.block_id
)
SELECT * FROM block_tree ORDER BY depth, position;
```

The Go code must reconstruct the flat rows into a nested `Block` tree (with `children` arrays) before sending `init`.

**Insert block:**
```sql
INSERT INTO blocks (block_id, workspace_id, parent_id, type, content, properties, position, hlc_token)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
```

Position: midpoint between `afterId`'s position and the next sibling's position (fractional indexing).

**Update block:**
```sql
UPDATE blocks SET content = $2, hlc_token = $3, updated_at = NOW()
WHERE block_id = $1 AND hlc_token < $3;
```

The `hlc_token < $3` is the LWW fencing — reject stale writes.

**Delete block (tombstone):**
```sql
UPDATE blocks
SET is_deleted = true, hlc_token = $2, updated_at = NOW()
WHERE block_id = $1 AND hlc_token < $2;
```

### Cross-server fan-out

```
Client A ── EC2-1 ──┐
                     ├── Redis Pub/Sub (channel per page)
Client B ── EC2-2 ──┘
                     └── PostgreSQL (sharded by hash(workspace_id) % num_shards)
```

- When an EC2 receives a client message, it PUBLISHes to Redis channel `page:<page_id>`
- All EC2s SUBSCRIBE to channels for their active pages
- On receiving from Redis, broadcast to local clients

#### Redis Lua script (atomic CAS)

```lua
-- KEYS[1] = block:<block_id>:hlc
-- ARGV[1] = incoming hlc_token
-- ARGV[2] = message JSON
local current = tonumber(redis.call('GET', KEYS[1]) or 0)
if tonumber(ARGV[1]) > current then
  redis.call('SET', KEYS[1], ARGV[1])
  return 1  -- accepted
else
  return 0  -- rejected (stale)
end
```

### Images (S3 + SQS + Lambda)

- `GET /api/upload-url?filename=<name>&type=<mime>` → returns presigned S3 PUT URL
- Client uploads directly to S3, then sends `block:insert` with type `image` and S3 URL as content
- Deletion: enqueue to SQS, Lambda cleans up S3 object

---

## Implementation priority

| Priority | Task | Blocked by |
|----------|------|------------|
| **P0** | Go server + WebSocket endpoint + Hub | Nothing |
| **P0** | PostgreSQL schema deployment (DDL from `docs/database_schema.md`) | EC2 + Postgres instance |
| **P0** | `init` message: fetch block tree, build nested JSON, send on connect | Schema |
| **P0** | Broadcast: receive client msg → add userId → Redis fan-out | Hub |
| **P1** | Block CRUD persistence (INSERT/UPDATE/TOMBSTONE with HLC fencing) | Schema |
| **P1** | `user:join` / `user:leave` broadcast | Hub |
| **P1** | Redis Pub/Sub + Lua CAS | Redis instance |
| **P2** | Sharding router (`hash(workspace_id) % num_shards`) | Multiple Postgres instances |
| **P3** | S3 presigned URL endpoint | S3 bucket |
| **P3** | SQS + Lambda for image cleanup | SQS + Lambda setup |

---

## Minimum viable backend (what to build first)

To get end-to-end collaboration working with the frontend:

1. **Single Go binary** with Gin
2. **WebSocket endpoint** at `/ws` with query params
3. **Hub per page** — register/unregister/broadcast
4. **On connect** → send hardcoded or DB-backed `init` message
5. **On message** → parse JSON, add `userId`, broadcast to others
6. **On disconnect** → broadcast `user:leave`

DB persistence can come second. The broadcast-only server is enough to demo real-time sync between two browser tabs.

---

## Environment

- **Go version:** 1.21+
- **Dependencies:** `gin-gonic/gin`, `gorilla/websocket`
- **PostgreSQL:** Schema in `docs/database_schema.md`
- **Port:** 8080 (frontend defaults to `ws://localhost:8080`)
- **CORS:** Allow frontend origin (Vite dev server on port 5173)

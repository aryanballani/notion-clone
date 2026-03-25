# REST API and User Flows

## REST Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/blocks/{id}` | `GET` | Retrieve a block's content and metadata |
| `/v1/blocks/{id}/children` | `GET` | Fetch all blocks nested inside this block (the "page" view) |
| `/v1/pages` | `POST` | Create a new page (root-level block) |
| `/v1/sync` | `WS` | WebSocket endpoint for real-time collaborative edits |

## Text Editing Flow

1. User types in a block
2. Client generates CRDT operation with local HLC
3. Client applies optimistically to local state
4. Operation sent via WebSocket to an EC2 instance
5. EC2 sends `PUBLISH` to Redis
6. All subscribers (other EC2 instances) receive update
7. Each EC2 broadcasts to its connected WebSocket clients

## Image Upload Flow

1. User triggers `/image` command, gets an image input box
2. Client requests a **presigned S3 URL** from the Go backend
3. Client uploads the image directly to S3 using the presigned URL
4. S3 returns the object URL
5. Client sends a WebSocket `block:insert` (type: `image`) with the S3 URL as content
6. Server persists the block and broadcasts to other clients

## Image Deletion Flow

1. User deletes an image block
2. Block is tombstoned in the database (not physically deleted)
3. Async cleanup: a delete request is sent to **SQS**
4. **Lambda** triggers on the SQS message and deletes the object from S3
5. Lambda notifies Redis Pub/Sub with an "Upload Complete" / cleanup event

## Load Testing

Planned tools for simulating 5000+ concurrent users:
- **AWS Distributed Load Testing** — launches a swarm of containers
- **Locust** — Python-based load testing framework

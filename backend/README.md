# Backend Server

## Environment

- `DATABASE_URL`: PostgreSQL connection string
- `PORT`: optional, defaults to `8080`

## Run

```bash
cd backend
go mod tidy
go run .
```

## Endpoints

- `GET /healthz`
- `GET /ws?workspace=<workspace_id>&page=<page_id>&userId=<user_id>`
- `GET /v1/workspaces/:workspaceID/pages`
- `GET /v1/workspaces/:workspaceID/pages/:pageID`

## Data model

This backend treats a page as a root block with:

- `type = 'page'`
- `parent_id IS NULL`
- `content = page title`

All page body blocks are stored as descendants of that page block.

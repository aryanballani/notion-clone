CREATE TYPE user_role AS ENUM ('admin', 'editor', 'viewer');

CREATE TABLE workspaces (
    workspace_id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE workspace_members (
    workspace_id UUID REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    role user_role DEFAULT 'viewer',
    PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE blocks (
    block_id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
    parent_id UUID REFERENCES blocks(block_id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    content TEXT,
    properties JSONB DEFAULT '{}'::jsonb,
    position DOUBLE PRECISION NOT NULL,
    hlc_token BIGINT NOT NULL,
    hlc_node TEXT NOT NULL DEFAULT '',
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_blocks_workspace_parent ON blocks (workspace_id, parent_id);
CREATE INDEX idx_blocks_position ON blocks (position ASC);

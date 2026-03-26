INSERT INTO workspaces (workspace_id, name)
VALUES ('11111111-1111-1111-1111-111111111111', 'My Workspace')
ON CONFLICT (workspace_id) DO NOTHING;

INSERT INTO blocks (
    block_id,
    workspace_id,
    parent_id,
    type,
    content,
    properties,
    position,
    hlc_token,
    hlc_node,
    is_deleted
)
VALUES
    (
        '22222222-2222-2222-2222-222222222222',
        '11111111-1111-1111-1111-111111111111',
        NULL,
        'page',
        'Welcome',
        '{}'::jsonb,
        1024,
        1,
        'seed',
        FALSE
    ),
    (
        '33333333-3333-3333-3333-333333333333',
        '11111111-1111-1111-1111-111111111111',
        '22222222-2222-2222-2222-222222222222',
        'text',
        'Welcome to Project Resolution.',
        '{}'::jsonb,
        1024,
        1,
        'seed',
        FALSE
    )
ON CONFLICT (block_id) DO NOTHING;

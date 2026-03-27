package db

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"sort"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"raven/backend/model"
)

var (
	ErrNotFound   = errors.New("not found")
	ErrStaleWrite = errors.New("stale write")
)

type Store struct {
	pool *pgxpool.Pool
}

type PageSummary struct {
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type WorkspaceSummary struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	ShardIndex int    `json:"shardIndex,omitempty"`
}

type blockRecord struct {
	ID         string
	ParentID   *string
	Type       model.BlockType
	Content    string
	Properties []byte
	Position   float64
}

type blockNode struct {
	id         string
	blockType  model.BlockType
	content    string
	properties map[string]any
	position   float64
	children   []*blockNode
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

func (s *Store) ListWorkspaces(ctx context.Context) ([]WorkspaceSummary, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT workspace_id, name
		FROM workspaces
		ORDER BY created_at ASC, workspace_id ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var workspaces []WorkspaceSummary
	for rows.Next() {
		var workspace WorkspaceSummary
		if err := rows.Scan(&workspace.ID, &workspace.Name); err != nil {
			return nil, err
		}
		workspaces = append(workspaces, workspace)
	}
	return workspaces, rows.Err()
}

func (s *Store) ListPages(ctx context.Context, workspaceID string) ([]PageSummary, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT block_id, COALESCE(content, ''), updated_at
		FROM blocks
		WHERE workspace_id = $1
		  AND type = 'page'
		  AND parent_id IS NULL
		  AND is_deleted = FALSE
		ORDER BY updated_at DESC, position ASC
	`, workspaceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var pages []PageSummary
	for rows.Next() {
		var page PageSummary
		if err := rows.Scan(&page.ID, &page.Title, &page.UpdatedAt); err != nil {
			return nil, err
		}
		pages = append(pages, page)
	}
	return pages, rows.Err()
}

func (s *Store) GetPage(ctx context.Context, workspaceID, pageID string) (model.Page, error) {
	rows, err := s.pool.Query(ctx, `
		WITH RECURSIVE tree AS (
			SELECT block_id, parent_id, type, COALESCE(content, '') AS content, properties, position
			FROM blocks
			WHERE workspace_id = $1
			  AND block_id = $2
			  AND type = 'page'
			  AND is_deleted = FALSE
			UNION ALL
			SELECT b.block_id, b.parent_id, b.type, COALESCE(b.content, '') AS content, b.properties, b.position
			FROM blocks b
			JOIN tree t ON b.parent_id = t.block_id
			WHERE b.workspace_id = $1
			  AND b.is_deleted = FALSE
		)
		SELECT block_id, parent_id, type, content, properties, position
		FROM tree
	`, workspaceID, pageID)
	if err != nil {
		return model.Page{}, err
	}
	defer rows.Close()

	var records []blockRecord
	for rows.Next() {
		var record blockRecord
		if err := rows.Scan(&record.ID, &record.ParentID, &record.Type, &record.Content, &record.Properties, &record.Position); err != nil {
			return model.Page{}, err
		}
		records = append(records, record)
	}
	if err := rows.Err(); err != nil {
		return model.Page{}, err
	}

	nodes := map[string]*blockNode{}
	var root *blockNode
	for _, record := range records {
		properties := map[string]any{}
		if len(record.Properties) > 0 {
			if err := json.Unmarshal(record.Properties, &properties); err != nil {
				return model.Page{}, fmt.Errorf("decode block properties for %s: %w", record.ID, err)
			}
		}

		nodes[record.ID] = &blockNode{
			id:         record.ID,
			blockType:  record.Type,
			content:    record.Content,
			properties: properties,
			position:   record.Position,
		}
	}

	for _, record := range records {
		node := nodes[record.ID]
		if record.ID == pageID {
			root = node
			continue
		}
		if record.ParentID != nil {
			if parent, ok := nodes[*record.ParentID]; ok {
				parent.children = append(parent.children, node)
			}
		}
	}
	if root == nil {
		return model.Page{}, ErrNotFound
	}

	return model.Page{
		ID:     root.id,
		Title:  root.content,
		Blocks: toBlocks(root.children),
	}, nil
}

func (s *Store) CreatePage(ctx context.Context, workspaceID, pageID, firstBlockID, title string) (model.Page, error) {
	if title == "" {
		title = "Untitled"
	}

	position, err := s.getAppendPosition(ctx, workspaceID, nil)
	if err != nil {
		return model.Page{}, err
	}

	hlc := HLC{
		Token:  time.Now().UnixMilli() * hlcLogicalBase,
		NodeID: "rest",
	}

	page := model.Page{
		ID:    pageID,
		Title: title,
		Blocks: []model.Block{
			{
				ID:         firstBlockID,
				Type:       "text",
				Content:    "",
				Children:   []model.Block{},
				Properties: map[string]any{},
			},
		},
	}

	tx, err := s.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return model.Page{}, err
	}
	defer tx.Rollback(ctx)

	if err := s.insertPageTree(ctx, tx, workspaceID, page, position, hlc); err != nil {
		return model.Page{}, err
	}

	if err := tx.Commit(ctx); err != nil {
		return model.Page{}, err
	}

	return page, nil
}

func (s *Store) CreateWorkspace(ctx context.Context, workspaceID, name, pageID, firstBlockID string) (WorkspaceSummary, model.Page, error) {
	if name == "" {
		name = "Untitled Workspace"
	}

	page := model.Page{
		ID:    pageID,
		Title: "Welcome",
		Blocks: []model.Block{
			{
				ID:         firstBlockID,
				Type:       "text",
				Content:    "",
				Children:   []model.Block{},
				Properties: map[string]any{},
			},
		},
	}

	hlc := HLC{
		Token:  time.Now().UnixMilli() * hlcLogicalBase,
		NodeID: "rest",
	}

	tx, err := s.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return WorkspaceSummary{}, model.Page{}, err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `
		INSERT INTO workspaces (workspace_id, name)
		VALUES ($1, $2)
	`, workspaceID, name); err != nil {
		return WorkspaceSummary{}, model.Page{}, err
	}

	if err := s.insertPageTree(ctx, tx, workspaceID, page, 1024, hlc); err != nil {
		return WorkspaceSummary{}, model.Page{}, err
	}

	if err := tx.Commit(ctx); err != nil {
		return WorkspaceSummary{}, model.Page{}, err
	}

	return WorkspaceSummary{ID: workspaceID, Name: name}, page, nil
}

func (s *Store) RenameWorkspace(ctx context.Context, workspaceID, name string) error {
	tag, err := s.pool.Exec(ctx, `
		UPDATE workspaces
		SET name = $2
		WHERE workspace_id = $1
	`, workspaceID, name)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) DeleteWorkspace(ctx context.Context, workspaceID string) error {
	tag, err := s.pool.Exec(ctx, `
		DELETE FROM workspaces
		WHERE workspace_id = $1
	`, workspaceID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) DeletePage(ctx context.Context, workspaceID, pageID string) error {
	tag, err := s.pool.Exec(ctx, `
		WITH RECURSIVE tree AS (
			SELECT block_id
			FROM blocks
			WHERE workspace_id = $1
			  AND block_id = $2
			  AND type = 'page'
			  AND is_deleted = FALSE
			UNION ALL
			SELECT b.block_id
			FROM blocks b
			JOIN tree t ON b.parent_id = t.block_id
			WHERE b.workspace_id = $1
			  AND b.is_deleted = FALSE
		)
		UPDATE blocks
		SET is_deleted = TRUE,
		    updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id IN (SELECT block_id FROM tree)
		  AND is_deleted = FALSE
	`, workspaceID, pageID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) ApplyMessage(ctx context.Context, workspaceID, pageID string, raw []byte) error {
	var envelope model.MessageTypeEnvelope
	if err := json.Unmarshal(raw, &envelope); err != nil {
		return err
	}

	switch envelope.Type {
	case "block:insert":
		var msg model.BlockInsertMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.insertBlock(ctx, workspaceID, pageID, msg, hlc)
	case "block:update":
		var msg model.BlockUpdateMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.updateBlock(ctx, workspaceID, pageID, msg, hlc)
	case "block:delete":
		var msg model.BlockDeleteMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.deleteBlock(ctx, workspaceID, pageID, msg, hlc)
	case "block:transform":
		var msg model.BlockTransformMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.transformBlock(ctx, workspaceID, pageID, msg, hlc)
	case "block:move":
		var msg model.BlockMoveMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.moveBlock(ctx, workspaceID, pageID, msg, hlc)
	case "block:indent":
		var msg model.BlockIndentMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.indentBlock(ctx, workspaceID, pageID, msg, hlc)
	case "block:outdent":
		var msg model.BlockOutdentMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.outdentBlock(ctx, workspaceID, pageID, msg, hlc)
	case "block:merge":
		var msg model.BlockMergeMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.mergeBlock(ctx, workspaceID, pageID, msg, hlc)
	case "page:title":
		var msg model.PageTitleMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			return err
		}
		hlc, err := ParseHLC(msg.HLC)
		if err != nil {
			return err
		}
		return s.updatePageTitle(ctx, workspaceID, pageID, msg, hlc)
	case "presence:cursor", "presence:selection":
		return nil
	default:
		return fmt.Errorf("unsupported message type %q", envelope.Type)
	}
}

func (s *Store) insertBlock(ctx context.Context, workspaceID, pageID string, msg model.BlockInsertMessage, hlc HLC) error {
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.After); err != nil {
		return err
	}

	after, err := s.getBlockRecord(ctx, workspaceID, msg.After)
	if err != nil {
		return err
	}
	nextPos, err := s.getNextSiblingPosition(ctx, workspaceID, after.ParentID, after.Position, nil)
	if err != nil {
		return err
	}
	position := midpoint(after.Position, nextPos)

	tx, err := s.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if err := s.insertBlockRecursive(ctx, tx, workspaceID, after.ParentID, position, msg.Block, hlc); err != nil {
		if isUniqueViolation(err) {
			return ErrStaleWrite
		}
		return err
	}

	return tx.Commit(ctx)
}

func (s *Store) updateBlock(ctx context.Context, workspaceID, pageID string, msg model.BlockUpdateMessage, hlc HLC) error {
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.BlockID); err != nil {
		return err
	}
	tag, err := s.pool.Exec(ctx, `
		UPDATE blocks
		SET content = $2, hlc_token = $3, hlc_node = $4, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id = $5
		  AND is_deleted = FALSE
		  AND (hlc_token < $3 OR (hlc_token = $3 AND hlc_node < $4))
	`, workspaceID, msg.Content, hlc.Token, hlc.NodeID, msg.BlockID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStaleWrite
	}
	return nil
}

func (s *Store) deleteBlock(ctx context.Context, workspaceID, pageID string, msg model.BlockDeleteMessage, hlc HLC) error {
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.BlockID); err != nil {
		return err
	}
	if msg.BlockID == pageID {
		return ErrStaleWrite
	}

	tx, err := s.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	tag, err := tx.Exec(ctx, `
		UPDATE blocks
		SET is_deleted = TRUE, hlc_token = $3, hlc_node = $4, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id = $2
		  AND is_deleted = FALSE
		  AND (hlc_token < $3 OR (hlc_token = $3 AND hlc_node < $4))
	`, workspaceID, msg.BlockID, hlc.Token, hlc.NodeID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStaleWrite
	}

	if _, err := tx.Exec(ctx, `
		WITH RECURSIVE descendants AS (
			SELECT block_id
			FROM blocks
			WHERE workspace_id = $1 AND block_id = $2
			UNION ALL
			SELECT b.block_id
			FROM blocks b
			JOIN descendants d ON b.parent_id = d.block_id
			WHERE b.workspace_id = $1
		)
		UPDATE blocks
		SET is_deleted = TRUE, hlc_token = $3, hlc_node = $4, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id IN (SELECT block_id FROM descendants)
		  AND block_id <> $5
	`, workspaceID, msg.BlockID, hlc.Token, hlc.NodeID, pageID); err != nil {
		return err
	}

	return tx.Commit(ctx)
}

func (s *Store) transformBlock(ctx context.Context, workspaceID, pageID string, msg model.BlockTransformMessage, hlc HLC) error {
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.BlockID); err != nil {
		return err
	}
	properties, err := json.Marshal(msg.Properties)
	if err != nil {
		return err
	}
	tag, err := s.pool.Exec(ctx, `
		UPDATE blocks
		SET type = $2, properties = $3::jsonb, hlc_token = $4, hlc_node = $5, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id = $6
		  AND is_deleted = FALSE
		  AND (hlc_token < $4 OR (hlc_token = $4 AND hlc_node < $5))
	`, workspaceID, msg.BlockType, properties, hlc.Token, hlc.NodeID, msg.BlockID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStaleWrite
	}
	return nil
}

func (s *Store) moveBlock(ctx context.Context, workspaceID, pageID string, msg model.BlockMoveMessage, hlc HLC) error {
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.BlockID); err != nil {
		return err
	}
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.TargetID); err != nil {
		return err
	}
	if err := s.ensureNotDescendant(ctx, workspaceID, msg.BlockID, msg.TargetID); err != nil {
		return err
	}

	target, err := s.getBlockRecord(ctx, workspaceID, msg.TargetID)
	if err != nil {
		return err
	}
	if _, err := s.getBlockRecord(ctx, workspaceID, msg.BlockID); err != nil {
		return err
	}

	var prev *float64
	var next *float64
	switch msg.Position {
	case "above":
		prev, err = s.getPreviousSiblingPosition(ctx, workspaceID, target.ParentID, target.Position, &msg.BlockID)
		if err != nil {
			return err
		}
		next = &target.Position
	case "below":
		prev = &target.Position
		next, err = s.getNextSiblingPosition(ctx, workspaceID, target.ParentID, target.Position, &msg.BlockID)
		if err != nil {
			return err
		}
	default:
		return fmt.Errorf("invalid move position %q", msg.Position)
	}

	tag, err := s.pool.Exec(ctx, `
		UPDATE blocks
		SET parent_id = $2, position = $3, hlc_token = $4, hlc_node = $5, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id = $6
		  AND is_deleted = FALSE
		  AND (hlc_token < $4 OR (hlc_token = $4 AND hlc_node < $5))
	`, workspaceID, nullableString(target.ParentID), midpointPtr(prev, next), hlc.Token, hlc.NodeID, msg.BlockID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStaleWrite
	}
	return nil
}

func (s *Store) indentBlock(ctx context.Context, workspaceID, pageID string, msg model.BlockIndentMessage, hlc HLC) error {
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.BlockID); err != nil {
		return err
	}
	current, err := s.getBlockRecord(ctx, workspaceID, msg.BlockID)
	if err != nil {
		return err
	}
	prevSibling, err := s.getPreviousSibling(ctx, workspaceID, current.ParentID, current.Position)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return nil
		}
		return err
	}
	position, err := s.getAppendPosition(ctx, workspaceID, &prevSibling.ID)
	if err != nil {
		return err
	}
	tag, err := s.pool.Exec(ctx, `
		UPDATE blocks
		SET parent_id = $2, position = $3, hlc_token = $4, hlc_node = $5, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id = $6
		  AND is_deleted = FALSE
		  AND (hlc_token < $4 OR (hlc_token = $4 AND hlc_node < $5))
	`, workspaceID, prevSibling.ID, position, hlc.Token, hlc.NodeID, msg.BlockID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStaleWrite
	}
	return nil
}

func (s *Store) outdentBlock(ctx context.Context, workspaceID, pageID string, msg model.BlockOutdentMessage, hlc HLC) error {
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.BlockID); err != nil {
		return err
	}
	current, err := s.getBlockRecord(ctx, workspaceID, msg.BlockID)
	if err != nil {
		return err
	}
	if current.ParentID == nil || *current.ParentID == pageID {
		return nil
	}
	parent, err := s.getBlockRecord(ctx, workspaceID, *current.ParentID)
	if err != nil {
		return err
	}
	nextPos, err := s.getNextSiblingPosition(ctx, workspaceID, parent.ParentID, parent.Position, nil)
	if err != nil {
		return err
	}
	tag, err := s.pool.Exec(ctx, `
		UPDATE blocks
		SET parent_id = $2, position = $3, hlc_token = $4, hlc_node = $5, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id = $6
		  AND is_deleted = FALSE
		  AND (hlc_token < $4 OR (hlc_token = $4 AND hlc_node < $5))
	`, workspaceID, nullableString(parent.ParentID), midpoint(parent.Position, nextPos), hlc.Token, hlc.NodeID, msg.BlockID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStaleWrite
	}
	return nil
}

func (s *Store) mergeBlock(ctx context.Context, workspaceID, pageID string, msg model.BlockMergeMessage, hlc HLC) error {
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.TargetID); err != nil {
		return err
	}
	if err := s.ensureBlockInPage(ctx, workspaceID, pageID, msg.SourceID); err != nil {
		return err
	}

	target, err := s.getBlockRecord(ctx, workspaceID, msg.TargetID)
	if err != nil {
		return err
	}
	source, err := s.getBlockRecord(ctx, workspaceID, msg.SourceID)
	if err != nil {
		return err
	}

	tx, err := s.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	tag, err := tx.Exec(ctx, `
		UPDATE blocks
		SET content = $2, hlc_token = $3, hlc_node = $4, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id = $5
		  AND is_deleted = FALSE
		  AND (hlc_token < $3 OR (hlc_token = $3 AND hlc_node < $4))
	`, workspaceID, target.Content+source.Content, hlc.Token, hlc.NodeID, msg.TargetID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStaleWrite
	}

	if _, err := tx.Exec(ctx, `
		WITH RECURSIVE descendants AS (
			SELECT block_id
			FROM blocks
			WHERE workspace_id = $1 AND block_id = $2
			UNION ALL
			SELECT b.block_id
			FROM blocks b
			JOIN descendants d ON b.parent_id = d.block_id
			WHERE b.workspace_id = $1
		)
		UPDATE blocks
		SET is_deleted = TRUE, hlc_token = $3, hlc_node = $4, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id IN (SELECT block_id FROM descendants)
		  AND block_id <> $5
	`, workspaceID, msg.SourceID, hlc.Token, hlc.NodeID, pageID); err != nil {
		return err
	}

	return tx.Commit(ctx)
}

func (s *Store) updatePageTitle(ctx context.Context, workspaceID, pageID string, msg model.PageTitleMessage, hlc HLC) error {
	tag, err := s.pool.Exec(ctx, `
		UPDATE blocks
		SET content = $2, hlc_token = $3, hlc_node = $4, updated_at = NOW()
		WHERE workspace_id = $1
		  AND block_id = $5
		  AND type = 'page'
		  AND is_deleted = FALSE
		  AND (hlc_token < $3 OR (hlc_token = $3 AND hlc_node < $4))
	`, workspaceID, msg.Title, hlc.Token, hlc.NodeID, pageID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStaleWrite
	}
	return nil
}

func (s *Store) insertBlockRecursive(ctx context.Context, tx pgx.Tx, workspaceID string, parentID *string, position float64, block model.Block, hlc HLC) error {
	properties, err := json.Marshal(block.Properties)
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO blocks (block_id, workspace_id, parent_id, type, content, properties, position, hlc_token, hlc_node, is_deleted)
		VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, FALSE)
	`, block.ID, workspaceID, nullableString(parentID), block.Type, block.Content, properties, position, hlc.Token, hlc.NodeID); err != nil {
		return err
	}

	for index, child := range block.Children {
		childPosition := float64(index+1) * 1024
		if err := s.insertBlockRecursive(ctx, tx, workspaceID, &block.ID, childPosition, child, hlc); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) insertPageTree(ctx context.Context, tx pgx.Tx, workspaceID string, page model.Page, position float64, hlc HLC) error {
	root := model.Block{
		ID:         page.ID,
		Type:       "page",
		Content:    page.Title,
		Children:   page.Blocks,
		Properties: map[string]any{},
	}
	return s.insertBlockRecursive(ctx, tx, workspaceID, nil, position, root, hlc)
}

func (s *Store) getBlockRecord(ctx context.Context, workspaceID, blockID string) (blockRecord, error) {
	var record blockRecord
	err := s.pool.QueryRow(ctx, `
		SELECT block_id, parent_id, type, COALESCE(content, ''), properties, position
		FROM blocks
		WHERE workspace_id = $1
		  AND block_id = $2
		  AND is_deleted = FALSE
	`, workspaceID, blockID).Scan(
		&record.ID,
		&record.ParentID,
		&record.Type,
		&record.Content,
		&record.Properties,
		&record.Position,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return blockRecord{}, ErrNotFound
	}
	return record, err
}

func (s *Store) ensureBlockInPage(ctx context.Context, workspaceID, pageID, blockID string) error {
	var ok bool
	err := s.pool.QueryRow(ctx, `
		WITH RECURSIVE ancestors AS (
			SELECT block_id, parent_id
			FROM blocks
			WHERE workspace_id = $1
			  AND block_id = $2
			  AND is_deleted = FALSE
			UNION ALL
			SELECT b.block_id, b.parent_id
			FROM blocks b
			JOIN ancestors a ON a.parent_id = b.block_id
			WHERE b.workspace_id = $1
			  AND b.is_deleted = FALSE
		)
		SELECT EXISTS(SELECT 1 FROM ancestors WHERE block_id = $3)
	`, workspaceID, blockID, pageID).Scan(&ok)
	if err != nil {
		return err
	}
	if !ok {
		return ErrNotFound
	}
	return nil
}

func (s *Store) ensureNotDescendant(ctx context.Context, workspaceID, blockID, targetID string) error {
	var isDescendant bool
	err := s.pool.QueryRow(ctx, `
		WITH RECURSIVE ancestors AS (
			SELECT block_id, parent_id
			FROM blocks
			WHERE workspace_id = $1
			  AND block_id = $2
			  AND is_deleted = FALSE
			UNION ALL
			SELECT b.block_id, b.parent_id
			FROM blocks b
			JOIN ancestors a ON a.parent_id = b.block_id
			WHERE b.workspace_id = $1
			  AND b.is_deleted = FALSE
		)
		SELECT EXISTS(SELECT 1 FROM ancestors WHERE block_id = $3)
	`, workspaceID, targetID, blockID).Scan(&isDescendant)
	if err != nil {
		return err
	}
	if isDescendant {
		return fmt.Errorf("cannot move block into its own descendant")
	}
	return nil
}

func (s *Store) getPreviousSibling(ctx context.Context, workspaceID string, parentID *string, position float64) (blockRecord, error) {
	var record blockRecord
	err := s.pool.QueryRow(ctx, `
		SELECT block_id, parent_id, type, COALESCE(content, ''), properties, position
		FROM blocks
		WHERE workspace_id = $1
		  AND parent_id IS NOT DISTINCT FROM $2
		  AND position < $3
		  AND is_deleted = FALSE
		ORDER BY position DESC
		LIMIT 1
	`, workspaceID, nullableString(parentID), position).Scan(
		&record.ID,
		&record.ParentID,
		&record.Type,
		&record.Content,
		&record.Properties,
		&record.Position,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return blockRecord{}, ErrNotFound
	}
	return record, err
}

func (s *Store) getPreviousSiblingPosition(ctx context.Context, workspaceID string, parentID *string, position float64, excludeID *string) (*float64, error) {
	var value float64
	err := s.pool.QueryRow(ctx, `
		SELECT position
		FROM blocks
		WHERE workspace_id = $1
		  AND parent_id IS NOT DISTINCT FROM $2
		  AND position < $3
		  AND is_deleted = FALSE
		  AND ($4::uuid IS NULL OR block_id <> $4::uuid)
		ORDER BY position DESC
		LIMIT 1
	`, workspaceID, nullableString(parentID), position, nullableString(excludeID)).Scan(&value)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &value, nil
}

func (s *Store) getNextSiblingPosition(ctx context.Context, workspaceID string, parentID *string, position float64, excludeID *string) (*float64, error) {
	var value float64
	err := s.pool.QueryRow(ctx, `
		SELECT position
		FROM blocks
		WHERE workspace_id = $1
		  AND parent_id IS NOT DISTINCT FROM $2
		  AND position > $3
		  AND is_deleted = FALSE
		  AND ($4::uuid IS NULL OR block_id <> $4::uuid)
		ORDER BY position ASC
		LIMIT 1
	`, workspaceID, nullableString(parentID), position, nullableString(excludeID)).Scan(&value)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &value, nil
}

func (s *Store) getAppendPosition(ctx context.Context, workspaceID string, parentID *string) (float64, error) {
	var last float64
	err := s.pool.QueryRow(ctx, `
		SELECT position
		FROM blocks
		WHERE workspace_id = $1
		  AND parent_id IS NOT DISTINCT FROM $2
		  AND is_deleted = FALSE
		ORDER BY position DESC
		LIMIT 1
	`, workspaceID, nullableString(parentID)).Scan(&last)
	if errors.Is(err, pgx.ErrNoRows) {
		return 1024, nil
	}
	if err != nil {
		return 0, err
	}
	return midpointPtr(&last, nil), nil
}

func toBlocks(nodes []*blockNode) []model.Block {
	sort.Slice(nodes, func(i, j int) bool {
		return nodes[i].position < nodes[j].position
	})

	blocks := make([]model.Block, 0, len(nodes))
	for _, node := range nodes {
		blocks = append(blocks, model.Block{
			ID:         node.id,
			Type:       node.blockType,
			Content:    node.content,
			Properties: node.properties,
			Children:   toBlocks(node.children),
		})
	}
	return blocks
}

func midpoint(prev float64, next *float64) float64 {
	return midpointPtr(&prev, next)
}

func midpointPtr(prev, next *float64) float64 {
	switch {
	case prev == nil && next == nil:
		return 1024
	case prev == nil:
		return *next / 2
	case next == nil:
		return *prev + 1024
	default:
		candidate := (*prev + *next) / 2
		if math.Abs(candidate-*prev) < 1e-9 || math.Abs(candidate-*next) < 1e-9 {
			return *prev + 0.0001
		}
		return candidate
	}
}

func nullableString(value *string) any {
	if value == nil {
		return nil
	}
	return *value
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

package db

import (
	"context"
	"fmt"
	"hash/crc32"
	"sort"

	"github.com/google/uuid"
)

type ShardRouter struct {
	stores []*Store
}

func NewShardRouter(stores []*Store) (*ShardRouter, error) {
	if len(stores) == 0 {
		return nil, fmt.Errorf("at least one shard store is required")
	}
	return &ShardRouter{stores: stores}, nil
}

func (r *ShardRouter) NumShards() int {
	return len(r.stores)
}

func (r *ShardRouter) ShardIndexForWorkspace(workspaceID string) (int, error) {
	if len(r.stores) == 1 {
		return 0, nil
	}

	parsed, err := uuid.Parse(workspaceID)
	if err != nil {
		return 0, fmt.Errorf("invalid workspace id: %w", err)
	}

	return int(crc32.ChecksumIEEE(parsed[:]) % uint32(len(r.stores))), nil
}

func (r *ShardRouter) StoreForWorkspace(workspaceID string) (*Store, error) {
	index, err := r.ShardIndexForWorkspace(workspaceID)
	if err != nil {
		return nil, err
	}
	return r.stores[index], nil
}

func (r *ShardRouter) ListWorkspaces(ctx context.Context) ([]WorkspaceSummary, error) {
	workspaces := make([]WorkspaceSummary, 0)
	for _, store := range r.stores {
		shardWorkspaces, err := store.ListWorkspaces(ctx)
		if err != nil {
			return nil, err
		}
		for index := range shardWorkspaces {
			shardIndex, err := r.ShardIndexForWorkspace(shardWorkspaces[index].ID)
			if err != nil {
				return nil, err
			}
			shardWorkspaces[index].ShardIndex = shardIndex
		}
		workspaces = append(workspaces, shardWorkspaces...)
	}

	sort.Slice(workspaces, func(i, j int) bool {
		if workspaces[i].Name == workspaces[j].Name {
			return workspaces[i].ID < workspaces[j].ID
		}
		return workspaces[i].Name < workspaces[j].Name
	})

	return workspaces, nil
}

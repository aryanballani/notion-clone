package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"

	"raven/backend/db"
	"raven/backend/handler"
	"raven/backend/hub"
)

func main() {
	port := getenv("PORT", "8080")

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	pools, err := initPools(ctx)
	if err != nil {
		log.Fatalf("connect databases: %v", err)
	}
	defer closePools(pools)

	stores := make([]*db.Store, 0, len(pools))
	for _, pool := range pools {
		stores = append(stores, db.NewStore(pool))
	}

	shardRouter, err := db.NewShardRouter(stores)
	if err != nil {
		log.Fatalf("init shard router: %v", err)
	}

	hubManager := hub.NewManager()

	router := gin.Default()
	router.GET("/healthz", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok", "shards": shardRouter.NumShards()})
	})

	handler.RegisterRoutes(router, shardRouter, hubManager)

	if err := router.Run(":" + port); err != nil {
		log.Fatalf("run server: %v", err)
	}
}

func getenv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func initPools(ctx context.Context) ([]*pgxpool.Pool, error) {
	shardURLs := []string{
		os.Getenv("DATABASE_URL_SHARD0"),
		os.Getenv("DATABASE_URL_SHARD1"),
	}

	pools := make([]*pgxpool.Pool, 0, len(shardURLs))
	for index, databaseURL := range shardURLs {
		if databaseURL == "" {
			continue
		}
		pool, err := db.NewPool(ctx, databaseURL)
		if err != nil {
			closePools(pools)
			return nil, fmt.Errorf("connect shard %d: %w", index, err)
		}
		pools = append(pools, pool)
	}

	if len(pools) == 0 {
		databaseURL := os.Getenv("DATABASE_URL")
		if databaseURL == "" {
			return nil, fmt.Errorf("DATABASE_URL or DATABASE_URL_SHARD{0,1} is required")
		}

		pool, err := db.NewPool(ctx, databaseURL)
		if err != nil {
			return nil, err
		}
		return []*pgxpool.Pool{pool}, nil
	}

	return pools, nil
}

func closePools(pools []*pgxpool.Pool) {
	for _, pool := range pools {
		pool.Close()
	}
}

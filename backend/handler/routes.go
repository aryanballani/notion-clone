package handler

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"

	"raven/backend/db"
	"raven/backend/hub"
	"raven/backend/model"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10
	maxMessageSize = 1 << 20
)

type Handler struct {
	router   *db.ShardRouter
	hubMgr   *hub.Manager
	upgrader websocket.Upgrader
}

type createPageRequest struct {
	Title string `json:"title"`
}

type createWorkspaceRequest struct {
	Name string `json:"name"`
}

type renameWorkspaceRequest struct {
	Name string `json:"name"`
}

func RegisterRoutes(router *gin.Engine, shardRouter *db.ShardRouter, hubMgr *hub.Manager) {
	h := &Handler{
		router: shardRouter,
		hubMgr: hubMgr,
		upgrader: websocket.Upgrader{
			ReadBufferSize:  1024,
			WriteBufferSize: 1024,
			CheckOrigin: func(r *http.Request) bool {
				return true
			},
		},
	}

	v1 := router.Group("/v1")
	v1.GET("/workspaces", h.listWorkspaces)
	v1.POST("/workspaces", h.createWorkspace)
	v1.PATCH("/workspaces/:workspaceID", h.renameWorkspace)
	v1.DELETE("/workspaces/:workspaceID", h.deleteWorkspace)
	v1.GET("/workspaces/:workspaceID/pages", h.listPages)
	v1.GET("/workspaces/:workspaceID/pages/:pageID", h.getPage)
	v1.POST("/workspaces/:workspaceID/pages", h.createPage)
	v1.DELETE("/workspaces/:workspaceID/pages/:pageID", h.deletePage)

	router.GET("/ws", h.serveWS)
}

func (h *Handler) listPages(c *gin.Context) {
	store, err := h.router.StoreForWorkspace(c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid workspace id"})
		return
	}

	pages, err := store.ListPages(c.Request.Context(), c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"pages": pages})
}

func (h *Handler) listWorkspaces(c *gin.Context) {
	workspaces, err := h.router.ListWorkspaces(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"workspaces": workspaces})
}

func (h *Handler) getPage(c *gin.Context) {
	store, err := h.router.StoreForWorkspace(c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid workspace id"})
		return
	}

	page, err := store.GetPage(c.Request.Context(), c.Param("workspaceID"), c.Param("pageID"))
	if err != nil {
		if errors.Is(err, db.ErrNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "page not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"page": page})
}

func (h *Handler) createPage(c *gin.Context) {
	var req createPageRequest
	if err := c.ShouldBindJSON(&req); err != nil && !errors.Is(err, io.EOF) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}

	store, err := h.router.StoreForWorkspace(c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid workspace id"})
		return
	}

	page, err := store.CreatePage(
		c.Request.Context(),
		c.Param("workspaceID"),
		uuid.NewString(),
		uuid.NewString(),
		req.Title,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"page": page})
}

func (h *Handler) deletePage(c *gin.Context) {
	store, err := h.router.StoreForWorkspace(c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid workspace id"})
		return
	}

	if err := store.DeletePage(c.Request.Context(), c.Param("workspaceID"), c.Param("pageID")); err != nil {
		if errors.Is(err, db.ErrNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "page not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *Handler) createWorkspace(c *gin.Context) {
	var req createWorkspaceRequest
	if err := c.ShouldBindJSON(&req); err != nil && !errors.Is(err, io.EOF) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}

	workspaceID := uuid.NewString()
	store, err := h.router.StoreForWorkspace(workspaceID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	workspace, page, err := store.CreateWorkspace(
		c.Request.Context(),
		workspaceID,
		req.Name,
		uuid.NewString(),
		uuid.NewString(),
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	shardIndex, err := h.router.ShardIndexForWorkspace(workspaceID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	workspace.ShardIndex = shardIndex
	c.JSON(http.StatusCreated, gin.H{"workspace": workspace, "page": page})
}

func (h *Handler) renameWorkspace(c *gin.Context) {
	var req renameWorkspaceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}
	if req.Name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name is required"})
		return
	}
	store, err := h.router.StoreForWorkspace(c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid workspace id"})
		return
	}

	if err := store.RenameWorkspace(c.Request.Context(), c.Param("workspaceID"), req.Name); err != nil {
		if errors.Is(err, db.ErrNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "workspace not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"workspace": gin.H{"id": c.Param("workspaceID"), "name": req.Name}})
}

func (h *Handler) deleteWorkspace(c *gin.Context) {
	store, err := h.router.StoreForWorkspace(c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid workspace id"})
		return
	}

	if err := store.DeleteWorkspace(c.Request.Context(), c.Param("workspaceID")); err != nil {
		if errors.Is(err, db.ErrNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "workspace not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) serveWS(c *gin.Context) {
	workspaceID := c.Query("workspace")
	pageID := c.Query("page")
	userID := c.DefaultQuery("userId", uuid.NewString())
	if workspaceID == "" || pageID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "workspace and page are required"})
		return
	}

	store, err := h.router.StoreForWorkspace(workspaceID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid workspace id"})
		return
	}

	page, err := store.GetPage(c.Request.Context(), workspaceID, pageID)
	if err != nil {
		if errors.Is(err, db.ErrNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "page not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	conn, err := h.upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Printf("upgrade websocket: %v", err)
		return
	}

	pageHub := h.hubMgr.Get(pageID)
	client := &hub.Client{
		User: buildRemoteUser(userID),
		Send: make(chan []byte, 256),
	}

	pageHub.Register(client)

	initPayload, err := jsonMessage(model.InitMessage{
		Type:  "init",
		Page:  page,
		Users: pageHub.SnapshotUsers(),
	})
	if err != nil {
		_ = conn.Close()
		pageHub.Unregister(client)
		return
	}
	client.Send <- initPayload

	go h.writePump(conn, client)

	if err := pageHub.BroadcastJSON(client, model.UserJoinMessage{
		Type: "user:join",
		User: client.User,
	}); err != nil {
		log.Printf("broadcast join: %v", err)
	}

	h.readPump(conn, pageHub, client, store, workspaceID, pageID)
}

func (h *Handler) readPump(conn *websocket.Conn, pageHub *hub.Hub, client *hub.Client, store *db.Store, workspaceID, pageID string) {
	defer func() {
		_ = pageHub.BroadcastJSON(client, model.UserLeaveMessage{
			Type:   "user:leave",
			UserID: client.User.ID,
		})
		pageHub.Unregister(client)
		_ = conn.Close()
	}()

	conn.SetReadLimit(maxMessageSize)
	_ = conn.SetReadDeadline(time.Now().Add(pongWait))
	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		_, raw, err := conn.ReadMessage()
		if err != nil {
			break
		}

		if err := store.ApplyMessage(context.Background(), workspaceID, pageID, raw); err != nil {
			if errors.Is(err, db.ErrStaleWrite) {
				page, pageErr := store.GetPage(context.Background(), workspaceID, pageID)
				if pageErr != nil {
					log.Printf("reload page after stale write: %v", pageErr)
					continue
				}
				rejectPayload, rejectErr := jsonMessage(model.RejectMessage{
					Type:   "reject",
					Reason: "stale_hlc",
					Page:   page,
				})
				if rejectErr != nil {
					log.Printf("marshal reject message: %v", rejectErr)
					continue
				}
				client.Send <- rejectPayload
				continue
			}
			log.Printf("apply ws message: %v", err)
			continue
		}

		payload, err := model.AddUserID(raw, client.User.ID)
		if err != nil {
			log.Printf("augment ws message: %v", err)
			continue
		}
		pageHub.Broadcast(client, payload)
	}
}

func (h *Handler) writePump(conn *websocket.Conn, client *hub.Client) {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		_ = conn.Close()
	}()

	for {
		select {
		case payload, ok := <-client.Send:
			_ = conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				_ = conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := conn.WriteMessage(websocket.TextMessage, payload); err != nil {
				return
			}
		case <-ticker.C:
			_ = conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func buildRemoteUser(userID string) model.RemoteUser {
	colors := []string{"#e53e3e", "#dd6b20", "#38a169", "#3182ce", "#805ad5", "#d53f8c"}
	sum := 0
	for _, ch := range userID {
		sum += int(ch)
	}
	return model.RemoteUser{
		ID:    userID,
		Name:  "User-" + shortID(userID),
		Color: colors[sum%len(colors)],
	}
}

func shortID(value string) string {
	if len(value) <= 4 {
		return value
	}
	return value[:4]
}

func jsonMessage(payload any) ([]byte, error) {
	return json.Marshal(payload)
}

package hub

import (
	"encoding/json"
	"sync"

	"raven/backend/model"
)

type outboundMessage struct {
	sender  *Client
	payload []byte
}

type Client struct {
	User model.RemoteUser
	Send chan []byte
}

type Hub struct {
	pageID     string
	clients    map[*Client]bool
	broadcast  chan outboundMessage
	register   chan *Client
	unregister chan *Client
	snapshot   chan chan []model.RemoteUser
	onEmpty    func(string)
}

func New(pageID string, onEmpty func(string)) *Hub {
	return &Hub{
		pageID:     pageID,
		clients:    make(map[*Client]bool),
		broadcast:  make(chan outboundMessage, 256),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		snapshot:   make(chan chan []model.RemoteUser),
		onEmpty:    onEmpty,
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.clients[client] = true
		case client := <-h.unregister:
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.Send)
			}
			if len(h.clients) == 0 {
				h.onEmpty(h.pageID)
				return
			}
		case message := <-h.broadcast:
			for client := range h.clients {
				if message.sender != nil && client == message.sender {
					continue
				}
				select {
				case client.Send <- message.payload:
				default:
					delete(h.clients, client)
					close(client.Send)
				}
			}
		case reply := <-h.snapshot:
			users := make([]model.RemoteUser, 0, len(h.clients))
			for client := range h.clients {
				users = append(users, client.User)
			}
			reply <- users
		}
	}
}

func (h *Hub) Register(client *Client) {
	h.register <- client
}

func (h *Hub) Unregister(client *Client) {
	h.unregister <- client
}

func (h *Hub) Broadcast(sender *Client, payload []byte) {
	h.broadcast <- outboundMessage{sender: sender, payload: payload}
}

func (h *Hub) SnapshotUsers() []model.RemoteUser {
	reply := make(chan []model.RemoteUser)
	h.snapshot <- reply
	return <-reply
}

func (h *Hub) BroadcastJSON(sender *Client, payload any) error {
	data, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	h.Broadcast(sender, data)
	return nil
}

type Manager struct {
	mu   sync.Mutex
	hubs map[string]*Hub
}

func NewManager() *Manager {
	return &Manager{hubs: make(map[string]*Hub)}
}

func (m *Manager) Get(pageID string) *Hub {
	m.mu.Lock()
	defer m.mu.Unlock()

	if existing, ok := m.hubs[pageID]; ok {
		return existing
	}

	h := New(pageID, m.remove)
	m.hubs[pageID] = h
	go h.Run()
	return h
}

func (m *Manager) remove(pageID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.hubs, pageID)
}

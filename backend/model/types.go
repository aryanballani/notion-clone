package model

import "encoding/json"

type BlockType string

type Block struct {
	ID         string         `json:"id"`
	Type       BlockType      `json:"type"`
	Content    string         `json:"content"`
	Children   []Block        `json:"children"`
	Properties map[string]any `json:"properties"`
}

type Page struct {
	ID     string  `json:"id"`
	Title  string  `json:"title"`
	Blocks []Block `json:"blocks"`
}

type RemoteUser struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Color string `json:"color"`
}

type InitMessage struct {
	Type  string       `json:"type"`
	Page  Page         `json:"page"`
	Users []RemoteUser `json:"users"`
}

type UserJoinMessage struct {
	Type string     `json:"type"`
	User RemoteUser `json:"user"`
}

type UserLeaveMessage struct {
	Type   string `json:"type"`
	UserID string `json:"userId"`
}

type MessageTypeEnvelope struct {
	Type string `json:"type"`
}

type MutatingMessage struct {
	HLC string `json:"hlc"`
}

type BlockInsertMessage struct {
	Type  string `json:"type"`
	After string `json:"afterId"`
	Block Block  `json:"block"`
	HLC   string `json:"hlc"`
}

type BlockUpdateMessage struct {
	Type    string `json:"type"`
	BlockID string `json:"blockId"`
	Content string `json:"content"`
	HLC     string `json:"hlc"`
}

type BlockDeleteMessage struct {
	Type    string `json:"type"`
	BlockID string `json:"blockId"`
	HLC     string `json:"hlc"`
}

type BlockTransformMessage struct {
	Type       string         `json:"type"`
	BlockID    string         `json:"blockId"`
	BlockType  BlockType      `json:"blockType"`
	Properties map[string]any `json:"properties"`
	HLC        string         `json:"hlc"`
}

type BlockMoveMessage struct {
	Type     string `json:"type"`
	BlockID  string `json:"blockId"`
	TargetID string `json:"targetId"`
	Position string `json:"position"`
	HLC      string `json:"hlc"`
}

type BlockIndentMessage struct {
	Type    string `json:"type"`
	BlockID string `json:"blockId"`
	HLC     string `json:"hlc"`
}

type BlockOutdentMessage struct {
	Type    string `json:"type"`
	BlockID string `json:"blockId"`
	HLC     string `json:"hlc"`
}

type BlockMergeMessage struct {
	Type     string `json:"type"`
	TargetID string `json:"targetId"`
	SourceID string `json:"sourceId"`
	HLC      string `json:"hlc"`
}

type PageTitleMessage struct {
	Type  string `json:"type"`
	Title string `json:"title"`
	HLC   string `json:"hlc"`
}

type PresenceCursorMessage struct {
	Type    string `json:"type"`
	BlockID string `json:"blockId"`
	Offset  int    `json:"offset"`
}

type PresenceSelectionMessage struct {
	Type    string `json:"type"`
	BlockID string `json:"blockId"`
	Start   int    `json:"start"`
	End     int    `json:"end"`
}

type RejectMessage struct {
	Type   string `json:"type"`
	Reason string `json:"reason"`
	Page   Page   `json:"page"`
}

func AddUserID(raw []byte, userID string) ([]byte, error) {
	var payload map[string]any
	if err := json.Unmarshal(raw, &payload); err != nil {
		return nil, err
	}
	payload["userId"] = userID
	return json.Marshal(payload)
}

package db

import (
	"fmt"
	"strconv"
	"strings"
)

const hlcLogicalBase int64 = 1_000_000

type HLC struct {
	Wire    string
	Token   int64
	NodeID  string
	Millis  int64
	Logical int64
}

func ParseHLC(raw string) (HLC, error) {
	parts := strings.Split(raw, ":")
	if len(parts) != 3 {
		return HLC{}, fmt.Errorf("invalid hlc format")
	}

	millis, err := strconv.ParseInt(parts[0], 10, 64)
	if err != nil || millis < 0 {
		return HLC{}, fmt.Errorf("invalid hlc physical time")
	}

	logical, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil || logical < 0 || logical >= hlcLogicalBase {
		return HLC{}, fmt.Errorf("invalid hlc logical counter")
	}

	nodeID := parts[2]
	if nodeID == "" {
		return HLC{}, fmt.Errorf("invalid hlc node id")
	}

	if millis > (1<<63-1-logical)/hlcLogicalBase {
		return HLC{}, fmt.Errorf("hlc overflow")
	}

	return HLC{
		Wire:    raw,
		Token:   millis*hlcLogicalBase + logical,
		NodeID:  nodeID,
		Millis:  millis,
		Logical: logical,
	}, nil
}

package server

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/javadroid/sqlcompass/internal/db"
)

type Store struct {
	filePath string
	mu       sync.Mutex
}

func NewStore() *Store {
	home, err := os.UserHomeDir()
	if err != nil {
		home = "."
	}
	dir := filepath.Join(home, ".sqlcompass")
	_ = os.MkdirAll(dir, 0755)

	return &Store{
		filePath: filepath.Join(dir, "sqlcompass_connections.json"),
	}
}

func (s *Store) GetConnections() []db.SavedConnection {
	s.mu.Lock()
	defer s.mu.Unlock()

	data, err := os.ReadFile(s.filePath)
	if err != nil {
		return []db.SavedConnection{}
	}

	var list []db.SavedConnection
	if err := json.Unmarshal(data, &list); err != nil {
		return []db.SavedConnection{}
	}

	// Deduplicate by normalized connection string
	seen := make(map[string]bool)
	deduped := make([]db.SavedConnection, 0, len(list))

	for _, item := range list {
		if strings.TrimSpace(item.ConnectionString) == "" {
			continue
		}
		norm := strings.ToLower(strings.TrimSpace(item.ConnectionString))
		if !seen[norm] {
			seen[norm] = true
			deduped = append(deduped, item)
		}
	}

	if len(deduped) != len(list) {
		if b, err := json.MarshalIndent(deduped, "", "  "); err == nil {
			_ = os.WriteFile(s.filePath, b, 0644)
		}
	}

	return deduped
}

func (s *Store) SaveConnection(conn db.SavedConnection) []db.SavedConnection {
	list := s.GetConnections()

	s.mu.Lock()
	defer s.mu.Unlock()

	normTarget := strings.ToLower(strings.TrimSpace(conn.ConnectionString))
	existingIndex := -1

	for idx, c := range list {
		if c.ID == conn.ID || (c.ConnectionString != "" && strings.ToLower(strings.TrimSpace(c.ConnectionString)) == normTarget) {
			existingIndex = idx
			break
		}
	}

	if conn.LastConnectedAt == "" {
		conn.LastConnectedAt = time.Now().UTC().Format(time.RFC3339)
	}

	if existingIndex >= 0 {
		existing := list[existingIndex]
		updated := conn
		updated.ID = existing.ID // keep stable ID
		if updated.Name == "" {
			updated.Name = existing.Name
		}
		if updated.Tag == "" {
			updated.Tag = existing.Tag
		}
		if updated.Color == "" {
			updated.Color = existing.Color
		}

		// Reorder to top
		newList := make([]db.SavedConnection, 0, len(list))
		newList = append(newList, updated)
		for idx, item := range list {
			if idx != existingIndex {
				newList = append(newList, item)
			}
		}
		list = newList
	} else {
		if conn.ID == "" {
			conn.ID = time.Now().Format("20060102150405")
		}
		list = append([]db.SavedConnection{conn}, list...)
	}

	if b, err := json.MarshalIndent(list, "", "  "); err == nil {
		_ = os.WriteFile(s.filePath, b, 0644)
	}

	return list
}

func (s *Store) DeleteConnection(id string) []db.SavedConnection {
	list := s.GetConnections()

	s.mu.Lock()
	defer s.mu.Unlock()

	newList := make([]db.SavedConnection, 0, len(list))
	for _, c := range list {
		if c.ID != id {
			newList = append(newList, c)
		}
	}

	if b, err := json.MarshalIndent(newList, "", "  "); err == nil {
		_ = os.WriteFile(s.filePath, b, 0644)
	}

	return newList
}

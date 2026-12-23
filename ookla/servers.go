package ookla

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"math"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/httpclient"
)

const (
	DefaultURL   = "https://www.speedtest.net/api/js/servers"
	maxBodyBytes = 1 << 20 // 1 MB
	cacheTTL     = 10 * time.Minute
	milesToKM    = 1.60934
	defaultLimit = 5 * time.Second
)

// ServerLister searches Ookla's public server list.
type ServerLister interface {
	Search(ctx context.Context, text string) ([]ListedServer, error)
}

// ListedServer is a server returned by Ookla's public list.
type ListedServer struct {
	ID         int64  `json:"id"`
	Name       string `json:"name"`
	Location   string `json:"location"`
	Country    string `json:"country"`
	Host       string `json:"-"`
	DistanceKM int    `json:"distance_km"`
}

// ServerList fetches servers from Ookla's public HTTP endpoint and caches the nearby list.
type ServerList struct {
	url     string
	timeout time.Duration

	mu       sync.Mutex
	cached   []ListedServer
	cachedAt time.Time
}

func NewServerList(endpoint string) *ServerList {
	if endpoint == "" {
		endpoint = DefaultURL
	}

	return &ServerList{
		url:     endpoint,
		timeout: defaultLimit,
	}
}

func (s *ServerList) WithTimeout(timeout time.Duration) *ServerList {
	s.timeout = timeout

	return s
}

func (s *ServerList) Search(ctx context.Context, text string) ([]ListedServer, error) {
	query := strings.TrimSpace(text)
	if query == "" {
		if cached, ok := s.fromCache(date.Now(ctx)); ok {
			return cached, nil
		}
	}

	servers, err := s.fetch(ctx, query)
	if err != nil {
		slog.WarnContext(ctx, "ookla server list unavailable", "error", err)
		return nil, err
	}

	if query == "" {
		s.storeCache(date.Now(ctx), servers)
	}

	return slices.Clone(servers), nil
}

func (s *ServerList) fromCache(now time.Time) ([]ListedServer, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.cachedAt.IsZero() || !now.Before(s.cachedAt.Add(cacheTTL)) {
		return nil, false
	}

	return slices.Clone(s.cached), true
}

func (s *ServerList) storeCache(now time.Time, servers []ListedServer) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.cached = slices.Clone(servers)
	s.cachedAt = now
}

func (s *ServerList) fetch(ctx context.Context, query string) ([]ListedServer, error) {
	ctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()

	req := httpclient.Timeout(s.timeout).
		QueryParam("engine", "js").
		QueryParam("limit", "20")
	if query != "" {
		req = req.QueryParam("search", query)
	}

	res, err := req.Stream(ctx, http.MethodGet, s.url)
	if err != nil {
		return nil, err
	}
	defer func() { _ = res.Body.Close() }()

	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("ookla: server list returned status %d", res.StatusCode)
	}

	body, err := io.ReadAll(io.LimitReader(res.Body, maxBodyBytes+1))
	if err != nil {
		return nil, err
	}
	if len(body) > maxBodyBytes {
		return nil, errors.New("ookla: server list response exceeded 1 MB limit")
	}

	return parseServers(body)
}

type rawServer struct {
	ID       string  `json:"id"`
	Sponsor  string  `json:"sponsor"`
	Name     string  `json:"name"`
	Country  string  `json:"country"`
	Distance float64 `json:"distance"`
	Host     string  `json:"host"`
}

func parseServers(body []byte) ([]ListedServer, error) {
	var raw []rawServer
	if err := json.Unmarshal(body, &raw); err != nil {
		return nil, fmt.Errorf("ookla: invalid server list JSON: %w", err)
	}

	servers := make([]ListedServer, 0, len(raw))
	for _, entry := range raw {
		id, err := strconv.ParseInt(strings.TrimSpace(entry.ID), 10, 64)
		name := strings.TrimSpace(entry.Sponsor)
		if err != nil || id <= 0 || name == "" {
			continue
		}

		distance := 0
		if entry.Distance > 0 {
			distance = int(math.Round(entry.Distance * milesToKM))
		}

		servers = append(servers, ListedServer{
			ID:         id,
			Name:       name,
			Location:   strings.TrimSpace(entry.Name),
			Country:    strings.TrimSpace(entry.Country),
			Host:       strings.TrimSpace(entry.Host),
			DistanceKM: distance,
		})
	}

	return servers, nil
}

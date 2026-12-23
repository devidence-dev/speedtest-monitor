package settings

import (
	"context"
	"strings"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/selectedservers"
	"app/models"
	"app/services"
	"app/speedtest"
)

const maxSearchRunes = 50

type ServerRow struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Location string `json:"location"`
	Country  string `json:"country"`
	Selected bool   `json:"selected"`
	Tests    int64  `json:"tests"`
}

type ListedServerRow struct {
	ID         int64  `json:"id"`
	Name       string `json:"name"`
	Location   string `json:"location"`
	Country    string `json:"country"`
	DistanceKM int    `json:"distance_km"`
	Selected   bool   `json:"selected"`
}

type ListedServers struct {
	Available bool              `json:"available"`
	Servers   []ListedServerRow `json:"servers"`
}

type ScheduleSummary struct {
	Expression    string      `json:"expression"`
	Timezone      string      `json:"timezone"`
	Next          []time.Time `json:"next"`
	TestsPerMonth int         `json:"tests_per_month"`
	BytesPerMonth *int64      `json:"bytes_per_month"`
}

func Show(r *web.Request) *web.Response {
	now := date.Now(r)
	search := truncateSearch(r.URL.Query().Get("search"))

	current, err := models.CurrentSettings(r)
	if err != nil {
		return web.Fail(err)
	}

	servers, err := knownServers(r)
	if err != nil {
		return web.Fail(err)
	}

	scheduleSummary, err := buildScheduleSummary(r, current, now)
	if err != nil {
		return web.Fail(err)
	}

	var retentionConfirmation any
	if flashed := r.Session().Get("retentionConfirmation"); flashed != nil {
		retentionConfirmation = flashed
	}

	return inertia.Render("Settings", inertia.Props{
		"servers":               servers,
		"maxServers":            selectedservers.MaxServers,
		"search":                search,
		"listedServers":         inertia.Defer(func(ctx context.Context) (ListedServers, error) { return loadListedServers(ctx, search), nil }),
		"schedule":              scheduleSummary,
		"retentionDays":         current.RetentionDays,
		"timezone":              current.Timezone,
		"retentionConfirmation": retentionConfirmation,
	})
}

func truncateSearch(raw string) string {
	trimmed := strings.TrimSpace(raw)
	runes := []rune(trimmed)
	if len(runes) > maxSearchRunes {
		return string(runes[:maxSearchRunes])
	}

	return trimmed
}

func knownServers(ctx context.Context) ([]ServerRow, error) {
	rows, err := db.Table("servers").
		LeftJoin("results", "results.server_id", "=", "servers.id").
		Select("servers.id", "servers.name", "servers.location", "servers.country", "servers.selected").
		SelectRaw("count(results.id) as tests").
		GroupBy("servers.id", "servers.name", "servers.location", "servers.country", "servers.selected").
		HavingRaw("servers.selected = 1 or count(results.id) > 0").
		OrderByDesc("servers.selected").
		OrderBy("servers.name").
		OrderBy("servers.location").
		OrderBy("servers.id").
		Get[ServerRow](ctx)
	if err != nil {
		return nil, err
	}
	if rows == nil {
		return []ServerRow{}, nil
	}

	return rows, nil
}

func loadListedServers(ctx context.Context, search string) ListedServers {
	listed, err := services.From(ctx).Servers.Search(ctx, search)
	if err != nil {
		return ListedServers{Available: false, Servers: []ListedServerRow{}}
	}

	selectedIDs, err := model.Query[models.Server]().WhereEq("selected", true).Pluck[int64](ctx, "id")
	if err != nil {
		return ListedServers{Available: false, Servers: []ListedServerRow{}}
	}
	selectedSet := make(map[int64]bool, len(selectedIDs))
	for _, id := range selectedIDs {
		selectedSet[id] = true
	}

	rows := make([]ListedServerRow, len(listed))
	for i, s := range listed {
		rows[i] = ListedServerRow{
			ID:         s.ID,
			Name:       s.Name,
			Location:   s.Location,
			Country:    s.Country,
			DistanceKM: s.DistanceKM,
			Selected:   selectedSet[s.ID],
		}
	}

	return ListedServers{Available: true, Servers: rows}
}

func buildScheduleSummary(ctx context.Context, current models.Settings, now time.Time) (ScheduleSummary, error) {
	nextTimes := []time.Time{}
	if times, err := speedtest.NextTimes(current.Schedule, current.Timezone, now, 3); err == nil {
		nextTimes = times
	}

	cost, err := speedtest.EstimateMonthlyCost(ctx, current.Schedule, current.Timezone, now)
	if err != nil {
		return ScheduleSummary{}, err
	}

	return ScheduleSummary{
		Expression:    current.Schedule,
		Timezone:      current.Timezone,
		Next:          nextTimes,
		TestsPerMonth: cost.Tests,
		BytesPerMonth: cost.Bytes,
	}, nil
}

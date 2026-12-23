package dashboard

import (
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/policies"
	"app/speedtest"
)

type ServerOption struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Location string `json:"location"`
	Tests    int64  `json:"tests"`
}

type SelectedServer struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Location string `json:"location"`
}

type Point struct {
	StartedAt         time.Time `json:"started_at"`
	ServerID          *int64    `json:"server_id"`
	DownloadBPS       *int64    `json:"download_bps"`
	UploadBPS         *int64    `json:"upload_bps"`
	PingMS            *float64  `json:"ping_ms"`
	PingJitterMS      *float64  `json:"ping_jitter_ms"`
	DownloadLatencyMS *float64  `json:"download_latency_ms"`
	DownloadJitterMS  *float64  `json:"download_jitter_ms"`
	UploadLatencyMS   *float64  `json:"upload_latency_ms"`
	UploadJitterMS    *float64  `json:"upload_jitter_ms"`
}

func Show(r *web.Request) *web.Response {
	now := date.Now(r)
	selectedRange, since := parseRange(r.URL.Query().Get("range"), now)

	settings, err := models.CurrentSettings(r)
	if err != nil {
		return web.Fail(err)
	}

	latest, err := latestCompleted(r)
	if err != nil {
		return web.Fail(err)
	}

	failure, err := newerFailure(r, latest)
	if err != nil {
		return web.Fail(err)
	}

	running, err := model.Query[models.Result]().
		WhereEq("status", models.Running).
		Exists(r)
	if err != nil {
		return web.Fail(err)
	}

	servers, err := offeredServers(r)
	if err != nil {
		return web.Fail(err)
	}

	points, err := chartPoints(r, since)
	if err != nil {
		return web.Fail(err)
	}

	var selectedServers any
	isAdmin, err := auth.Can(r, policies.Administer())
	if err != nil {
		return web.Fail(err)
	}
	if isAdmin {
		selected, err := loadSelectedServers(r)
		if err != nil {
			return web.Fail(err)
		}
		selectedServers = selected
	}

	var nextTestAt *time.Time
	if next, err := speedtest.Next(settings.Schedule, settings.Timezone, now); err == nil && !next.IsZero() {
		nextTestAt = &next
	}

	return inertia.Render("Dashboard", inertia.Props{
		"latest":          latest,
		"failure":         failure,
		"running":         running,
		"nextTestAt":      nextTestAt,
		"timezone":        settings.Timezone,
		"range":           selectedRange,
		"servers":         servers,
		"selectedServers": selectedServers,
		"points":          points,
	})
}

func parseRange(raw string, now time.Time) (string, time.Time) {
	switch raw {
	case "week":
		return "week", now.Add(-7 * 24 * time.Hour)
	case "month":
		return "month", now.Add(-30 * 24 * time.Hour)
	default:
		return "24h", now.Add(-24 * time.Hour)
	}
}

func offeredServers(r *web.Request) ([]ServerOption, error) {
	servers, err := db.Table("servers").
		Join("results", "results.server_id", "=", "servers.id").
		Select("servers.id", "servers.name", "servers.location").
		SelectRaw("count(results.id) as tests").
		GroupBy("servers.id", "servers.name", "servers.location").
		OrderBy("servers.name").
		OrderBy("servers.location").
		OrderBy("servers.id").
		Get[ServerOption](r)
	if err != nil {
		return nil, err
	}
	if servers == nil {
		return []ServerOption{}, nil
	}
	return servers, nil
}

func loadSelectedServers(r *web.Request) ([]SelectedServer, error) {
	servers, err := db.Table("servers").
		Select("id", "name", "location").
		WhereEq("selected", true).
		OrderBy("name").
		OrderBy("location").
		OrderBy("id").
		Get[SelectedServer](r)
	if err != nil {
		return nil, err
	}
	if servers == nil {
		return []SelectedServer{}, nil
	}

	return servers, nil
}

func latestCompleted(r *web.Request) (*models.Result, error) {
	result, err := model.Query[models.Result]().
		With("server").
		WhereEq("status", models.Completed).
		OrderByDesc("started_at").
		OrderByDesc("id").
		First(r)
	if db.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	return &result, nil
}

func newerFailure(r *web.Request, latest *models.Result) (*models.Result, error) {
	query := model.Query[models.Result]().
		WhereEq("status", models.Failed).
		OrderByDesc("started_at").
		OrderByDesc("id")
	if latest != nil {
		query = query.WhereGt("started_at", latest.StartedAt)
	}

	result, err := query.First(r)
	if db.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	return &result, nil
}

func chartPoints(r *web.Request, since time.Time) ([]Point, error) {
	return db.Table("results").
		Select(
			"started_at",
			"server_id",
			"download_bps",
			"upload_bps",
			"ping_ms",
			"ping_jitter_ms",
			"download_latency_ms",
			"download_jitter_ms",
			"upload_latency_ms",
			"upload_jitter_ms",
		).
		WhereIn("status", []models.Status{models.Completed, models.Failed}).
		WhereGe("started_at", since).
		OrderBy("started_at").
		OrderBy("id").
		Get[Point](r)
}

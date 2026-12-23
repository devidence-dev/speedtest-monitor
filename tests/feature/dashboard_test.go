package feature_test

import (
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/models"
	"app/tests"
)

const testRawJSON = `{"interface":{"internalIp":"192.0.2.10","externalIp":"203.0.113.10","macAddr":"00:00:5E:00:53:01"}}`

func int64Ptr(v int64) *int64       { return &v }
func float64Ptr(v float64) *float64 { return &v }
func stringPtr(v string) *string    { return &v }

func TestDashboardShowsLatestCompletedTest(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	server := models.Server{ID: 1234, Name: "Example Net", Location: "Quito", Country: "Ecuador", Host: "st.example.test:8080"}
	if err := model.Create(ctx, &server); err != nil {
		t.Fatal(err)
	}

	older := models.Result{
		StartedAt:   time.Date(2026, 1, 1, 14, 0, 0, 0, time.UTC),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		DownloadBPS: int64Ptr(500_000_000),
	}
	latest := models.Result{
		StartedAt:   time.Date(2026, 1, 1, 15, 0, 0, 0, time.UTC),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		ServerID:    &server.ID,
		DownloadBPS: int64Ptr(1437288048),
		UploadBPS:   int64Ptr(400_000_000),
		PingMS:      float64Ptr(12.5),
		PacketLoss:  float64Ptr(0.2),
	}
	if err := model.Create(ctx, &older); err != nil {
		t.Fatal(err)
	}
	if err := model.Create(ctx, &latest); err != nil {
		t.Fatal(err)
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("latest.id", latest.ID).
		AssertProp("latest.download_bps", 1437288048).
		AssertProp("latest.upload_bps", 400_000_000).
		AssertProp("latest.ping_ms", 12.5).
		AssertProp("latest.packet_loss", 0.2).
		AssertProp("latest.server.name", "Example Net").
		AssertProp("failure", nil).
		AssertProp("running", false)
}

func TestDashboardKeepsUnknownValuesNull(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	r := models.Result{
		StartedAt:   time.Date(2026, 1, 1, 15, 0, 0, 0, time.UTC),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		DownloadBPS: int64Ptr(1_000_000_000),
		PacketLoss:  nil,
	}
	if err := model.Create(ctx, &r); err != nil {
		t.Fatal(err)
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("latest", func(latest *webtest.JSON) {
				latest.Has("packet_loss").Equals("packet_loss", nil).Etc()
			})
		})
}

func TestDashboardShowsFailureNewerThanLatest(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	completed := models.Result{
		StartedAt:   time.Date(2026, 1, 1, 14, 0, 0, 0, time.UTC),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		DownloadBPS: int64Ptr(900_000_000),
	}
	failed := models.Result{
		StartedAt: time.Date(2026, 1, 1, 15, 0, 0, 0, time.UTC),
		Status:    models.Failed,
		Trigger:   models.Scheduled,
		Error:     stringPtr("The Ookla CLI is not installed."),
	}
	if err := model.Create(ctx, &completed); err != nil {
		t.Fatal(err)
	}
	if err := model.Create(ctx, &failed); err != nil {
		t.Fatal(err)
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("latest.id", completed.ID).
		AssertProp("failure.id", failed.ID).
		AssertProp("failure.error", "The Ookla CLI is not installed.")

	newerCompleted := models.Result{
		StartedAt:   time.Date(2026, 1, 1, 16, 0, 0, 0, time.UTC),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		DownloadBPS: int64Ptr(950_000_000),
	}
	if err := model.Create(ctx, &newerCompleted); err != nil {
		t.Fatal(err)
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("latest.id", newerCompleted.ID).
		AssertProp("failure", nil)
}

func TestDashboardShowsFailureWhenNoCompletedResultExists(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	failed := models.Result{
		StartedAt: time.Date(2026, 1, 1, 15, 0, 0, 0, time.UTC),
		Status:    models.Failed,
		Trigger:   models.Scheduled,
		Error:     stringPtr("No servers defined"),
	}
	if err := model.Create(ctx, &failed); err != nil {
		t.Fatal(err)
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("latest", nil).
		AssertProp("failure.id", failed.ID).
		AssertProp("failure.error", "No servers defined")
}

func TestDashboardWithNoResults(t *testing.T) {
	client := tests.New(t)

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("latest", nil).
		AssertProp("failure", nil).
		AssertProp("running", false).
		AssertProp("range", "24h").
		AssertPropCount("points", 0)
}

func TestDashboardShowsNextScheduledTest(t *testing.T) {
	client := tests.New(t)
	configure(t, client, db.Values{"schedule": "0 * * * *", "timezone": "America/Guayaquil"})
	client.TravelTo(time.Date(2026, 1, 1, 15, 20, 0, 0, time.UTC)) // 10:20 in America/Guayaquil

	res := client.Get("/").AssertOK().AssertInertia("Dashboard")
	res.AssertProp("timezone", "America/Guayaquil")

	next := res.Prop[string]("nextTestAt")
	parsed, err := time.Parse(time.RFC3339, next)
	if err != nil {
		t.Fatalf("nextTestAt %q is not RFC3339: %v", next, err)
	}
	want := time.Date(2026, 1, 1, 16, 0, 0, 0, time.UTC) // 11:00 in America/Guayaquil
	if !parsed.Equal(want) {
		t.Errorf("nextTestAt = %s, want %s", parsed, want)
	}
}

func TestDashboardWithEmptySchedule(t *testing.T) {
	client := tests.New(t)
	configure(t, client, db.Values{"schedule": ""})

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("nextTestAt", nil)
}

func TestDashboardWithInvalidSchedule(t *testing.T) {
	client := tests.New(t)
	configure(t, client, db.Values{"schedule": "not a cron"})

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("nextTestAt", nil)
}

func TestDashboardShowsRunningTest(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	now := time.Date(2026, 1, 1, 15, 0, 0, 0, time.UTC)
	client.TravelTo(now)

	running := models.Result{
		StartedAt: now,
		Status:    models.Running,
		Trigger:   models.Manual,
	}
	if err := model.Create(ctx, &running); err != nil {
		t.Fatal(err)
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("running", true).
		AssertProp("latest", nil).
		AssertPropCount("points", 0)
}

func TestDashboardRanges(t *testing.T) {
	now := time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)

	cases := []struct {
		name      string
		query     string
		wantRange string
		cutoff    time.Duration
	}{
		{"default 24h", "/", "24h", 24 * time.Hour},
		{"week", "/?range=week", "week", 7 * 24 * time.Hour},
		{"month", "/?range=month", "month", 30 * 24 * time.Hour},
		{"unknown falls back to 24h", "/?range=year", "24h", 24 * time.Hour},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			client := tests.New(t)
			ctx := client.Context()
			client.TravelTo(now)

			outside := models.Result{
				StartedAt:   now.Add(-c.cutoff - time.Minute),
				Status:      models.Completed,
				Trigger:     models.Scheduled,
				DownloadBPS: int64Ptr(100_000_000),
			}
			insideOld := models.Result{
				StartedAt:   now.Add(-c.cutoff + time.Minute),
				Status:      models.Completed,
				Trigger:     models.Scheduled,
				DownloadBPS: int64Ptr(200_000_000),
			}
			insideNew := models.Result{
				StartedAt:   now.Add(-time.Minute),
				Status:      models.Completed,
				Trigger:     models.Scheduled,
				DownloadBPS: int64Ptr(300_000_000),
			}
			for _, r := range []*models.Result{&outside, &insideNew, &insideOld} {
				if err := model.Create(ctx, r); err != nil {
					t.Fatal(err)
				}
			}

			client.Get(c.query).
				AssertOK().
				AssertInertia("Dashboard").
				AssertProp("range", c.wantRange).
				AssertPropCount("points", 2).
				AssertProp("points.0.download_bps", 200_000_000).
				AssertProp("points.1.download_bps", 300_000_000)
		})
	}
}

func TestDashboardIncludesFailedTestAsNullPoint(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	now := time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)

	first := models.Result{
		StartedAt:         now.Add(-3 * time.Hour),
		Status:            models.Completed,
		Trigger:           models.Scheduled,
		DownloadBPS:       int64Ptr(100_000_000),
		UploadBPS:         int64Ptr(50_000_000),
		PingMS:            float64Ptr(10.0),
		PingJitterMS:      float64Ptr(1.0),
		DownloadLatencyMS: float64Ptr(20.0),
		DownloadJitterMS:  float64Ptr(2.0),
		UploadLatencyMS:   float64Ptr(30.0),
		UploadJitterMS:    float64Ptr(3.0),
	}
	middle := models.Result{
		StartedAt: now.Add(-2 * time.Hour),
		Status:    models.Failed,
		Trigger:   models.Scheduled,
		Error:     stringPtr("timeout"),
	}
	last := models.Result{
		StartedAt:   now.Add(-1 * time.Hour),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		DownloadBPS: int64Ptr(200_000_000),
	}
	for _, r := range []*models.Result{&last, &middle, &first} {
		if err := model.Create(ctx, r); err != nil {
			t.Fatal(err)
		}
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Count("points", 3).
				Scope("points.0", func(p *webtest.JSON) {
					p.Has("started_at").
						Equals("download_bps", 100_000_000).
						Equals("upload_bps", 50_000_000).
						Equals("ping_ms", 10.0).
						Equals("ping_jitter_ms", 1.0).
						Equals("download_latency_ms", 20.0).
						Equals("download_jitter_ms", 2.0).
						Equals("upload_latency_ms", 30.0).
						Equals("upload_jitter_ms", 3.0)
				}).
				Scope("points.1", func(p *webtest.JSON) {
					p.Has("started_at").
						Equals("download_bps", nil).
						Equals("upload_bps", nil).
						Equals("ping_ms", nil).
						Equals("ping_jitter_ms", nil).
						Equals("download_latency_ms", nil).
						Equals("download_jitter_ms", nil).
						Equals("upload_latency_ms", nil).
						Equals("upload_jitter_ms", nil)
				}).
				Scope("points.2", func(p *webtest.JSON) {
					p.Has("started_at").
						Equals("download_bps", 200_000_000).
						Equals("upload_bps", nil).
						Equals("ping_ms", nil).
						Equals("ping_jitter_ms", nil).
						Equals("download_latency_ms", nil).
						Equals("download_jitter_ms", nil).
						Equals("upload_latency_ms", nil).
						Equals("upload_jitter_ms", nil)
				})
		})
}

func TestDashboardDoesNotExposeRawOutput(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	now := time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)

	r := models.Result{
		StartedAt:   now.Add(-time.Minute),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		DownloadBPS: int64Ptr(500_000_000),
		Raw:         stringPtr(testRawJSON),
	}
	if err := model.Create(ctx, &r); err != nil {
		t.Fatal(err)
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertPropMissing("latest.raw").
		AssertDontSee("192.0.2.10").
		AssertDontSee("203.0.113.10").
		AssertDontSee("00:00:5E:00:53:01")
}

func TestDashboardWithNoResultsHasEmptyServers(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	unused := models.Server{ID: 5555, Name: "Unused Net", Location: "Loja", Country: "Ecuador", Host: "unused.example.test:8080"}
	if err := model.Create(ctx, &unused); err != nil {
		t.Fatal(err)
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("server", nil).
		AssertPropCount("servers", 0)
}

func TestDashboardOffersServersWithAnyResultOrdered(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	now := time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)

	servers := []models.Server{
		{ID: 300, Name: "Bravo Net", Location: "Quito", Country: "Ecuador", Host: "b1.example.test:8080"},
		{ID: 200, Name: "Bravo Net", Location: "Cuenca", Country: "Ecuador", Host: "b2.example.test:8080"},
		{ID: 150, Name: "Bravo Net", Location: "Cuenca", Country: "Ecuador", Host: "b3.example.test:8080"},
		{ID: 100, Name: "Alpha Net", Location: "Guayaquil", Country: "Ecuador", Host: "a1.example.test:8080"},
		{ID: 400, Name: "Unused Net", Location: "Manta", Country: "Ecuador", Host: "u1.example.test:8080"},
	}
	for i := range servers {
		if err := model.Create(ctx, &servers[i]); err != nil {
			t.Fatal(err)
		}
	}

	old := now.Add(-60 * 24 * time.Hour)
	results := []models.Result{
		{StartedAt: old, Status: models.Completed, Trigger: models.Scheduled, ServerID: &servers[0].ID, DownloadBPS: int64Ptr(100_000_000)},
		{StartedAt: now.Add(-1 * time.Hour), Status: models.Failed, Trigger: models.Scheduled, ServerID: &servers[1].ID, Error: stringPtr("timeout")},
		{StartedAt: now.Add(-2 * time.Hour), Status: models.Running, Trigger: models.Manual, ServerID: &servers[2].ID},
		{StartedAt: now.Add(-3 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ServerID: &servers[3].ID, DownloadBPS: int64Ptr(200_000_000)},
	}
	for i := range results {
		if err := model.Create(ctx, &results[i]); err != nil {
			t.Fatal(err)
		}
	}

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("server", nil).
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Count("servers", 4).
				Scope("servers.0", func(s *webtest.JSON) {
					s.Equals("id", 100).Equals("name", "Alpha Net").Equals("location", "Guayaquil")
				}).
				Scope("servers.1", func(s *webtest.JSON) {
					s.Equals("id", 150).Equals("name", "Bravo Net").Equals("location", "Cuenca")
				}).
				Scope("servers.2", func(s *webtest.JSON) {
					s.Equals("id", 200).Equals("name", "Bravo Net").Equals("location", "Cuenca")
				}).
				Scope("servers.3", func(s *webtest.JSON) {
					s.Equals("id", 300).Equals("name", "Bravo Net").Equals("location", "Quito")
				})
		})
}

func TestDashboardFiltersPointsByServerWithoutChangingLatestOrFailure(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	now := time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)

	first := models.Server{ID: 101, Name: "Alpha Net", Location: "Quito", Country: "Ecuador", Host: "alpha.example.test:8080"}
	second := models.Server{ID: 202, Name: "Beta Net", Location: "Guayaquil", Country: "Ecuador", Host: "beta.example.test:8080"}
	for _, s := range []*models.Server{&first, &second} {
		if err := model.Create(ctx, s); err != nil {
			t.Fatal(err)
		}
	}

	r1 := models.Result{StartedAt: now.Add(-5 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ServerID: &first.ID, DownloadBPS: int64Ptr(100_000_000)}
	r1Fail := models.Result{StartedAt: now.Add(-4 * time.Hour), Status: models.Failed, Trigger: models.Scheduled, ServerID: &first.ID, Error: stringPtr("timeout")}
	r2 := models.Result{StartedAt: now.Add(-3 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ServerID: &second.ID, DownloadBPS: int64Ptr(900_000_000)}
	r2Fail := models.Result{StartedAt: now.Add(-2 * time.Hour), Status: models.Failed, Trigger: models.Scheduled, ServerID: &second.ID, Error: stringPtr("reset")}
	noServerFail := models.Result{StartedAt: now.Add(-1 * time.Hour), Status: models.Failed, Trigger: models.Scheduled, ServerID: nil, Error: stringPtr("no server")}
	for _, r := range []*models.Result{&r1, &r1Fail, &r2, &r2Fail, &noServerFail} {
		if err := model.Create(ctx, r); err != nil {
			t.Fatal(err)
		}
	}

	client.Get("/?server=101").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("server", 101).
		AssertProp("latest.id", r2.ID).
		AssertProp("failure.id", noServerFail.ID).
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Count("points", 2).
				Scope("points.0", func(p *webtest.JSON) {
					p.Has("started_at").Equals("download_bps", 100_000_000).Etc()
				}).
				Scope("points.1", func(p *webtest.JSON) {
					p.Has("started_at").Equals("download_bps", nil).Etc()
				})
		})
}

func TestDashboardCombinesServerAndRange(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	now := time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)

	first := models.Server{ID: 101, Name: "Alpha Net", Location: "Quito", Country: "Ecuador", Host: "alpha.example.test:8080"}
	second := models.Server{ID: 202, Name: "Beta Net", Location: "Guayaquil", Country: "Ecuador", Host: "beta.example.test:8080"}
	for _, s := range []*models.Server{&first, &second} {
		if err := model.Create(ctx, s); err != nil {
			t.Fatal(err)
		}
	}

	inWeek := models.Result{StartedAt: now.Add(-3 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ServerID: &first.ID, DownloadBPS: int64Ptr(300_000_000)}
	outsideWeek := models.Result{StartedAt: now.Add(-10 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ServerID: &first.ID, DownloadBPS: int64Ptr(200_000_000)}
	otherInWeek := models.Result{StartedAt: now.Add(-2 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ServerID: &second.ID, DownloadBPS: int64Ptr(800_000_000)}
	for _, r := range []*models.Result{&inWeek, &outsideWeek, &otherInWeek} {
		if err := model.Create(ctx, r); err != nil {
			t.Fatal(err)
		}
	}

	client.Get("/?range=week&server=101").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("range", "week").
		AssertProp("server", 101).
		AssertPropCount("points", 1).
		AssertProp("points.0.download_bps", 300_000_000)

	client.Get("/?range=24h&server=101").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("range", "24h").
		AssertProp("server", 101).
		AssertPropCount("points", 0).
		AssertPropCount("servers", 2)
}

func TestDashboardIgnoresUnknownOrInvalidServer(t *testing.T) {
	now := time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)

	cases := []struct {
		name  string
		query string
	}{
		{"unknown server id", "/?server=9999"},
		{"server without results", "/?server=303"},
		{"non-numeric", "/?server=abc"},
		{"negative", "/?server=-1"},
		{"zero", "/?server=0"},
		{"overflow beyond int64", "/?server=9223372036854775808"},
		{"leading plus", "/?server=+101"},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			client := tests.New(t)
			ctx := client.Context()
			client.TravelTo(now)

			first := models.Server{ID: 101, Name: "Alpha Net", Location: "Quito", Country: "Ecuador", Host: "alpha.example.test:8080"}
			second := models.Server{ID: 202, Name: "Beta Net", Location: "Guayaquil", Country: "Ecuador", Host: "beta.example.test:8080"}
			unused := models.Server{ID: 303, Name: "Gamma Net", Location: "Cuenca", Country: "Ecuador", Host: "gamma.example.test:8080"}
			for _, s := range []*models.Server{&first, &second, &unused} {
				if err := model.Create(ctx, s); err != nil {
					t.Fatal(err)
				}
			}

			r1 := models.Result{StartedAt: now.Add(-2 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ServerID: &first.ID, DownloadBPS: int64Ptr(100_000_000)}
			r2 := models.Result{StartedAt: now.Add(-1 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ServerID: &second.ID, DownloadBPS: int64Ptr(200_000_000)}
			for _, r := range []*models.Result{&r1, &r2} {
				if err := model.Create(ctx, r); err != nil {
					t.Fatal(err)
				}
			}

			client.Get(c.query).
				AssertOK().
				AssertInertia("Dashboard").
				AssertProp("server", nil).
				AssertPropCount("points", 2)
		})
	}
}

package feature_test

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/models"
	"app/tests"
)

func TestRetentionRejectsOutOfRangeDays(t *testing.T) {
	for _, days := range []any{0, -1, 3651, 1.5, "ninety"} {
		client := tests.SignedIn(t, models.RoleAdmin)
		client.WithHeader("Sec-Fetch-Site", "same-origin").
			PutJSON("/settings/retention", map[string]any{"days": days}).
			AssertStatus(http.StatusUnprocessableEntity).
			AssertInvalid("days")

		client.AssertDatabaseHas("settings", db.Values{"retention_days": nil})
	}
}

func TestRetentionSettingThatDeletesNothingSavesWithoutConfirmation(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	now := time.Date(2026, 6, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)

	recent := models.Result{StartedAt: now.Add(-89 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled}
	if err := model.Create(client.Context(), &recent); err != nil {
		t.Fatal(err)
	}

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PutJSON("/settings/retention", map[string]any{"days": 90}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("settings", db.Values{"retention_days": 90})
	client.AssertDatabaseCount("results", 1)

	client.Get("/settings").
		AssertOK().
		AssertProp("retentionDays", 90).
		AssertProp("retentionConfirmation", nil)
}

func TestRetentionConfirmationFlowExactLimitImportedAndRunning(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	ctx := client.Context()
	now := time.Date(2026, 6, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)

	importedID := int64(101)
	exact := models.Result{StartedAt: now.Add(-90 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled}
	imported := models.Result{StartedAt: now.Add(-120 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled, ImportedID: &importedID}
	failedOld := models.Result{StartedAt: now.Add(-95 * 24 * time.Hour), Status: models.Failed, Trigger: models.Manual, Error: stringPtr("timeout")}
	runningOld := models.Result{StartedAt: now.Add(-200 * 24 * time.Hour), Status: models.Running, Trigger: models.Manual}
	newer := models.Result{StartedAt: now.Add(-90*24*time.Hour + time.Second), Status: models.Completed, Trigger: models.Scheduled}
	for _, r := range []*models.Result{&exact, &imported, &failedOld, &runningOld, &newer} {
		if err := model.Create(ctx, r); err != nil {
			t.Fatal(err)
		}
	}

	// First request without confirmed_count flashes {days: 90, count: 3} and saves nothing.
	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PutJSON("/settings/retention", map[string]any{"days": 90}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("settings", db.Values{"retention_days": nil})
	client.AssertDatabaseCount("results", 5)

	client.Get("/settings").
		AssertOK().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("retentionConfirmation", func(c *webtest.JSON) {
				c.Equals("days", 90).Equals("count", 3)
			}).Etc()
		})

	// If another result becomes old before confirmation, count (4) > confirmed_count (3): ask again.
	extraOld := models.Result{StartedAt: now.Add(-100 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled}
	if err := model.Create(ctx, &extraOld); err != nil {
		t.Fatal(err)
	}

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PutJSON("/settings/retention", map[string]any{"days": 90, "confirmed_count": 3}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("settings", db.Values{"retention_days": nil})
	client.AssertDatabaseCount("results", 6)

	client.Get("/settings").
		AssertOK().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("retentionConfirmation", func(c *webtest.JSON) {
				c.Equals("days", 90).Equals("count", 4)
			}).Etc()
		})

	// Confirming with 4 (or more) saves setting and deletes the 4 expired non-running results.
	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PutJSON("/settings/retention", map[string]any{"days": 90, "confirmed_count": 4}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("settings", db.Values{"retention_days": 90})
	client.AssertDatabaseCount("results", 2)
	client.AssertDatabaseHas("results", db.Values{"id": runningOld.ID})
	client.AssertDatabaseHas("results", db.Values{"id": newer.ID})
}

func TestRetentionKeepEverythingDisablesDeletion(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	ctx := client.Context()
	now := time.Date(2026, 6, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)
	configure(t, client, db.Values{"retention_days": 30})

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PutJSON("/settings/retention", map[string]any{"days": nil}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("settings", db.Values{"retention_days": nil})

	old := models.Result{StartedAt: now.Add(-60 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled}
	if err := model.Create(ctx, &old); err != nil {
		t.Fatal(err)
	}

	check(t, client)
	client.Travel(2 * time.Hour)
	check(t, client)

	client.AssertDatabaseCount("results", 1)
}

func TestHourlyRetentionRunsWithScheduleOffOrBrokenAndAtMostOncePerHour(t *testing.T) {
	for _, scheduleExpr := range []string{"", "not a cron"} {
		t.Run("schedule="+scheduleExpr, func(t *testing.T) {
			client := tests.New(t)
			ctx := client.Context()
			start := time.Date(2026, 6, 1, 12, 0, 0, 0, time.UTC)
			client.TravelTo(start)
			configure(t, client, db.Values{"schedule": scheduleExpr, "retention_days": 90})

			// Initially inside retention window.
			turnsOldSoon := models.Result{
				StartedAt: start.Add(-90*24*time.Hour + 30*time.Minute),
				Status:    models.Completed,
				Trigger:   models.Scheduled,
			}
			if err := model.Create(ctx, &turnsOldSoon); err != nil {
				t.Fatal(err)
			}

			// First tick runs retention; result is not yet 90 days old.
			if err := client.Tick("speedtest-schedule"); scheduleExpr == "" && err != nil {
				t.Fatal(err)
			}
			client.AssertDatabaseCount("results", 1)

			// 45 minutes later, result IS 90 days old, but retention runs at most once per hour.
			client.Travel(45 * time.Minute)
			_ = client.Tick("speedtest-schedule")
			client.AssertDatabaseCount("results", 1)

			// 16 minutes later (61 min total since last retention), retention runs and deletes it.
			client.Travel(16 * time.Minute)
			_ = client.Tick("speedtest-schedule")
			client.AssertDatabaseCount("results", 0)
		})
	}
}

func TestRetentionConfirmationSurvivesASlowServerList(t *testing.T) {
	asked, release := make(chan struct{}), make(chan struct{})
	ookla := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		close(asked)
		<-release
		_, _ = w.Write([]byte(`[]`))
	}))
	defer ookla.Close()
	client := tests.SignedIn(t, models.RoleAdmin, laraveltest.Env(map[string]string{"OOKLA_SERVERS_URL": ookla.URL}))
	old := models.Result{StartedAt: client.Now().Add(-100 * 24 * time.Hour), Status: models.Completed, Trigger: models.Scheduled}
	if err := model.Create(client.Context(), &old); err != nil {
		t.Fatal(err)
	}

	page := client.Get("/settings").AssertOK()
	listed, saved := make(chan struct{}), make(chan struct{})
	go func() {
		defer close(listed)
		page.LoadDeferredProps()
	}()
	<-asked
	go func() {
		defer close(saved)
		client.WithHeader("Sec-Fetch-Site", "same-origin").
			From("/settings").
			WithoutRedirects().
			PutJSON("/settings/retention", map[string]any{"days": 90})
	}()
	// The change either waits for the list, or is answered before it and must not be undone by it.
	select {
	case <-saved:
	case <-time.After(200 * time.Millisecond):
	}
	close(release)
	<-listed
	<-saved

	client.Get("/settings").AssertInertiaMatches(func(props *webtest.JSON) {
		props.Scope("retentionConfirmation", func(c *webtest.JSON) {
			c.Equals("days", 90).Equals("count", 1)
		}).Etc()
	})
}

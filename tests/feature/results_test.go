package feature_test

import (
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/models"
	"app/tests"
)

func TestResultsPaginatesNewestFirst(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()
	base := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)

	server := models.Server{ID: 1234, Name: "Example Net", Location: "Quito", Country: "Ecuador", Host: "st.example.test:8080"}
	if err := model.Create(ctx, &server); err != nil {
		t.Fatal(err)
	}

	var ids []int64
	for i := range 30 {
		r := models.Result{
			StartedAt:   base.Add(time.Duration(i) * time.Hour),
			Status:      models.Completed,
			Trigger:     models.Scheduled,
			ServerID:    &server.ID,
			DownloadBPS: int64Ptr(int64(i+1) * 10_000_000),
		}
		if err := model.Create(ctx, &r); err != nil {
			t.Fatal(err)
		}
		ids = append(ids, r.ID)
	}

	res := client.Get("/results").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("timezone", "UTC").
		AssertProp("date", "").
		AssertProp("dateLabel", nil).
		AssertProp("results.current_page", 1).
		AssertProp("results.per_page", 25).
		AssertProp("results.total", 30).
		AssertProp("results.last_page", 2).
		AssertPropCount("results.data", 25).
		AssertProp("results.data.0.id", ids[29]).
		AssertProp("results.data.0.server.name", "Example Net").
		AssertProp("results.data.24.id", ids[5])

	if nextURL := res.Prop[string]("results.next_page_url"); strings.Contains(nextURL, "date=") {
		t.Fatalf("next_page_url = %q, want no date= param when filter is empty", nextURL)
	}

	client.Get("/results?page=2").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("results.current_page", 2).
		AssertProp("results.total", 30).
		AssertPropCount("results.data", 5).
		AssertProp("results.data.0.id", ids[4]).
		AssertProp("results.data.4.id", ids[0])
}

func TestResultsPageBeyondLastPage(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()
	base := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)

	for i := range 5 {
		r := models.Result{
			StartedAt: base.Add(time.Duration(i) * time.Hour),
			Status:    models.Completed,
			Trigger:   models.Scheduled,
		}
		if err := model.Create(ctx, &r); err != nil {
			t.Fatal(err)
		}
	}

	client.Get("/results?page=99").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("results.current_page", 99).
		AssertProp("results.total", 5).
		AssertProp("results.last_page", 1).
		AssertPropCount("results.data", 0)
}

func TestResultsIncludesTestWithoutServer(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()

	r := models.Result{
		StartedAt:   time.Date(2026, 1, 1, 12, 0, 0, 0, time.UTC),
		Status:      models.Completed,
		Trigger:     models.Manual,
		DownloadBPS: int64Ptr(500_000_000),
		PacketLoss:  nil,
	}
	if err := model.Create(ctx, &r); err != nil {
		t.Fatal(err)
	}

	client.Get("/results").
		AssertOK().
		AssertInertia("Results/Index").
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("results", func(res *webtest.JSON) {
				res.Count("data", 1).
					First("data", func(item *webtest.JSON) {
						item.Equals("id", r.ID).
							Has("server").Equals("server", nil).
							Has("packet_loss").Equals("packet_loss", nil).
							Etc()
					}).
					Etc()
			})
		})
}

func TestResultsWithNoResults(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)

	client.Get("/results").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("results.total", 0).
		AssertPropCount("results.data", 0)
}

func TestResultsIncludesFailedTestError(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()

	failed := models.Result{
		StartedAt: time.Date(2026, 1, 1, 12, 0, 0, 0, time.UTC),
		Status:    models.Failed,
		Trigger:   models.Scheduled,
		Error:     stringPtr("The Ookla CLI is not installed."),
	}
	if err := model.Create(ctx, &failed); err != nil {
		t.Fatal(err)
	}

	client.Get("/results").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("results.data.0.status", "failed").
		AssertProp("results.data.0.error", "The Ookla CLI is not installed.")
}

func TestResultsDoNotExposeRawOutput(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()

	r := models.Result{
		StartedAt:   time.Date(2026, 1, 1, 12, 0, 0, 0, time.UTC),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		DownloadBPS: int64Ptr(500_000_000),
		Raw:         stringPtr(testRawJSON),
	}
	if err := model.Create(ctx, &r); err != nil {
		t.Fatal(err)
	}

	client.Get("/results").
		AssertOK().
		AssertInertia("Results/Index").
		AssertPropMissing("results.data.0.raw").
		AssertDontSee("192.0.2.10").
		AssertDontSee("203.0.113.10").
		AssertDontSee("00:00:5E:00:53:01")
}

func TestResultsFiltersByDateAndSendsProps(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()

	inDay := models.Result{
		StartedAt: time.Date(2026, time.January, 15, 10, 0, 0, 0, time.UTC),
		Status:    models.Completed,
		Trigger:   models.Scheduled,
	}
	otherDay := models.Result{
		StartedAt: time.Date(2026, time.January, 16, 10, 0, 0, 0, time.UTC),
		Status:    models.Completed,
		Trigger:   models.Scheduled,
	}
	for _, r := range []*models.Result{&inDay, &otherDay} {
		if err := model.Create(ctx, r); err != nil {
			t.Fatal(err)
		}
	}

	client.Get("/results?date=15+jan+2026").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("date", "15 jan 2026").
		AssertProp("dateLabel", "15 Jan 2026").
		AssertProp("results.total", 1).
		AssertPropCount("results.data", 1).
		AssertProp("results.data.0.id", inDay.ID)
}

func TestResultsDateFilterUsesSettingsTimezone(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()
	configure(t, client, db.Values{"timezone": "America/Guayaquil"})

	// Guayaquil is UTC-5: the first test is on 15 Jan locally, the second on 14 Jan.
	inDay := models.Result{
		StartedAt: time.Date(2026, time.January, 16, 2, 0, 0, 0, time.UTC),
		Status:    models.Completed,
		Trigger:   models.Scheduled,
	}
	otherDay := models.Result{
		StartedAt: time.Date(2026, time.January, 15, 2, 0, 0, 0, time.UTC),
		Status:    models.Completed,
		Trigger:   models.Scheduled,
	}
	for _, r := range []*models.Result{&inDay, &otherDay} {
		if err := model.Create(ctx, r); err != nil {
			t.Fatal(err)
		}
	}

	client.Get("/results?date=15+jan+2026").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("timezone", "America/Guayaquil").
		AssertProp("results.total", 1).
		AssertPropCount("results.data", 1).
		AssertProp("results.data.0.id", inDay.ID)
}

func TestResultsDateWithoutTestsShowsEmptyForThatDate(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()

	r := models.Result{
		StartedAt: time.Date(2026, time.January, 15, 10, 0, 0, 0, time.UTC),
		Status:    models.Completed,
		Trigger:   models.Scheduled,
	}
	if err := model.Create(ctx, &r); err != nil {
		t.Fatal(err)
	}

	client.Get("/results?date=1+jan+2020").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("date", "1 jan 2020").
		AssertProp("dateLabel", "1 Jan 2020").
		AssertProp("results.total", 0).
		AssertPropCount("results.data", 0)
}

func TestResultsInvalidDateListsEveryTestWithNullLabel(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()

	for i := range 2 {
		r := models.Result{
			StartedAt: time.Date(2026, time.January, 15+i, 10, 0, 0, 0, time.UTC),
			Status:    models.Completed,
			Trigger:   models.Scheduled,
		}
		if err := model.Create(ctx, &r); err != nil {
			t.Fatal(err)
		}
	}

	client.Get("/results?date=hello").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("date", "hello").
		AssertProp("dateLabel", nil).
		AssertProp("results.total", 2).
		AssertPropCount("results.data", 2)
}

func TestResultsPagingKeepsDateFilter(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	ctx := client.Context()
	base := time.Date(2026, time.January, 15, 0, 0, 0, 0, time.UTC)

	for i := range 26 {
		r := models.Result{
			StartedAt: base.Add(time.Duration(i) * 30 * time.Minute),
			Status:    models.Completed,
			Trigger:   models.Scheduled,
		}
		if err := model.Create(ctx, &r); err != nil {
			t.Fatal(err)
		}
	}

	res := client.Get("/results?date=2026-01-15").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("date", "2026-01-15").
		AssertProp("dateLabel", "15 Jan 2026").
		AssertProp("results.total", 26).
		AssertProp("results.last_page", 2)

	nextURL := res.Prop[string]("results.next_page_url")
	if !strings.Contains(nextURL, "date=2026-01-15") {
		t.Fatalf("next_page_url = %q, want it to contain date=2026-01-15", nextURL)
	}

	page2 := client.Get("/results?date=2026-01-15&page=2").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("results.current_page", 2).
		AssertPropCount("results.data", 1)

	prevURL := page2.Prop[string]("results.prev_page_url")
	if !strings.Contains(prevURL, "date=2026-01-15") {
		t.Fatalf("prev_page_url = %q, want it to contain date=2026-01-15", prevURL)
	}
}

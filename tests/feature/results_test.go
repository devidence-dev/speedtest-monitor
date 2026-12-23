package feature_test

import (
	"testing"
	"time"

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

	client.Get("/results").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("timezone", "UTC").
		AssertProp("results.current_page", 1).
		AssertProp("results.per_page", 25).
		AssertProp("results.total", 30).
		AssertProp("results.last_page", 2).
		AssertPropCount("results.data", 25).
		AssertProp("results.data.0.id", ids[29]).
		AssertProp("results.data.0.server.name", "Example Net").
		AssertProp("results.data.24.id", ids[5])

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

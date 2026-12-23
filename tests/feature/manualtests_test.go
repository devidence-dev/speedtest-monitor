package feature_test

import (
	"context"
	"errors"
	"net/http"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/processtest"

	"app/models"
	"app/services"
	"app/speedtest"
	"app/tests"
)

type panicMeter struct{}

func (panicMeter) Measure(context.Context, *int64) (speedtest.Measurement, error) {
	panic("boom")
}

func TestTheTesterIsFreeAfterATest(t *testing.T) {
	client := tests.New(t)
	meter := blockedMeter{make(chan struct{}), make(chan struct{})}
	tester := speedtest.NewTester(meter)

	started, measure, err := tester.Start(client.Context(), models.Manual, nil)
	if err != nil {
		t.Fatal(err)
	}
	if started.Status != models.Running || started.Trigger != models.Manual {
		t.Fatalf("unexpected started result: %+v", started)
	}

	// Lock is held while measurement has not ended.
	if _, _, err := tester.Start(client.Context(), models.Manual, nil); !errors.Is(err, speedtest.ErrBusy) {
		t.Fatalf("second Start returned %v, want ErrBusy", err)
	}

	done := make(chan error, 1)
	go func() {
		done <- measure(client.Context())
	}()
	<-meter.started
	close(meter.release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}

	// Calling measure a second time must not double-unlock or panic.
	if err := measure(client.Context()); err != nil {
		t.Fatal(err)
	}

	// Lock is free after measure finishes.
	_, _, err = tester.Start(client.Context(), models.Manual, nil)
	if err != nil {
		t.Fatalf("Start after completion failed: %v", err)
	}
}

func TestAPanicFailsTheTestAndFreesTheTester(t *testing.T) {
	client := tests.New(t)
	tester := speedtest.NewTester(panicMeter{})

	started, measure, err := tester.Start(client.Context(), models.Manual, nil)
	if err != nil {
		t.Fatal(err)
	}
	if err := measure(client.Context()); err == nil {
		t.Fatal("expected error after panic")
	}

	client.AssertDatabaseHas("results", db.Values{
		"id":     started.ID,
		"status": "failed",
	})
	saved, err := model.Find[models.Result](client.Context(), started.ID)
	if err != nil {
		t.Fatal(err)
	}
	if saved.Error == nil || *saved.Error == "" {
		t.Errorf("expected error message after panic, got %v", saved.Error)
	}

	// Lock must be free after panic.
	_, _, err = tester.Start(client.Context(), models.Manual, nil)
	if errors.Is(err, speedtest.ErrBusy) {
		t.Fatal("lock was not released after panic")
	}
}

func TestADatabaseErrorFreesTheTester(t *testing.T) {
	client := tests.New(t)
	tester := speedtest.NewTester(panicMeter{})

	// Non-existent serverID violates foreign key constraint.
	badServerID := int64(999999)
	if _, _, err := tester.Start(client.Context(), models.Manual, &badServerID); err == nil {
		t.Fatal("expected foreign key error")
	}

	// Lock must be free after DB error.
	if _, _, err := tester.Start(client.Context(), models.Manual, nil); err != nil {
		t.Fatalf("lock was not released after DB error: %v", err)
	}
}

func TestManualTestAutomaticServerWhenNoneSelected(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	processes := processtest.New(client).Respond(ooklaCommand, sample(t)).PreventStrayProcesses()
	client.TravelTo(time.Date(2026, 3, 1, 10, 0, 0, 0, time.UTC))

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/").
		WithoutRedirects().
		PostJSON("/tests", map[string]any{"server_id": nil}).
		AssertRedirect("/")

	processes.AssertRan("speedtest --accept-license --accept-gdpr --format=json")
	got := results(t, client)
	if len(got) != 1 {
		t.Fatalf("expected 1 result, got %d", len(got))
	}
	if got[0].Trigger != models.Manual || got[0].Status != models.Completed {
		t.Errorf("result = %+v, want manual completed", got[0])
	}
}

func TestManualTestAutomaticServerPicksSelected(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	processes := processtest.New(client).Respond(ooklaCommand, sample(t)).PreventStrayProcesses()

	selected := models.Server{ID: 1234, Name: "Selected Net", Location: "Quito", Country: "Ecuador", Host: "s.example.test:8080", Selected: true}
	unselected := models.Server{ID: 9999, Name: "Other Net", Location: "Guayaquil", Country: "Ecuador", Host: "o.example.test:8080", Selected: false}
	for _, s := range []*models.Server{&selected, &unselected} {
		if err := model.Create(client.Context(), s); err != nil {
			t.Fatal(err)
		}
	}

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/").
		WithoutRedirects().
		PostJSON("/tests", map[string]any{"server_id": nil}).
		AssertRedirect("/")

	processes.AssertRan("speedtest --accept-license --accept-gdpr --format=json --server-id=1234")
}

func TestManualTestUsesChosenSelectedServer(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	processes := processtest.New(client).Respond(ooklaCommand, sample(t)).PreventStrayProcesses()

	s1 := models.Server{ID: 1234, Name: "First Net", Location: "Quito", Country: "Ecuador", Host: "f.example.test:8080", Selected: true}
	s2 := models.Server{ID: 5678, Name: "Second Net", Location: "Cuenca", Country: "Ecuador", Host: "s.example.test:8080", Selected: true}
	for _, s := range []*models.Server{&s1, &s2} {
		if err := model.Create(client.Context(), s); err != nil {
			t.Fatal(err)
		}
	}

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/").
		WithoutRedirects().
		PostJSON("/tests", map[string]any{"server_id": 5678}).
		AssertRedirect("/")

	processes.AssertRan("speedtest --accept-license --accept-gdpr --format=json --server-id=5678")
	got := results(t, client)
	if len(got) != 1 || got[0].Trigger != models.Manual || got[0].Status != models.Completed {
		t.Fatalf("unexpected results: %+v", got)
	}
}

func TestManualTestRefusesUnselectedOrUnknownServer(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	processes := processtest.New(client)

	unselected := models.Server{ID: 4321, Name: "Unselected Net", Location: "Loja", Country: "Ecuador", Host: "u.example.test:8080", Selected: false}
	if err := model.Create(client.Context(), &unselected); err != nil {
		t.Fatal(err)
	}

	for _, id := range []int64{4321, 99999} {
		client.WithHeader("Sec-Fetch-Site", "same-origin").
			PostJSON("/tests", map[string]any{"server_id": id}).
			AssertStatus(http.StatusUnprocessableEntity).
			AssertInvalid("server_id")
	}

	processes.AssertNothingRan()
	if got := results(t, client); len(got) != 0 {
		t.Fatalf("expected 0 results, got %d", len(got))
	}
}

func TestManualTestRefusesWhenAnotherTestIsRunning(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	processtest.New(client).Respond(ooklaCommand, sample(t)).PreventStrayProcesses()
	ctx := client.Context()

	_, measure, err := services.From(ctx).Tester.Start(ctx, models.Scheduled, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = measure(ctx) }()

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		PostJSON("/tests", map[string]any{"server_id": nil}).
		AssertStatus(http.StatusUnprocessableEntity).
		AssertInvalid("server_id")

	// Only the first running result exists.
	if got := results(t, client); len(got) != 1 {
		t.Fatalf("expected 1 result, got %d", len(got))
	}
}

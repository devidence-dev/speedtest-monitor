package feature_test

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/models"
	"app/tests"
)

func TestSettingsPageShowsSelectedAndHistoryServers(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	ctx := client.Context()

	selectedUnused := models.Server{ID: 1, Name: "Alpha Net", Location: "Quito", Country: "Ecuador", Host: "a.test:8080", Selected: true}
	historyOnly := models.Server{ID: 2, Name: "Beta Net", Location: "Cuenca", Country: "Ecuador", Host: "b.test:8080", Selected: false}
	unusedUnselected := models.Server{ID: 3, Name: "Gamma Net", Location: "Loja", Country: "Ecuador", Host: "g.test:8080", Selected: false}
	for _, s := range []*models.Server{&selectedUnused, &historyOnly, &unusedUnselected} {
		if err := model.Create(ctx, s); err != nil {
			t.Fatal(err)
		}
	}

	r := models.Result{StartedAt: time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC), Status: models.Completed, Trigger: models.Scheduled, ServerID: &historyOnly.ID}
	if err := model.Create(ctx, &r); err != nil {
		t.Fatal(err)
	}

	client.Get("/settings").
		AssertOK().
		AssertInertia("Settings").
		AssertProp("maxServers", 10).
		AssertProp("search", "").
		AssertProp("retentionDays", nil).
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Missing("listedServers").
				Count("servers", 2).
				Scope("servers.0", func(s *webtest.JSON) {
					s.Equals("id", 1).Equals("name", "Alpha Net").Equals("location", "Quito").Equals("country", "Ecuador").Equals("selected", true).Equals("tests", 0)
				}).
				Scope("servers.1", func(s *webtest.JSON) {
					s.Equals("id", 2).Equals("name", "Beta Net").Equals("location", "Cuenca").Equals("country", "Ecuador").Equals("selected", false).Equals("tests", 1)
				}).
				Etc()
		})
}

func TestSettingsPageEmptyServersIsEmptyArray(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)

	client.Get("/settings").
		AssertOK().
		AssertInertia("Settings").
		AssertPropCount("servers", 0)
}

func TestSettingsPageDeferredListedServersAndFreshSelected(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[
			{"id":"1234","sponsor":"Quito Net","name":"Quito","country":"Ecuador","distance":10,"host":"q.test:8080"},
			{"id":"5678","sponsor":"Other Net","name":"Quito","country":"Ecuador","distance":25,"host":"o.test:8080"}
		]`))
	}))
	defer srv.Close()

	client := tests.SignedIn(t, models.RoleAdmin, laraveltest.Env(map[string]string{
		"OOKLA_SERVERS_URL": srv.URL,
	}))
	ctx := client.Context()

	known := models.Server{ID: 1234, Name: "Quito Net", Location: "Quito", Country: "Ecuador", Host: "q.test:8080", Selected: true}
	if err := model.Create(ctx, &known); err != nil {
		t.Fatal(err)
	}

	page := client.Get("/settings?search=Quito").
		AssertOK().
		AssertInertia("Settings").
		AssertProp("search", "Quito").
		AssertDeferred("listedServers").
		AssertPropMissing("listedServers")

	page.LoadDeferredProps().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("listedServers", func(list *webtest.JSON) {
				list.Equals("available", true).
					Count("servers", 2).
					Scope("servers.0", func(s *webtest.JSON) {
						s.Equals("id", 1234).Equals("name", "Quito Net").Equals("location", "Quito").Equals("country", "Ecuador").Equals("distance_km", 16).Equals("selected", true)
					}).
					Scope("servers.1", func(s *webtest.JSON) {
						s.Equals("id", 5678).Equals("name", "Other Net").Equals("location", "Quito").Equals("country", "Ecuador").Equals("distance_km", 40).Equals("selected", false)
					})
			}).Etc()
		})

	// Deselect and reload nearby (cached) list: selected must reflect DB, not cache.
	if err := model.Update(ctx, &known, db.Values{"selected": false}); err != nil {
		t.Fatal(err)
	}
	client.Get("/settings").
		AssertOK().
		AssertDeferred("listedServers").
		LoadDeferredProps().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("listedServers", func(list *webtest.JSON) {
				list.Equals("available", true).
					Scope("servers.0", func(s *webtest.JSON) {
						s.Equals("id", 1234).Equals("selected", false).Etc()
					}).Etc()
			}).Etc()
		})
}

func TestSettingsPageWhenOoklaListIsUnavailable(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, "down", http.StatusBadGateway)
	}))
	defer srv.Close()

	client := tests.SignedIn(t, models.RoleAdmin, laraveltest.Env(map[string]string{
		"OOKLA_SERVERS_URL": srv.URL,
	}))

	client.Get("/settings").
		AssertOK().
		AssertInertia("Settings").
		AssertDeferred("listedServers").
		LoadDeferredProps().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("listedServers", func(list *webtest.JSON) {
				list.Equals("available", false).Count("servers", 0)
			}).Etc()
		})
}

func TestSettingsPageEmptySearchReturnsNearbyServers(t *testing.T) {
	var seenSearch string
	var hadSearch bool
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hadSearch = r.URL.Query().Has("search")
		seenSearch = r.URL.Query().Get("search")
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[
			{"id":"2001","sponsor":"Near Net","name":"Local City","country":"Ecuador","distance":5,"host":"near.test:8080"}
		]`))
	}))
	defer srv.Close()

	client := tests.SignedIn(t, models.RoleAdmin, laraveltest.Env(map[string]string{
		"OOKLA_SERVERS_URL": srv.URL,
	}))

	client.Get("/settings").
		AssertOK().
		AssertInertia("Settings").
		AssertProp("search", "").
		AssertDeferred("listedServers").
		LoadDeferredProps().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("listedServers", func(list *webtest.JSON) {
				list.Equals("available", true).
					Count("servers", 1).
					Scope("servers.0", func(s *webtest.JSON) {
						s.Equals("id", 2001).Equals("name", "Near Net").Equals("location", "Local City").Equals("selected", false).Etc()
					})
			}).Etc()
		})

	if hadSearch || seenSearch != "" {
		t.Fatalf("empty search sent search query param (has=%v, value=%q), want omitted", hadSearch, seenSearch)
	}
}

func TestSettingsSearchTruncatesToFiftyCharacters(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	long := strings.Repeat("a", 80)

	res := client.Get("/settings?search=" + long).AssertOK().AssertInertia("Settings")
	got := res.Prop[string]("search")
	if len([]rune(got)) != 50 {
		t.Fatalf("search length = %d, want 50", len([]rune(got)))
	}
}

func TestSelectKnownServerFromHistoryKeepsExistingData(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	ctx := client.Context()

	existing := models.Server{ID: 42, Name: "History ISP", Location: "Cuenca", Country: "Ecuador", Host: "hist.test:8080", Selected: false}
	if err := model.Create(ctx, &existing); err != nil {
		t.Fatal(err)
	}

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PostJSON("/settings/servers", map[string]any{"id": 42, "search": "", "name": "Spoofed"}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("servers", db.Values{
		"id":       42,
		"name":     "History ISP",
		"location": "Cuenca",
		"selected": true,
	})
}

func TestSelectUnknownServerUsesOoklaAnswerNotBrowserData(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("search") != "Quito" {
			http.Error(w, "unexpected search", http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[{"id":"777","sponsor":"Real Net","name":"Quito","country":"Ecuador","distance":3,"host":"real.test:8080"}]`))
	}))
	defer srv.Close()

	client := tests.SignedIn(t, models.RoleAdmin, laraveltest.Env(map[string]string{
		"OOKLA_SERVERS_URL": srv.URL,
	}))

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PostJSON("/settings/servers", map[string]any{
			"id":       777,
			"search":   "Quito",
			"name":     "Spoofed Name",
			"location": "Spoofed City",
			"host":     "evil.test:8080",
		}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("servers", db.Values{
		"id":       777,
		"name":     "Real Net",
		"location": "Quito",
		"country":  "Ecuador",
		"host":     "real.test:8080",
		"selected": true,
	})
}

func TestSelectInventedServerIsRefused(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[{"id":"100","sponsor":"Other Net","name":"Quito","country":"Ecuador","distance":1,"host":"o.test:8080"}]`))
	}))
	defer srv.Close()

	client := tests.SignedIn(t, models.RoleAdmin, laraveltest.Env(map[string]string{
		"OOKLA_SERVERS_URL": srv.URL,
	}))

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		PostJSON("/settings/servers", map[string]any{"id": 999999, "search": "Quito"}).
		AssertStatus(http.StatusUnprocessableEntity).
		AssertInvalid("id")

	client.AssertDatabaseCount("servers", 0)
}

func TestSelectServerLimitOfTenAndIdempotentReselect(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	ctx := client.Context()

	for i := int64(1); i <= 11; i++ {
		s := models.Server{ID: i, Name: fmt.Sprintf("ISP %d", i), Location: "City", Country: "EC", Host: "h:8080", Selected: i <= 10}
		if err := model.Create(ctx, &s); err != nil {
			t.Fatal(err)
		}
	}

	// 11th server is refused.
	client.WithHeader("Sec-Fetch-Site", "same-origin").
		PostJSON("/settings/servers", map[string]any{"id": 11, "search": ""}).
		AssertStatus(http.StatusUnprocessableEntity).
		AssertInvalid("id")

	// Already selected server is not an error, even at limit 10.
	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PostJSON("/settings/servers", map[string]any{"id": 1, "search": ""}).
		AssertRedirect("/settings")
}

func TestDeselectServerKeepsResults(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	ctx := client.Context()

	server := models.Server{ID: 55, Name: "Keep Results ISP", Location: "Quito", Country: "Ecuador", Host: "k.test:8080", Selected: true}
	if err := model.Create(ctx, &server); err != nil {
		t.Fatal(err)
	}
	r := models.Result{StartedAt: time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC), Status: models.Completed, Trigger: models.Scheduled, ServerID: &server.ID}
	if err := model.Create(ctx, &r); err != nil {
		t.Fatal(err)
	}

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		Delete("/settings/servers/55").
		AssertRedirect("/settings")

	client.AssertDatabaseHas("servers", db.Values{"id": 55, "selected": false})
	client.AssertDatabaseHas("results", db.Values{"id": r.ID, "server_id": 55})
}

func TestDashboardSelectedServersPropForAdminAndViewer(t *testing.T) {
	admin := tests.SignedIn(t, models.RoleAdmin)
	s1 := models.Server{ID: 10, Name: "Alpha", Location: "Quito", Country: "EC", Host: "a:8080", Selected: true}
	s2 := models.Server{ID: 20, Name: "Beta", Location: "Cuenca", Country: "EC", Host: "b:8080", Selected: false}
	for _, s := range []*models.Server{&s1, &s2} {
		if err := model.Create(admin.Context(), s); err != nil {
			t.Fatal(err)
		}
	}

	admin.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Count("selectedServers", 1).
				Scope("selectedServers.0", func(s *webtest.JSON) {
					s.Equals("id", 10).Equals("name", "Alpha").Equals("location", "Quito")
				}).Etc()
		})

	viewer := tests.SignedIn(t, models.RoleUser)
	viewerServer := models.Server{ID: 10, Name: "Alpha", Location: "Quito", Country: "EC", Host: "a:8080", Selected: true}
	if err := model.Create(viewer.Context(), &viewerServer); err != nil {
		t.Fatal(err)
	}
	viewer.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("selectedServers", nil)
}

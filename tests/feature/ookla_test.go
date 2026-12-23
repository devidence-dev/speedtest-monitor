package feature_test

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"go.laravel.com/httpclienttest"

	"app/ookla"
	"app/tests"
)

func TestOoklaServerListNormalAnswerAndDistanceConversion(t *testing.T) {
	var gotQuery string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotQuery = r.URL.RawQuery
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[
			{"id":"1234","sponsor":"Example Net","name":"Springfield","country":"Exampleland","distance":78,"host":"speedtest.example.net:8080"},
			{"id":"5678","sponsor":"Zero Miles","name":"Here","country":"Exampleland","distance":0,"host":"here.example.net:8080"},
			{"id":"9999","sponsor":"Negative Miles","name":"Glitch","country":"Exampleland","distance":-5,"host":"glitch.example.net:8080"}
		]`))
	}))
	defer srv.Close()

	client := tests.New(t)
	list := ookla.NewServerList(srv.URL)

	servers, err := list.Search(client.Context(), "")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(gotQuery, "engine=js") || !strings.Contains(gotQuery, "limit=20") || strings.Contains(gotQuery, "search=") {
		t.Errorf("unexpected query string: %q", gotQuery)
	}
	if len(servers) != 3 {
		t.Fatalf("expected 3 servers, got %d", len(servers))
	}
	if servers[0].ID != 1234 || servers[0].Name != "Example Net" || servers[0].Location != "Springfield" ||
		servers[0].Country != "Exampleland" || servers[0].Host != "speedtest.example.net:8080" || servers[0].DistanceKM != 126 {
		t.Errorf("unexpected server[0]: %+v", servers[0])
	}
	if servers[1].DistanceKM != 0 {
		t.Errorf("expected 0 km for 0 mi, got %d", servers[1].DistanceKM)
	}
	if servers[2].DistanceKM != 0 {
		t.Errorf("expected 0 km for negative mi, got %d", servers[2].DistanceKM)
	}
}

func TestOoklaServerListSearchEscapesQuery(t *testing.T) {
	var gotSearch string
	var gotRaw string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotSearch = r.URL.Query().Get("search")
		gotRaw = r.URL.RawQuery
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[]`))
	}))
	defer srv.Close()

	client := tests.New(t)
	list := ookla.NewServerList(srv.URL)

	servers, err := list.Search(client.Context(), "São Paulo & Co")
	if err != nil {
		t.Fatal(err)
	}
	if len(servers) != 0 {
		t.Fatalf("expected empty list, got %d", len(servers))
	}
	if gotSearch != "São Paulo & Co" {
		t.Errorf("search query = %q, want %q", gotSearch, "São Paulo & Co")
	}
	if !strings.Contains(gotRaw, "search=") || strings.Contains(gotRaw, "& Co") {
		t.Errorf("search was not escaped properly: %q", gotRaw)
	}
}

func TestOoklaServerListEmptyIsNotAnError(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[]`))
	}))
	defer srv.Close()

	client := tests.New(t)
	servers, err := ookla.NewServerList(srv.URL).Search(client.Context(), "no-match")
	if err != nil {
		t.Fatal(err)
	}
	if len(servers) != 0 {
		t.Fatalf("expected 0 servers, got %d", len(servers))
	}
}

func TestOoklaServerListDropsInvalidEntries(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[
			{"id":"not-a-number","sponsor":"Bad ID","name":"City"},
			{"id":"","sponsor":"Empty ID","name":"City"},
			{"id":"0","sponsor":"Zero ID","name":"City"},
			{"id":"-42","sponsor":"Neg ID","name":"City"},
			{"id":"111","sponsor":"","name":"No Name"},
			{"id":"222","sponsor":"   ","name":"Blank Name"},
			{"id":"333","sponsor":"Valid Net","name":"Quito","country":"Ecuador","distance":10,"host":"ok.test:8080"}
		]`))
	}))
	defer srv.Close()

	client := tests.New(t)
	servers, err := ookla.NewServerList(srv.URL).Search(client.Context(), "")
	if err != nil {
		t.Fatal(err)
	}
	if len(servers) != 1 || servers[0].ID != 333 || servers[0].Name != "Valid Net" {
		t.Fatalf("unexpected servers: %+v", servers)
	}
}

func answerTooMuch(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write([]byte(`[`))
	chunk := strings.Repeat(`{"id":"1","sponsor":"A","name":"B"},`, 1000)
	for range 60 {
		if _, err := w.Write([]byte(chunk)); err != nil {
			return
		}
	}
}

func answerTooLate(w http.ResponseWriter, r *http.Request) {
	select {
	case <-time.After(2 * time.Second):
		_, _ = w.Write([]byte(`[]`))
	case <-r.Context().Done():
	}
}

func answerPartly(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`[`))
	if f, ok := w.(http.Flusher); ok {
		f.Flush()
	}
	select {
	case <-time.After(2 * time.Second):
	case <-r.Context().Done():
	}
}

func TestOoklaServerListFailures(t *testing.T) {
	cases := []struct {
		name    string
		handler http.HandlerFunc
		timeout time.Duration
	}{
		{
			name: "error status",
			handler: func(w http.ResponseWriter, _ *http.Request) {
				http.Error(w, "boom", http.StatusBadGateway)
			},
		},
		{
			name: "invalid JSON",
			handler: func(w http.ResponseWriter, _ *http.Request) {
				_, _ = w.Write([]byte(`not json`))
			},
		},
		{
			name: "JSON object instead of array",
			handler: func(w http.ResponseWriter, _ *http.Request) {
				_, _ = w.Write([]byte(`{"error":"nope"}`))
			},
		},
		{
			name:    "too large stops at limit",
			handler: answerTooMuch,
		},
		{
			name:    "too slow",
			handler: answerTooLate,
			timeout: 80 * time.Millisecond,
		},
		{
			name:    "slow body",
			handler: answerPartly,
			timeout: 80 * time.Millisecond,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(tc.handler)
			defer srv.Close()

			client := tests.New(t)
			list := ookla.NewServerList(srv.URL)
			if tc.timeout > 0 {
				list = list.WithTimeout(tc.timeout)
			}

			if _, err := list.Search(client.Context(), ""); err == nil {
				t.Errorf("%s: expected error, got nil", tc.name)
			}
		})
	}
}

func TestOoklaServerListCachesNearbyOnlyAndSkipsFailures(t *testing.T) {
	var calls atomic.Int32
	var shouldFail atomic.Bool
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := calls.Add(1)
		if shouldFail.Load() {
			http.Error(w, "unavailable", http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = fmt.Fprintf(w, `[{"id":"%d","sponsor":"Call %d","name":"City","country":"Country","distance":1,"host":"h:8080"}]`, n, n)
	}))
	defer srv.Close()

	client := tests.New(t)
	start := time.Date(2026, 4, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(start)
	list := ookla.NewServerList(srv.URL)

	// Failures are not cached.
	shouldFail.Store(true)
	if _, err := list.Search(client.Context(), ""); err == nil {
		t.Fatal("expected failure")
	}
	shouldFail.Store(false)

	first, err := list.Search(client.Context(), "")
	if err != nil {
		t.Fatal(err)
	}
	if first[0].ID != 2 {
		t.Fatalf("expected call 2 after failure, got %d", first[0].ID)
	}

	// Mutating returned slice must not corrupt cache.
	first[0].Name = "mutated"

	// Within 10 minutes: cached copy is returned.
	client.Travel(9 * time.Minute)
	second, err := list.Search(client.Context(), "")
	if err != nil {
		t.Fatal(err)
	}
	if second[0].ID != 2 || second[0].Name != "Call 2" {
		t.Fatalf("expected cached call 2, got %+v", second[0])
	}
	if calls.Load() != 2 {
		t.Fatalf("expected 2 HTTP calls, got %d", calls.Load())
	}

	// Non-empty search is never cached.
	if _, err := list.Search(client.Context(), "Quito"); err != nil {
		t.Fatal(err)
	}
	if _, err := list.Search(client.Context(), "Quito"); err != nil {
		t.Fatal(err)
	}
	if calls.Load() != 4 {
		t.Fatalf("expected 4 HTTP calls after two searches, got %d", calls.Load())
	}

	// After 10 minutes: nearby cache expires and fetches fresh.
	client.Travel(2 * time.Minute)
	third, err := list.Search(client.Context(), "")
	if err != nil {
		t.Fatal(err)
	}
	if third[0].ID != 5 {
		t.Fatalf("expected fresh call 5 after TTL, got %d", third[0].ID)
	}
}

func TestOoklaServerListConcurrentCacheAccess(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[{"id":"42","sponsor":"Net","name":"City","country":"Country","distance":5,"host":"h:8080"}]`))
	}))
	defer srv.Close()

	client := tests.New(t)
	list := ookla.NewServerList(srv.URL)

	var wg sync.WaitGroup
	for range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := list.Search(client.Context(), ""); err != nil {
				t.Errorf("concurrent search failed: %v", err)
			}
		}()
	}
	wg.Wait()
}

func TestOoklaServerListWorksWithHTTPFake(t *testing.T) {
	client := tests.New(t)
	fake := httpclienttest.New(client).
		Respond("https://www.speedtest.net/api/js/servers*", httpclienttest.JSON([]map[string]any{
			{"id": "77", "sponsor": "Fake Net", "name": "Testville", "country": "Testland", "distance": 10, "host": "fake:8080"},
		})).
		PreventStrayRequests()

	list := ookla.NewServerList("")
	servers, err := list.Search(client.Context(), "Fake")
	if err != nil {
		t.Fatal(err)
	}
	if len(servers) != 1 || servers[0].ID != 77 || servers[0].DistanceKM != 16 {
		t.Fatalf("unexpected servers: %+v", servers)
	}
	fake.AssertSentCount(1)
}

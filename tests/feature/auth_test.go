package feature_test

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"go.laravel.com/auth/social"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/routing"
	"go.laravel.com/webtest"

	"app/authelia"
	"app/database/factories"
	"app/models"
	"app/routes"
	"app/sessionlimit"
	"app/tests"
)

type endpoint struct{ method, uri string }

func registeredEndpoints() []endpoint {
	router := routing.New()
	routes.Web(router, &config.Config{})

	var endpoints []endpoint
	for _, r := range router.Routes() {
		methods := r.Methods
		if len(methods) == 0 {
			methods = []string{http.MethodGet}
		}
		for _, method := range methods {
			endpoints = append(endpoints, endpoint{method, r.URI})
		}
	}

	return endpoints
}

func TestEveryRegisteredRouteRequiresAuthentication(t *testing.T) {
	allowed := map[endpoint]bool{
		{"GET", "/login"}:                   true,
		{"HEAD", "/login"}:                  true,
		{"GET", "/auth/authelia/redirect"}:  true,
		{"HEAD", "/auth/authelia/redirect"}: true,
		{"GET", "/auth/authelia/callback"}:  true,
		{"HEAD", "/auth/authelia/callback"}: true,
		{"GET", "/{fallback...}"}:           true,
		{"HEAD", "/{fallback...}"}:          true,
	}

	client := tests.New(t)
	checked := 0
	for _, e := range registeredEndpoints() {
		if !allowed[e] {
			checked++
			assertRouteProtected(t, client, e.method, e.uri)
		}
	}
	if checked < 3 {
		t.Fatalf("expected at least 3 protected routes checked, got %d", checked)
	}

	client.Get("/nonexistent-page").AssertStatus(http.StatusNotFound)
}

// needsAdministrator holds for the settings and for everything that is not a read, except the logout.
func (e endpoint) needsAdministrator() bool {
	if e.uri == "/settings" || strings.HasPrefix(e.uri, "/settings/") {
		return true
	}

	return e.method != http.MethodGet && e.method != http.MethodHead && e.uri != "/logout"
}

func TestEveryAdminRouteRefusesViewers(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	server := models.Server{ID: 1234, Name: "Example Net", Selected: true}
	if err := model.Create(client.Context(), &server); err != nil {
		t.Fatal(err)
	}

	checked := 0
	for _, e := range registeredEndpoints() {
		if !e.needsAdministrator() {
			continue
		}
		checked++
		uri := strings.ReplaceAll(e.uri, "{server}", "1234")
		request, err := http.NewRequestWithContext(t.Context(), e.method, uri, nil)
		if err != nil {
			t.Fatal(err)
		}
		request.Header.Set("Sec-Fetch-Site", "same-origin")
		if res := client.WithoutRedirects().Do(request); res.Status != http.StatusForbidden {
			t.Errorf("viewer %s %s answered %d, want 403", e.method, uri, res.Status)
		}
	}
	if checked < 6 {
		t.Fatalf("expected at least 6 routes for administrators, got %d", checked)
	}

	client.AssertDatabaseHas("settings", db.Values{"schedule": "", "timezone": "UTC", "retention_days": nil})
	client.AssertDatabaseHas("servers", db.Values{"id": 1234, "selected": true})
	client.AssertDatabaseCount("results", 0)
}

// assertRouteProtected accepts only the redirect to the login page. A handler that ran for a visitor
// could answer with a redirect or an error of its own.
func assertRouteProtected(t *testing.T, client *laraveltest.Client, method, uri string) {
	t.Helper()
	request, err := http.NewRequestWithContext(t.Context(), method, uri, nil)
	if err != nil {
		t.Fatal(err)
	}
	request.Header.Set("Sec-Fetch-Site", "same-origin")
	res := client.WithoutRedirects().Do(request)
	if location := res.Header.Get("Location"); !strings.HasSuffix(location, "/login") {
		t.Errorf("%s %s answered a visitor with status %d and location %q", method, uri, res.Status, location)
	}
}

func TestVisitorWithoutSessionIsRedirectedAndReturnedToIntendedURL(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	r := models.Result{
		StartedAt:   time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC),
		Status:      models.Completed,
		Trigger:     models.Scheduled,
		DownloadBPS: int64Ptr(123_456_789),
	}
	if err := model.Create(ctx, &r); err != nil {
		t.Fatal(err)
	}

	client.WithoutRedirects().
		Get("/results?page=2").
		AssertRedirect("/login").
		AssertDontSee("123456789")

	browser := client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-reader-1",
		Nickname: "maya",
		Raw:      map[string]any{"groups": []any{"family"}},
	})
	browser.WithoutRedirects().
		Get("/auth/authelia/callback").
		AssertRedirect("/results?page=2")

	client.Get("/results?page=2").
		AssertOK().
		AssertInertia("Results/Index").
		AssertProp("auth.user.username", "maya").
		AssertProp("auth.user.role", "user")
}

func TestHealthCheckIsPublicAndContainsNoAppData(t *testing.T) {
	client := tests.New(t)
	res := client.Get("/up").AssertOK()
	res.AssertDontSee("users").AssertDontSee("results").AssertDontSee("download_bps")
}

func TestFirstLoginRenamedAccountAndSameUsernameDifferentSubject(t *testing.T) {
	client := tests.New(t)

	// First login creates user with subject, username, and role.
	client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-1",
		Nickname: "elena",
		Raw:      map[string]any{"groups": []any{"speedtest-admins"}},
	}).Get("/auth/authelia/callback")

	client.AssertDatabaseHas("users", db.Values{
		"subject":  "sub-1",
		"username": "elena",
		"role":     "admin",
	})

	// Renamed account updates username on same user row.
	client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-1",
		Nickname: "elena-new",
		Raw:      map[string]any{"groups": []any{"speedtest-admins"}},
	}).Get("/auth/authelia/callback")

	client.AssertDatabaseCount("users", 1)
	client.AssertDatabaseHas("users", db.Values{
		"subject":  "sub-1",
		"username": "elena-new",
		"role":     "admin",
	})

	// Different subject with the same username creates a separate user.
	client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-2",
		Nickname: "elena-new",
		Raw:      map[string]any{"groups": []any{"guests"}},
	}).Get("/auth/authelia/callback")

	client.AssertDatabaseCount("users", 2)
	client.AssertDatabaseHas("users", db.Values{
		"subject":  "sub-2",
		"username": "elena-new",
		"role":     "user",
	})

	// Empty preferred_username falls back to subject.
	client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-3",
		Nickname: "",
		Raw:      map[string]any{},
	}).Get("/auth/authelia/callback")

	client.AssertDatabaseHas("users", db.Values{
		"subject":  "sub-3",
		"username": "sub-3",
		"role":     "user",
	})
}

func TestRoleUpdatesAtEveryLoginAndIgnoresSimilarGroups(t *testing.T) {
	client := tests.New(t)

	client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-role",
		Nickname: "nico",
		Raw:      map[string]any{"groups": []any{"speedtest-admins"}},
	}).Get("/auth/authelia/callback")

	client.Get("/").AssertOK().
		AssertProp("auth.user.role", "admin")

	// Removed from group -> user.
	client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-role",
		Nickname: "nico",
		Raw:      map[string]any{"groups": []any{"admins", "speedtest-admins-old"}},
	}).Get("/auth/authelia/callback")

	client.Get("/").AssertOK().
		AssertProp("auth.user.role", "user")
}

func TestLoginReplacesExistingSessionAndChangesSessionID(t *testing.T) {
	client := tests.New(t)
	first := client.Create(factories.User, func(u *models.User) {
		u.Subject = "sub-first"
		u.Username = "first-user"
		u.Role = models.RoleAdmin
	})

	client.WithSession(map[string]any{
		sessionlimit.LoginAtKey: time.Now().UTC().Format(time.RFC3339Nano),
		"old_marker":            "must-be-cleared",
	}).ActingAs(&first)

	before := client.Get("/").AssertOK()
	oldID := before.Request.Session().ID()

	res := client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-second",
		Nickname: "second-user",
		Raw:      map[string]any{"groups": []any{}},
	}).Get("/auth/authelia/callback").
		AssertSessionMissing("old_marker")

	newID := res.Request.Session().ID()
	if oldID == "" || newID == "" || oldID == newID {
		t.Fatalf("expected session ID to change at login: old=%q new=%q", oldID, newID)
	}

	client.Get("/").AssertOK().
		AssertProp("auth.user.username", "second-user").
		AssertProp("auth.user.role", "user")
}

func TestSharedAuthUserPropExposesOnlyUsernameAndRole(t *testing.T) {
	guest := tests.New(t)
	guest.Get("/login").AssertOK().
		AssertInertia("Login").
		AssertProp("auth.user", nil)

	signedIn := tests.SignedIn(t, models.RoleAdmin)
	signedIn.Get("/").AssertOK().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("auth", func(authProp *webtest.JSON) {
				authProp.Scope("user", func(u *webtest.JSON) {
					u.Has("username").Has("role").Missing("id").Missing("subject").Missing("created_at").Missing("updated_at")
				})
			})
		})
}

func TestLoginPageRedirectsSignedInUserToHome(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	client.WithoutRedirects().Get("/login").AssertRedirect("/")
}

func TestRedirectIntendedRejectsExternalURL(t *testing.T) {
	for _, bad := range []string{"https://evil.example/phish", "//evil.example/phish", `/\evil.example`, "http://localhost//evil.example", "javascript:alert(1)"} {
		t.Run(bad, func(t *testing.T) {
			client := tests.New(t)
			client.WithSession(map[string]any{"url.intended": bad}).
				FakeSocial(authelia.Provider, &social.Profile{
					ID:       "sub-safe",
					Nickname: "sam",
				}).
				WithoutRedirects().
				Get("/auth/authelia/callback").
				AssertRedirect("/")
		})
	}
}

func TestLoginNotConfigured(t *testing.T) {
	cases := []struct {
		name string
		env  map[string]string
	}{
		{"all missing", map[string]string{"AUTHELIA_URL": "", "AUTHELIA_CLIENT_ID": "", "AUTHELIA_CLIENT_SECRET": ""}},
		{"missing secret", map[string]string{"AUTHELIA_URL": "http://localhost:9091", "AUTHELIA_CLIENT_ID": "cid", "AUTHELIA_CLIENT_SECRET": ""}},
		{"missing url", map[string]string{"AUTHELIA_URL": "", "AUTHELIA_CLIENT_ID": "cid", "AUTHELIA_CLIENT_SECRET": "sec"}},
		{"missing client id", map[string]string{"AUTHELIA_URL": "http://localhost:9091", "AUTHELIA_CLIENT_ID": "", "AUTHELIA_CLIENT_SECRET": "sec"}},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			client := tests.New(t, laraveltest.Env(tc.env))

			client.Get("/login").
				AssertOK().
				AssertInertia("Login").
				AssertProp("configured", false)

			client.WithoutRedirects().
				Get("/auth/authelia/redirect").
				AssertRedirect("/login")

			client.Get("/login").
				AssertOK().
				AssertProp("status", "Login is not configured.")

			client.WithoutRedirects().Get("/").AssertRedirect("/login")
		})
	}
}

func TestDeniedCallbackRedirectsWithMessageAndKeepsExistingSession(t *testing.T) {
	client := tests.New(t)

	// Unauthenticated denied login creates no user or session.
	client.FakeSocialDenied(authelia.Provider).
		WithoutRedirects().
		Get("/auth/authelia/callback").
		AssertRedirect("/login")

	client.AssertDatabaseCount("users", 0)
	client.Get("/login").AssertOK().
		AssertProp("status", "The login was not completed. Please try again.")

	// Existing signed-in session stays intact on denied callback.
	signedIn := tests.SignedIn(t, models.RoleUser)
	signedIn.FakeSocialDenied(authelia.Provider).
		WithoutRedirects().
		Get("/auth/authelia/callback").
		AssertRedirect("/login")

	signedIn.Get("/").AssertOK()
}

func TestLogoutEndsSessionAndRefusesCrossSitePost(t *testing.T) {
	client := tests.SignedIn(t, models.RoleUser)
	home := client.Get("/").AssertOK()

	// Cross-site POST /logout is refused by CSRF protection and user stays signed in.
	client.WithHeader("Sec-Fetch-Site", "cross-site").
		Post("/logout", nil).
		AssertStatus(http.StatusForbidden)
	client.Get("/").AssertOK()

	oldSession := findSessionCookie(t, home.Header.Values("Set-Cookie"))

	// Same-origin logout succeeds.
	client.WithHeader("Sec-Fetch-Site", "same-origin").
		WithoutRedirects().
		Post("/logout", nil).
		AssertRedirect("/login")

	client.WithoutRedirects().Get("/").AssertRedirect("/login")

	// Old session cookie no longer works on a new browser.
	stale := client.NewBrowser().WithCookie(oldSession.Name, oldSession.Value)
	stale.WithoutRedirects().Get("/").AssertRedirect("/login")
}

// A browser sends a cross-site form without the session cookie. A new cookie in the answer would
// replace the visitor's session, which signs them out all the same.
func TestCrossSitePostSetsNoCookie(t *testing.T) {
	for _, site := range []string{"cross-site", "same-site"} {
		request, err := http.NewRequestWithContext(t.Context(), http.MethodPost, "/logout", nil)
		if err != nil {
			t.Fatal(err)
		}
		request.Header.Set("Sec-Fetch-Site", site)
		res := tests.New(t).Do(request)
		res.AssertStatus(http.StatusForbidden)
		if cookies := res.Header.Values("Set-Cookie"); len(cookies) != 0 {
			t.Errorf("the refused %s request set %d cookies", site, len(cookies))
		}
	}
}

func TestSessionEndsAfterTwelveHoursEvenWithMinuteRefreshes(t *testing.T) {
	client := tests.New(t)
	start := time.Date(2026, 6, 1, 8, 0, 0, 0, time.UTC)
	client.TravelTo(start)

	client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-clock",
		Nickname: "tomas",
	}).Get("/auth/authelia/callback")

	// Refresh every minute for 11h59m: session stays valid.
	for i := 1; i < 12*60; i++ {
		client.TravelTo(start.Add(time.Duration(i) * time.Minute))
		client.Get("/").AssertOK()
	}

	// At 12h exactly: session expires and redirects to /login without sign-out notice.
	client.TravelTo(start.Add(12 * time.Hour))
	client.WithoutRedirects().Get("/").AssertRedirect("/login")
	client.Get("/login").AssertOK().
		AssertProp("autheliaLogoutURL", nil)
}

func signInViaCallback(client *laraveltest.Client) {
	client.FakeSocial(authelia.Provider, &social.Profile{
		ID:       "sub-signout-test",
		Nickname: "maya",
	}).Get("/auth/authelia/callback")
}

func TestSignOutSetsAutheliaLogoutURLForOnePage(t *testing.T) {
	var hits atomic.Int64
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		hits.Add(1)
		http.NotFound(w, nil)
	}))
	defer provider.Close()

	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_URL":                "https://speedtest.example.com/",
		"AUTHELIA_URL":           provider.URL + "/",
		"AUTHELIA_CLIENT_ID":     "test-client-id",
		"AUTHELIA_CLIENT_SECRET": "test-client-secret",
	}))

	// First visit has no logout URL.
	client.Get("/login").AssertOK().
		AssertProp("autheliaLogoutURL", nil)

	signInViaCallback(client)
	home := client.Get("/").AssertOK()
	oldSession := findSessionCookie(t, home.Header.Values("Set-Cookie"))

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		WithoutRedirects().
		Post("/logout", nil).
		AssertRedirect("/login").
		AssertSessionHas("signed_out", true)

	if hits.Load() != 0 {
		t.Fatalf("signing out contacted Authelia %d times, want 0", hits.Load())
	}

	want := provider.URL + "/logout?rd=" + url.QueryEscape("https://speedtest.example.com/login")
	client.Get("/login").AssertOK().
		AssertProp("autheliaLogoutURL", want)

	// Reload clears the one-time notice.
	client.Get("/login").AssertOK().
		AssertProp("autheliaLogoutURL", nil)

	// Old session cookie is really ended.
	stale := client.NewBrowser().WithCookie(oldSession.Name, oldSession.Value)
	stale.WithoutRedirects().Get("/").AssertRedirect("/login")
}

func TestSignOutWithoutAutheliaConfiguredHasNoLogoutURL(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"AUTHELIA_URL":           "",
		"AUTHELIA_CLIENT_ID":     "",
		"AUTHELIA_CLIENT_SECRET": "",
	}))
	signInViaCallback(client)

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		WithoutRedirects().
		Post("/logout", nil).
		AssertRedirect("/login")

	client.Get("/login").AssertOK().
		AssertProp("configured", false).
		AssertProp("autheliaLogoutURL", nil)
}

func TestFailedLoginAfterSignOutShowsOnlyFailure(t *testing.T) {
	for _, openLoginBetween := range []bool{false, true} {
		name := "without opening login"
		if openLoginBetween {
			name = "after opening login"
		}
		t.Run(name, func(t *testing.T) {
			client := tests.New(t, laraveltest.Env(map[string]string{
				"APP_URL":                "https://speedtest.example.com",
				"AUTHELIA_URL":           "https://auth.example.com",
				"AUTHELIA_CLIENT_ID":     "test-client-id",
				"AUTHELIA_CLIENT_SECRET": "test-client-secret",
			}))
			signInViaCallback(client)

			client.WithHeader("Sec-Fetch-Site", "same-origin").
				WithoutRedirects().
				Post("/logout", nil).
				AssertRedirect("/login")

			if openLoginBetween {
				want := "https://auth.example.com/logout?rd=" + url.QueryEscape("https://speedtest.example.com/login")
				client.Get("/login").AssertOK().
					AssertProp("autheliaLogoutURL", want)
			}

			client.FakeSocialDenied(authelia.Provider).
				WithoutRedirects().
				Get("/auth/authelia/callback").
				AssertRedirect("/login")

			client.Get("/login").AssertOK().
				AssertProp("status", "The login was not completed. Please try again.").
				AssertProp("autheliaLogoutURL", nil)
		})
	}
}

func findSessionCookie(t *testing.T, headers []string) *http.Cookie {
	t.Helper()
	for _, raw := range headers {
		if c, err := http.ParseSetCookie(raw); err == nil && strings.Contains(c.Name, "session") {
			return c
		}
	}
	t.Fatal("expected session cookie")

	return nil
}

func TestSessionLimitTreatsMissingOrUnreadableLoginTimeAsExpired(t *testing.T) {
	for _, tc := range []struct {
		name    string
		session map[string]any
	}{
		{"missing", map[string]any{}},
		{"unreadable", map[string]any{sessionlimit.LoginAtKey: "not-a-timestamp"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			client := tests.New(t)
			user := client.Create(factories.User)
			client.WithSession(tc.session).ActingAs(&user)

			client.WithoutRedirects().Get("/").AssertRedirect("/login")
		})
	}
}

func TestCallbackAgainstLocalOIDCServer(t *testing.T) {
	var (
		exchangeStatus int
		exchangeBody   string
		userStatus     int
		userBody       string
	)

	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/oidc/token":
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(exchangeStatus)
			_, _ = w.Write([]byte(exchangeBody))
		case "/api/oidc/userinfo":
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(userStatus)
			_, _ = w.Write([]byte(userBody))
		default:
			http.NotFound(w, r)
		}
	}))
	defer provider.Close()

	newOIDCClient := func(t *testing.T) *laraveltest.Client {
		t.Helper()
		return tests.New(t, laraveltest.Env(map[string]string{
			"AUTHELIA_URL":           provider.URL,
			"AUTHELIA_CLIENT_ID":     "test-client-id",
			"AUTHELIA_CLIENT_SECRET": "super-secret-value-xyz",
		}))
	}

	startLogin := func(t *testing.T, client *laraveltest.Client) string {
		t.Helper()
		res := client.WithoutRedirects().Get("/auth/authelia/redirect")
		res.AssertStatus(http.StatusFound)
		loc, err := url.Parse(res.Header.Get("Location"))
		if err != nil {
			t.Fatal(err)
		}
		return loc.Query().Get("state")
	}

	t.Run("wrong state", func(t *testing.T) {
		client := newOIDCClient(t)
		_ = startLogin(t, client)

		client.WithoutRedirects().
			Get("/auth/authelia/callback?code=abc&state=wrong-state").
			AssertRedirect("/login")

		client.Get("/login").AssertOK().
			AssertProp("status", "The login could not be verified or has expired. Please try again.")
		client.AssertDatabaseCount("users", 0)
	})

	t.Run("replayed answer", func(t *testing.T) {
		exchangeStatus, exchangeBody = http.StatusOK, `{"access_token":"tok-1","token_type":"Bearer"}`
		userStatus, userBody = http.StatusOK, `{"sub":"sub-replay","preferred_username":"ana","groups":[]}`

		client := newOIDCClient(t)
		state := startLogin(t, client)
		cb := "/auth/authelia/callback?code=code-1&state=" + url.QueryEscape(state)

		client.WithoutRedirects().Get(cb).AssertRedirect("/")
		client.WithoutRedirects().Get(cb).
			AssertRedirect("/login").
			AssertSessionHas("status", "The login could not be verified or has expired. Please try again.")
	})

	t.Run("callback error does not leak error description or secret", func(t *testing.T) {
		var logBuf bytes.Buffer
		prev := slog.Default()
		slog.SetDefault(slog.New(slog.NewTextHandler(&logBuf, nil)))
		defer slog.SetDefault(prev)

		client := newOIDCClient(t)
		state := startLogin(t, client)

		client.WithoutRedirects().
			Get("/auth/authelia/callback?error=server_error&error_description=secret-token-leak-999&state=" + url.QueryEscape(state)).
			AssertRedirect("/login")

		client.Get("/login").AssertOK().
			AssertProp("status", "Authelia is not available right now. Please try again later.").
			AssertDontSee("secret-token-leak-999").
			AssertDontSee("super-secret-value-xyz")

		if strings.Contains(logBuf.String(), "secret-token-leak-999") || strings.Contains(logBuf.String(), "super-secret-value-xyz") {
			t.Fatalf("log leaked sensitive detail: %s", logBuf.String())
		}
	})

	t.Run("token endpoint error does not leak body or secret", func(t *testing.T) {
		var logBuf bytes.Buffer
		prev := slog.Default()
		slog.SetDefault(slog.New(slog.NewTextHandler(&logBuf, nil)))
		defer slog.SetDefault(prev)

		exchangeStatus, exchangeBody = http.StatusInternalServerError, `{"raw":"internal-provider-marker-888"}`
		client := newOIDCClient(t)
		state := startLogin(t, client)

		client.WithoutRedirects().
			Get("/auth/authelia/callback?code=code-err&state=" + url.QueryEscape(state)).
			AssertRedirect("/login")

		client.Get("/login").AssertOK().
			AssertProp("status", "Authelia is not available right now. Please try again later.").
			AssertDontSee("internal-provider-marker-888").
			AssertDontSee("super-secret-value-xyz")

		if strings.Contains(logBuf.String(), "internal-provider-marker-888") || strings.Contains(logBuf.String(), "super-secret-value-xyz") {
			t.Fatalf("log leaked sensitive detail: %s", logBuf.String())
		}
	})

	t.Run("userinfo without sub", func(t *testing.T) {
		exchangeStatus, exchangeBody = http.StatusOK, `{"access_token":"tok-nosub","token_type":"Bearer"}`
		userStatus, userBody = http.StatusOK, `{"preferred_username":"nosub","groups":["speedtest-admins"]}`

		client := newOIDCClient(t)
		state := startLogin(t, client)

		client.WithoutRedirects().
			Get("/auth/authelia/callback?code=code-nosub&state=" + url.QueryEscape(state)).
			AssertRedirect("/login")

		client.Get("/login").AssertOK().
			AssertProp("status", "Authelia is not available right now. Please try again later.")
		client.AssertDatabaseCount("users", 0)
	})

	t.Run("userinfo with unusual groups grants only user role", func(t *testing.T) {
		cases := []any{
			"speedtest-admins",
			123,
			[]any{"speedtest-admins", 456},
		}
		for _, groups := range cases {
			payload, err := json.Marshal(map[string]any{
				"sub":                "sub-weird",
				"preferred_username": "weird",
				"groups":             groups,
			})
			if err != nil {
				t.Fatal(err)
			}
			exchangeStatus, exchangeBody = http.StatusOK, `{"access_token":"tok-weird","token_type":"Bearer"}`
			userStatus, userBody = http.StatusOK, string(payload)

			client := newOIDCClient(t)
			state := startLogin(t, client)

			client.WithoutRedirects().
				Get("/auth/authelia/callback?code=code-weird&state=" + url.QueryEscape(state)).
				AssertRedirect("/")

			client.Get("/").AssertOK().
				AssertProp("auth.user.role", "user")
		}
	})

	t.Run("unreachable provider", func(t *testing.T) {
		dead := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
		deadURL := dead.URL
		dead.Close()

		client := tests.New(t, laraveltest.Env(map[string]string{
			"AUTHELIA_URL":           deadURL,
			"AUTHELIA_CLIENT_ID":     "test-client-id",
			"AUTHELIA_CLIENT_SECRET": "super-secret-value-xyz",
		}))
		state := startLogin(t, client)

		client.WithoutRedirects().
			Get("/auth/authelia/callback?code=code-dead&state=" + url.QueryEscape(state)).
			AssertRedirect("/login")

		client.Get("/login").AssertOK().
			AssertProp("status", "Authelia is not available right now. Please try again later.").
			AssertDontSee("super-secret-value-xyz")
	})
}

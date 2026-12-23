package feature_test

import (
	"net/http"
	"slices"
	"strings"
	"testing"

	"go.laravel.com/laraveltest"

	"app/tests"
)

func TestTrustedProxySetsRedirectSchemeAndSecureCookie(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"TRUSTED_PROXIES": "10.42.0.0/16, 192.168.1.10",
		"APP_URL":         "https://speedtest.example.com",
	}))

	res := client.
		WithoutRedirects().
		WithIP("10.42.0.5").
		WithHeader("X-Forwarded-Proto", "https").
		WithHeader("X-Forwarded-For", "203.0.113.10").
		Get("/")

	res.AssertStatus(http.StatusFound)
	location := res.Header.Get("Location")
	if !strings.HasPrefix(location, "https://") {
		t.Fatalf("expected https redirect from trusted proxy, got Location=%q", location)
	}
	if !hasSecureSessionCookie(res.Header) {
		t.Fatalf("expected Secure session cookie from trusted proxy, got %v", res.Header.Values("Set-Cookie"))
	}
}

func TestUntrustedSenderForwardedHeadersAreIgnored(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"TRUSTED_PROXIES": "10.42.0.0/16",
		"APP_URL":         "http://speedtest.example.com",
	}))

	res := client.
		WithoutRedirects().
		WithIP("198.51.100.7").
		WithHeader("X-Forwarded-Proto", "https").
		WithHeader("X-Forwarded-For", "203.0.113.10").
		Get("/")

	res.AssertStatus(http.StatusFound)
	location := res.Header.Get("Location")
	if !strings.HasPrefix(location, "http://") {
		t.Fatalf("expected http redirect for untrusted sender, got Location=%q", location)
	}
	if hasSecureSessionCookie(res.Header) {
		t.Fatalf("expected non-Secure session cookie for untrusted sender, got %v", res.Header.Values("Set-Cookie"))
	}
}

func TestDefaultConfigurationTrustsNoProxy(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_URL": "http://speedtest.example.com",
	}))

	res := client.
		WithoutRedirects().
		WithIP("10.42.0.5").
		WithHeader("X-Forwarded-Proto", "https").
		Get("/")

	res.AssertStatus(http.StatusFound)
	location := res.Header.Get("Location")
	if !strings.HasPrefix(location, "http://") {
		t.Fatalf("expected http redirect with empty TRUSTED_PROXIES, got Location=%q", location)
	}
	if hasSecureSessionCookie(res.Header) {
		t.Fatalf("expected non-Secure session cookie with empty TRUSTED_PROXIES, got %v", res.Header.Values("Set-Cookie"))
	}
}

func hasSecureSessionCookie(header http.Header) bool {
	response := http.Response{Header: header}

	return slices.ContainsFunc(response.Cookies(), func(cookie *http.Cookie) bool {
		return strings.HasSuffix(cookie.Name, "_session") && cookie.Secure
	})
}

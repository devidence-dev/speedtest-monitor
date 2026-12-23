package bootstrap_test

import (
	"strings"
	"testing"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/bootstrap"
)

const testAppKey = "base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="

func startApp(env map[string]string) (*laravel.App, error) {
	opts := bootstrap.Options()
	opts.Env = config.NewEnv(env)
	return laravel.New(opts)
}

func assertStartResult(t *testing.T, env map[string]string, wantErr string) {
	t.Helper()
	app, err := startApp(env)
	if app != nil {
		t.Cleanup(func() { _ = app.Close() })
	}
	if wantErr == "" {
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		return
	}
	if err == nil {
		t.Fatalf("expected error mentioning %q, got nil", wantErr)
	}
	if !strings.Contains(err.Error(), wantErr) {
		t.Fatalf("expected error mentioning %q, got %q", wantErr, err.Error())
	}
}

func TestTrustedProxiesConfiguration(t *testing.T) {
	tests := []struct {
		name    string
		proxies string
		wantErr string
	}{
		{name: "empty", proxies: ""},
		{name: "whitespace only", proxies: "   "},
		{name: "single network", proxies: "10.42.0.0/16"},
		{name: "multiple with spaces", proxies: " 10.42.0.0/16 , 192.168.1.10 , fd00::/48 "},
		{name: "invalid cidr", proxies: "10.42.0.0/99", wantErr: "TRUSTED_PROXIES"},
		{name: "invalid entry in list", proxies: "10.42.0.0/16, not-an-address", wantErr: "TRUSTED_PROXIES"},
		{name: "wildcard alone", proxies: "*", wantErr: "TRUSTED_PROXIES"},
		{name: "wildcard in list", proxies: "10.42.0.0/16, *", wantErr: "TRUSTED_PROXIES"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			assertStartResult(t, map[string]string{
				"APP_ENV":         "testing",
				"DATABASE_URL":    "sqlite::memory:",
				"TRUSTED_PROXIES": tc.proxies,
			}, tc.wantErr)
		})
	}
}

func TestAppKeyRequirement(t *testing.T) {
	tests := []struct {
		name    string
		env     map[string]string
		wantErr string
	}{
		{
			name:    "unset env defaults to production and rejects missing key",
			env:     map[string]string{"DATABASE_URL": "sqlite::memory:"},
			wantErr: "APP_KEY",
		},
		{
			name:    "production rejects empty key",
			env:     map[string]string{"APP_ENV": "production", "APP_KEY": "", "DATABASE_URL": "sqlite::memory:"},
			wantErr: "APP_KEY",
		},
		{
			name:    "production rejects whitespace key",
			env:     map[string]string{"APP_ENV": "production", "APP_KEY": "   ", "DATABASE_URL": "sqlite::memory:"},
			wantErr: "APP_KEY",
		},
		{
			name: "production accepts valid key",
			env:  map[string]string{"APP_ENV": "production", "APP_KEY": testAppKey, "DATABASE_URL": "sqlite::memory:"},
		},
		{
			name: "local allows missing key",
			env:  map[string]string{"APP_ENV": "local", "DATABASE_URL": "sqlite::memory:"},
		},
		{
			name: "testing allows missing key",
			env:  map[string]string{"APP_ENV": "testing", "DATABASE_URL": "sqlite::memory:"},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			assertStartResult(t, tc.env, tc.wantErr)
		})
	}
}

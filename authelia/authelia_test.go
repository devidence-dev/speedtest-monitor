package authelia

import (
	"testing"

	"go.laravel.com/config"

	"app/models"
)

func TestParseURL(t *testing.T) {
	cases := []struct {
		name       string
		raw        string
		production bool
		want       string
		wantErr    bool
	}{
		{"empty in production", "", true, "", false},
		{"empty in local", "", false, "", false},
		{"https in production", "https://auth.example.com/", true, "https://auth.example.com", false},
		{"http in production refused", "http://auth.example.com", true, "", true},
		{"http in local allowed", "http://localhost:9091/", false, "http://localhost:9091", false},
		{"https in local allowed", "https://auth.example.com", false, "https://auth.example.com", false},
		{"ftp refused", "ftp://auth.example.com", false, "", true},
		{"javascript refused", "javascript:alert(1)", false, "", true},
		{"missing host refused", "https://", true, "", true},
		{"not a url refused", "not-a-url", false, "", true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := parseURL(tc.raw, tc.production)
			if (err != nil) != tc.wantErr {
				t.Fatalf("parseURL(%q, %v) error = %v, wantErr %v", tc.raw, tc.production, err, tc.wantErr)
			}
			if got != tc.want {
				t.Errorf("parseURL(%q, %v) = %q, want %q", tc.raw, tc.production, got, tc.want)
			}
		})
	}
}

func TestLogoutURL(t *testing.T) {
	cases := []struct {
		name     string
		baseURL  string
		returnTo string
		want     string
	}{
		{
			name:     "escapes return address",
			baseURL:  "https://auth.example.com",
			returnTo: "https://speedtest.example.com/login?a=1&b=2",
			want:     "https://auth.example.com/logout?rd=https%3A%2F%2Fspeedtest.example.com%2Flogin%3Fa%3D1%26b%3D2",
		},
		{
			name:     "trailing slash changes nothing",
			baseURL:  "https://auth.example.com/",
			returnTo: "https://speedtest.example.com/login",
			want:     "https://auth.example.com/logout?rd=https%3A%2F%2Fspeedtest.example.com%2Flogin",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			client, err := FromEnv(config.NewEnv(map[string]string{
				"APP_ENV":      "production",
				"AUTHELIA_URL": tc.baseURL,
			}))
			if err != nil {
				t.Fatalf("FromEnv() error = %v", err)
			}
			if got := client.LogoutURL(tc.returnTo); got != tc.want {
				t.Errorf("LogoutURL(%q) = %q, want %q", tc.returnTo, got, tc.want)
			}
		})
	}
}

func TestRole(t *testing.T) {
	cases := []struct {
		name       string
		raw        map[string]any
		adminGroup string
		want       models.Role
	}{
		{
			name:       "member in any slice",
			raw:        map[string]any{"groups": []any{"readers", "speedtest-admins"}},
			adminGroup: "speedtest-admins",
			want:       models.RoleAdmin,
		},
		{
			name:       "not a member",
			raw:        map[string]any{"groups": []any{"readers", "family"}},
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "empty list",
			raw:        map[string]any{"groups": []any{}},
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "similar group names",
			raw:        map[string]any{"groups": []any{"admins", "speedtest-admins-old", "my-speedtest-admins"}},
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "different case",
			raw:        map[string]any{"groups": []any{"Speedtest-Admins", "SPEEDTEST-ADMINS"}},
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "missing groups",
			raw:        map[string]any{"sub": "user-1"},
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "nil raw claims",
			raw:        nil,
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "groups is a string",
			raw:        map[string]any{"groups": "speedtest-admins"},
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "groups is a number",
			raw:        map[string]any{"groups": 42},
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "groups is a mixed list",
			raw:        map[string]any{"groups": []any{"speedtest-admins", 42}},
			adminGroup: "speedtest-admins",
			want:       models.RoleUser,
		},
		{
			name:       "empty admin group",
			raw:        map[string]any{"groups": []any{"speedtest-admins"}},
			adminGroup: "",
			want:       models.RoleUser,
		},
		{
			name:       "custom admin group",
			raw:        map[string]any{"groups": []any{"net-ops"}},
			adminGroup: "net-ops",
			want:       models.RoleAdmin,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := (Client{adminGroup: tc.adminGroup}).Role(tc.raw); got != tc.want {
				t.Errorf("Role(%v) with group %q = %q, want %q", tc.raw, tc.adminGroup, got, tc.want)
			}
		})
	}
}

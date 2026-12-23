package tests

import (
	"testing"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/laraveltest"

	"app/bootstrap"
	"app/database/factories"
	"app/models"
	"app/sessionlimit"
)

func New(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	with = append([]laraveltest.Option{
		laraveltest.Env(map[string]string{
			"APP_ENV":              "testing",
			"APP_DEBUG":            "true",
			"BCRYPT_ROUNDS":        "4",
			"BROADCAST_CONNECTION": "discard",
			"CACHE_STORE":          "memory",
			"DATABASE_URL":         "sqlite::memory:",
			"FEATURE_STORE":        "memory",
			"INERTIA_SSR":          "false",
			"MAIL_MAILER":          "log",
			"OTEL_SDK_DISABLED":    "true",
			"OOKLA_SERVERS_URL":    "http://127.0.0.1:0/servers",
			"QUEUE_CONNECTION":     "sync",
			"SEARCH_ENGINE":        "database",
			"SESSION_DRIVER":       "memory",
			"SMS_SENDER":           "log",
			"WORKFLOW_STORE":       "memory",
		}),
		laraveltest.RefreshDatabase,
	}, with...)

	return laraveltest.New(t, bootstrap.Options(), with...)
}

func SignedIn(t testing.TB, role models.Role, with ...laraveltest.Option) *laraveltest.Client {
	t.Helper()
	client := New(t, with...)
	created := client.Create(factories.User, func(u *models.User) {
		u.Role = role
	})
	loginAt := date.Now(client.Context()).UTC().Format(time.RFC3339Nano)

	return client.
		WithSession(map[string]any{sessionlimit.LoginAtKey: loginAt}).
		ActingAs(&created)
}

package sessionlimit

import (
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/inertia"
	"go.laravel.com/web"
)

const (
	MaxAge     = 12 * time.Hour
	LoginAtKey = "auth_login_at"
)

// RecordLogin saves the current application time in the session so Enforce can
// end the session after MaxAge regardless of activity.
func RecordLogin(r *web.Request) {
	r.Session().Put(LoginAtKey, date.Now(r).UTC().Format(time.RFC3339Nano))
}

// Enforce logs out any session whose recorded login time is missing,
// unreadable, or at least MaxAge old on the application clock.
type Enforce struct{}

func (Enforce) Handle(r *web.Request, next web.Next) *web.Response {
	if !auth.Check(r) {
		return next(r)
	}
	if !isExpired(r) {
		return next(r)
	}
	if err := auth.LogoutCurrentDevice(r); err != nil {
		return web.Fail(err)
	}
	inertia.ClearHistory(r)

	return next(r)
}

func isExpired(r *web.Request) bool {
	if !r.HasSession() {
		return true
	}
	raw, ok := r.Session().Value[string](LoginAtKey)
	if !ok || raw == "" {
		return true
	}
	loginAt, err := time.Parse(time.RFC3339Nano, raw)
	if err != nil {
		return true
	}

	return !date.Now(r).Before(loginAt.Add(MaxAge))
}

package sessions

import (
	"cmp"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/auth/social"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/authelia"
	"app/models"
	"app/services"
	"app/sessionlimit"
)

const (
	intendedKey  = "url.intended"
	statusKey    = "status"
	signedOutKey = "signed_out"

	msgNotCompleted  = "The login was not completed. Please try again."
	msgTryAgain      = "The login could not be verified or has expired. Please try again."
	msgUnavailable   = "Authelia is not available right now. Please try again later."
	msgNotConfigured = "Login is not configured."
	loginPath        = "/login"
)

func Create(r *web.Request) *web.Response {
	if auth.Check(r) {
		return web.Redirect("/")
	}
	client := services.From(r).Authelia
	var logoutURL *string
	signedOut, _ := r.Session().Value[bool](signedOutKey)
	if signedOut && client.Configured() {
		target := client.LogoutURL(config.From(r).App.URL + loginPath)
		logoutURL = &target
	}

	return inertia.Render("Login", inertia.Props{
		"configured":        client.Configured(),
		"autheliaLogoutURL": logoutURL,
	})
}

func Redirect(r *web.Request) *web.Response {
	res := social.Redirect(r, authelia.Provider)
	if res.Status == http.StatusNotFound {
		r.Session().Flash(statusKey, msgNotConfigured)

		return web.Redirect(loginPath)
	}

	return res
}

func Callback(r *web.Request) *web.Response {
	profile, err := social.User(r, authelia.Provider)
	if err != nil {
		return failLogin(r, err)
	}
	user, _, err := model.UpdateOrCreate[models.User](r,
		db.Values{"subject": profile.ID},
		db.Values{
			"username": cmp.Or(profile.Nickname, profile.ID),
			"role":     services.From(r).Authelia.Role(profile.Raw),
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	intended := safeIntendedURL(r)
	r.Session().Invalidate()
	if err := auth.Login(r, &user, false); err != nil {
		return web.Fail(err)
	}
	sessionlimit.RecordLogin(r)
	if intended != "" {
		r.Session().Put(intendedKey, intended)
	}

	return auth.RedirectIntended("/")
}

func Destroy(r *web.Request) *web.Response {
	if err := auth.LogoutCurrentDevice(r); err != nil {
		return web.Fail(err)
	}
	// Flash after logout so the mark survives session invalidation.
	r.Session().Flash(signedOutKey, true)
	inertia.ClearHistory(r)

	return web.Redirect(loginPath)
}

func failLogin(r *web.Request, err error) *web.Response {
	reason, msg := classifyLoginError(err)
	slog.WarnContext(r, "authelia login failed", "reason", reason)
	r.Session().Flash(statusKey, msg)

	return web.Redirect(loginPath)
}

// classifyLoginError maps framework social errors to a fixed log reason and
// a plain-English user message. ProviderError.Reason is intentionally omitted
// because go.laravel.com/auth/social includes raw response bodies and callback
// error_description values in it.
func classifyLoginError(err error) (reason, message string) {
	switch {
	case errors.Is(err, social.ErrDenied):
		return "denied", msgNotCompleted
	case errors.Is(err, social.ErrInvalidState):
		return "invalid_state", msgTryAgain
	case errors.Is(err, social.ErrNotConfigured):
		return "not_configured", msgNotConfigured
	}
	if _, ok := errors.AsType[*social.ProviderError](err); ok {
		return "provider_error", msgUnavailable
	}

	return "unexpected_error", msgUnavailable
}

// safeIntendedURL returns the path the visitor asked for before the login, or an empty string when it
// is not an address of this application. A path that starts with two slashes is another site.
func safeIntendedURL(r *web.Request) string {
	raw, _ := r.Session().Value[string](intendedKey)
	intended, err := url.Parse(raw)
	if err != nil || !strings.EqualFold(intended.Host, r.Host) {
		return ""
	}
	path := intended.RequestURI()
	if !strings.HasPrefix(path, "/") || strings.HasPrefix(path, "//") {
		return ""
	}

	return path
}

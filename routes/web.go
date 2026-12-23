package routes

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/dashboard"
	"app/handlers/manualtests"
	"app/handlers/results"
	"app/handlers/retention"
	"app/handlers/schedule"
	"app/handlers/selectedservers"
	"app/handlers/sessions"
	"app/handlers/settings"
	"app/policies"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/login", sessions.Create).Name("login")
	route.Get("/auth/authelia/redirect", sessions.Redirect)
	route.Get("/auth/authelia/callback", sessions.Callback)

	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Get("/", dashboard.Show)
		route.Get("/results", results.Index)
		route.Post("/logout", sessions.Destroy)

		route.Middleware(policies.RequireAdmin{}).Group(func(route *routing.Router) {
			route.Get("/settings", settings.Show)
			route.Post("/settings/servers", selectedservers.Store)
			route.Delete("/settings/servers/{server}", selectedservers.Destroy)
			route.Put("/settings/schedule", schedule.Update)
			route.Put("/settings/retention", retention.Update)
			route.Post("/tests", manualtests.Store)
		})
	})

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}

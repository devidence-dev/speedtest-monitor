package routes

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/dashboard"
	"app/handlers/results"
	"app/handlers/sessions"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/login", sessions.Create).Name("login")
	route.Get("/auth/authelia/redirect", sessions.Redirect)
	route.Get("/auth/authelia/callback", sessions.Callback)

	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Get("/", dashboard.Show)
		route.Get("/results", results.Index)
		route.Post("/logout", sessions.Destroy)
	})

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}

package routes

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/dashboard"
	"app/handlers/results"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", dashboard.Show)
	route.Get("/results", results.Index)

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}

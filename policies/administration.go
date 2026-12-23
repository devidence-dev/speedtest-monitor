package policies

import (
	"context"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/models"
)

func Administer() auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.Role == models.RoleAdmin)
	}
}

type RequireAdmin struct{}

func (RequireAdmin) Handle(r *web.Request, next web.Next) *web.Response {
	if err := auth.Authorize(r, Administer()); err != nil {
		return web.Fail(err)
	}

	return next(r)
}

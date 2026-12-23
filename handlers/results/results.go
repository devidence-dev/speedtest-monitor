package results

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

const perPage = 25

func Index(r *web.Request) *web.Response {
	settings, err := models.CurrentSettings(r)
	if err != nil {
		return web.Fail(err)
	}

	page, err := model.Query[models.Result]().
		With("server").
		OrderByDesc("started_at").
		OrderByDesc("id").
		Paginate(r, r.Page(perPage))
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Results/Index", inertia.Props{
		"results":  page,
		"timezone": settings.Timezone,
	})
}

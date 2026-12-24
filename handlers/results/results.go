package results

import (
	"net/url"
	"time"

	"go.laravel.com/date"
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

	loc, err := time.LoadLocation(settings.Timezone)
	if err != nil {
		loc = time.UTC
	}

	dateQuery := truncateDateFilter(r.URL.Query().Get("date"))
	parsed, hasDate := parseDateFilter(dateQuery, date.Now(r), loc)

	query := model.Query[models.Result]().
		With("server").
		OrderByDesc("started_at").
		OrderByDesc("id")
	if hasDate {
		query = query.WhereGe("started_at", parsed.Start.UTC()).WhereLt("started_at", parsed.End.UTC())
	}

	page, err := query.Paginate(r, r.Page(perPage))
	if err != nil {
		return web.Fail(err)
	}
	if dateQuery != "" {
		page = page.Appends(url.Values{"date": {dateQuery}})
	}

	var dateLabel *string
	if hasDate {
		dateLabel = &parsed.Label
	}

	return inertia.Render("Results/Index", inertia.Props{
		"results":   page,
		"timezone":  settings.Timezone,
		"date":      dateQuery,
		"dateLabel": dateLabel,
	})
}

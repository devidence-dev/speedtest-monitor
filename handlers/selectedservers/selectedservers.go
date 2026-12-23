package selectedservers

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/ookla"
	"app/services"
)

const MaxServers = 10

// refusal is why a server cannot be selected, as a sentence for users.
type refusal string

func (r refusal) Error() string { return string(r) }

type StoreForm struct {
	ID     int64  `json:"id"`
	Search string `json:"search"`
}

func (f *StoreForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.ID, rule.Required, rule.Min(1)),
		rule.Field(&f.Search, rule.Max(50)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreForm]()
	if err != nil {
		return web.Fail(err)
	}

	server, err := find(r, form)
	if err == nil {
		err = db.Transaction(r, func(ctx context.Context) error { return selectServer(ctx, server) })
	}
	if refused, ok := errors.AsType[refusal](err); ok {
		return web.Invalid("id", refused.Error())
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

// find returns the server from the database, or else from Ookla's list. Nothing but its number comes
// from the browser.
func find(r *web.Request, form StoreForm) (models.Server, error) {
	server, err := model.Find[models.Server](r, form.ID)
	if !db.IsNotFound(err) {
		return server, err
	}

	listed, err := services.From(r).Servers.Search(r, form.Search)
	if err != nil {
		return models.Server{}, refusal("Ookla's server list is not available right now.")
	}
	i := slices.IndexFunc(listed, func(s ookla.ListedServer) bool { return s.ID == form.ID })
	if i < 0 {
		return models.Server{}, refusal("The chosen server was not found in Ookla's list.")
	}

	return models.Server{
		ID:       listed[i].ID,
		Name:     listed[i].Name,
		Location: listed[i].Location,
		Country:  listed[i].Country,
		Host:     listed[i].Host,
	}, nil
}

func selectServer(ctx context.Context, server models.Server) error {
	selected, err := model.Query[models.Server]().WhereEq("selected", true).Pluck[int64](ctx, "id")
	if err != nil || slices.Contains(selected, server.ID) {
		return err
	}
	if len(selected) >= MaxServers {
		return refusal(fmt.Sprintf("You can select at most %d servers.", MaxServers))
	}

	server.Selected = true
	_, err = model.Upsert(ctx, []models.Server{server}, []string{"id"}, "selected")

	return err
}

func Destroy(r *web.Request) *web.Response {
	server, err := model.FromRoute[models.Server](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &server, db.Values{"selected": false}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

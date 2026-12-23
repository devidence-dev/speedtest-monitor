package manualtests

import (
	"errors"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
	"app/speedtest"
)

type StartForm struct {
	ServerID *int64 `json:"server_id"`
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StartForm]()
	if err != nil {
		return web.Fail(err)
	}

	serverID := form.ServerID
	if serverID != nil {
		selected, err := model.Query[models.Server]().
			WhereEq("id", *serverID).
			WhereEq("selected", true).
			Exists(r)
		if err != nil {
			return web.Fail(err)
		}
		if !selected {
			return web.Invalid("server_id", "The chosen server is not selected.")
		}
	} else {
		serverID, err = speedtest.RandomSelectedServer(r)
		if err != nil {
			return web.Fail(err)
		}
	}

	_, measure, err := services.From(r).Tester.Start(r, models.Manual, serverID)
	if errors.Is(err, speedtest.ErrBusy) {
		return web.Invalid("server_id", "A test is already running.")
	}
	if err != nil {
		return web.Fail(err)
	}

	r.Background(measure)

	return web.Back()
}

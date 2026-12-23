package retention

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/speedtest"
)

type UpdateForm struct {
	Days           *int64 `json:"days"`
	ConfirmedCount *int64 `json:"confirmed_count"`
}

func (f *UpdateForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Days, rule.Between(1, 3650)),
		rule.Field(&f.ConfirmedCount, rule.Min(0)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateForm]()
	if err != nil {
		return web.Fail(err)
	}

	var unconfirmed int64
	err = db.Transaction(r, func(ctx context.Context) error {
		unconfirmed, err = save(ctx, form)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}
	if unconfirmed > 0 {
		r.Session().Flash("retentionConfirmation", map[string]any{"days": *form.Days, "count": unconfirmed})
	}

	return web.Back()
}

// save stores the setting and deletes the expired results. When that would delete more than was
// confirmed, it changes nothing and returns the number.
func save(ctx context.Context, form UpdateForm) (int64, error) {
	if form.Days != nil {
		expired, err := speedtest.CountExpired(ctx, *form.Days)
		if err != nil {
			return 0, err
		}
		if expired > 0 && (form.ConfirmedCount == nil || expired > *form.ConfirmedCount) {
			return expired, nil
		}
	}

	current, err := models.CurrentSettings(ctx)
	if err != nil {
		return 0, err
	}
	if err := model.Update(ctx, &current, db.Values{"retention_days": form.Days}); err != nil {
		return 0, err
	}

	return 0, speedtest.DeleteExpired(ctx)
}

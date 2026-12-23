package schedule

import (
	"errors"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"app/models"
	"app/speedtest"
)

type UpdateForm struct {
	Expression string `json:"expression"`
	Timezone   string `json:"timezone"`
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateForm]()
	if err != nil {
		return web.Fail(err)
	}

	expression, timezone, err := speedtest.ValidateSchedule(form.Expression, form.Timezone)
	if invalid, ok := errors.AsType[*speedtest.ScheduleValidationError](err); ok {
		return invalidResponse(invalid)
	}
	if err != nil {
		return web.Fail(err)
	}

	current, err := models.CurrentSettings(r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &current, db.Values{
		"schedule": expression,
		"timezone": timezone,
	}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func invalidResponse(invalid *speedtest.ScheduleValidationError) *web.Response {
	fields := validation.Errors{}
	if invalid.Expression != "" {
		fields.Add("expression", invalid.Expression)
	}
	if invalid.Timezone != "" {
		fields.Add("timezone", invalid.Timezone)
	}

	return web.Fail(&web.InputError{Fields: fields})
}

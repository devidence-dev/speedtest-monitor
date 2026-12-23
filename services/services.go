package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/speedtest"
)

type Services struct {
	Tester    *speedtest.Tester
	Scheduler *speedtest.Scheduler
}

func New(env *config.Env, app *laravel.App) Services {
	tester := speedtest.NewTester(speedtest.Ookla{})

	return Services{
		Tester:    tester,
		Scheduler: speedtest.NewScheduler(tester),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}

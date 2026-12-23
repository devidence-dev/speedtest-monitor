package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/authelia"
	"app/speedtest"
)

type Services struct {
	Tester    *speedtest.Tester
	Scheduler *speedtest.Scheduler
	Authelia  authelia.Client
}

func New(env *config.Env, app *laravel.App) Services {
	tester := speedtest.NewTester(speedtest.Ookla{})
	// Invalid settings stop the startup in bootstrap, and leave the login off here.
	client, _ := authelia.FromEnv(env)

	return Services{
		Tester:    tester,
		Scheduler: speedtest.NewScheduler(tester),
		Authelia:  client,
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}

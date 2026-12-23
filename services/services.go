package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/authelia"
	"app/ookla"
	"app/speedtest"
)

type Services struct {
	Tester    *speedtest.Tester
	Scheduler *speedtest.Scheduler
	Authelia  authelia.Client
	Servers   ookla.ServerLister
}

func New(env *config.Env, app *laravel.App) Services {
	tester := speedtest.NewTester(speedtest.Ookla{})
	// Invalid settings stop the startup in bootstrap, and leave the login off here.
	client, _ := authelia.FromEnv(env)

	return Services{
		Tester:    tester,
		Scheduler: speedtest.NewScheduler(tester),
		Authelia:  client,
		Servers:   ookla.NewServerList(env.String("OOKLA_SERVERS_URL")),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}

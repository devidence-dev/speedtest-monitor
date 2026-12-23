package bootstrap

import (
	"context"
	"net/http"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/authelia"
	"app/commands"
	"app/database/migrations"
	"app/database/schema"
	"app/models"
	"app/resources"
	"app/routes"
	"app/services"
	"app/sessionlimit"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:    routes.Web,
			Health: "/up",
		},
		Register: register,
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Web = beforeSession(m.Web, newSessionQueue())
			m.Web.Prepend(refuseCrossOrigin{http.NewCrossOriginProtection()})
			m.Web.Append(auth.Session[models.User]{})
			m.Web.Append(sessionlimit.Enforce{})

			m.Web.Append(inertia.Middleware{
				Share:          share,
				ErrorPage:      "Error",
				EncryptHistory: true,
			})
		},
		Views: resources.Views,

		Drivers:    []db.Driver{sqlite.Driver},
		Migrations: migrations.All,
		Schema:     schema.Dumps,

		Services: laravel.BuildServices(services.New),
		Commands: commands.All,

		Ticks: []laravel.Tick{{
			Name:        "speedtest-schedule",
			Every:       10 * time.Second,
			Immediately: true,
			When:        func(host laravel.Host) bool { return host.IsServer() },
			Run: func(ctx context.Context) error {
				return services.From(ctx).Scheduler.Check(ctx)
			},
		}},
	}
}

func register(app *laravel.Registrar) error {
	client, err := authelia.FromEnv(app.Env())
	if err != nil {
		return err
	}
	app.SocialProvider(authelia.Provider, client.SocialProvider())

	return nil
}

type sharedUser struct {
	Username string      `json:"username"`
	Role     models.Role `json:"role"`
}

func share(r *web.Request) (inertia.Props, error) {
	var authUser *sharedUser
	if user := models.CurrentUser(r); user != nil {
		authUser = &sharedUser{
			Username: user.Username,
			Role:     user.Role,
		}
	}

	return inertia.Props{
		"name":   config.From(r).App.Name,
		"status": r.Session().Get("status"),
		"auth": inertia.Props{
			"user": authUser,
		},
	}, nil
}

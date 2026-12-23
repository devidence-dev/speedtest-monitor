package bootstrap

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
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
	var trustedProxies []string

	return laravel.Options{
		Routes: laravel.Routes{
			Web:    routes.Web,
			Health: "/up",
		},
		Register: func(app *laravel.Registrar) error {
			return register(app, &trustedProxies)
		},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Proxies = trustedProxies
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

func register(app *laravel.Registrar, trustedProxies *[]string) error {
	env := app.Env()
	if err := checkAppKey(env); err != nil {
		return err
	}
	proxies, err := parseTrustedProxies(env.String("TRUSTED_PROXIES", ""))
	if err != nil {
		return err
	}
	*trustedProxies = proxies

	client, err := authelia.FromEnv(env)
	if err != nil {
		return err
	}
	app.SocialProvider(authelia.Provider, client.SocialProvider())

	return nil
}

func checkAppKey(env *config.Env) error {
	if env.String("APP_ENV", "production") == "production" && strings.TrimSpace(env.String("APP_KEY", "")) == "" {
		return errors.New("APP_KEY must be set in production")
	}

	return nil
}

func parseTrustedProxies(raw string) ([]string, error) {
	if strings.TrimSpace(raw) == "" {
		return nil, nil
	}
	var proxies []string
	for part := range strings.SplitSeq(raw, ",") {
		entry := strings.TrimSpace(part)
		if entry == "" {
			continue
		}
		if entry == "*" {
			return nil, errors.New(`TRUSTED_PROXIES must not be "*": list IP addresses or CIDR networks`)
		}
		if _, err := web.ParseProxies(entry); err != nil {
			return nil, fmt.Errorf("TRUSTED_PROXIES contains invalid entry %q: %w", entry, err)
		}
		proxies = append(proxies, entry)
	}

	return proxies, nil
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

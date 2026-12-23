// Package authelia describes the application's Authelia client and maps its groups to roles.
package authelia

import (
	"errors"
	"net/url"
	"slices"
	"strings"

	"go.laravel.com/auth/social"
	"go.laravel.com/config"

	"app/models"
)

const (
	// Provider is the name the login uses for Authelia.
	Provider = social.Provider("authelia")

	defaultAdminGroup = "speedtest-admins"
)

// Client holds the settings of the Authelia client. It is usable only when Configured.
type Client struct {
	url        string
	id         string
	secret     string
	adminGroup string
}

// FromEnv reads the client's settings. Missing ones are allowed and leave the login off.
func FromEnv(env *config.Env) (Client, error) {
	base, err := parseURL(env.String("AUTHELIA_URL", ""), env.String("APP_ENV", "production") == "production")
	if err != nil {
		return Client{}, err
	}
	group := env.String("AUTHELIA_ADMIN_GROUP", defaultAdminGroup)
	if group == "" {
		group = defaultAdminGroup
	}

	return Client{
		url:        base,
		id:         env.String("AUTHELIA_CLIENT_ID", ""),
		secret:     env.String("AUTHELIA_CLIENT_SECRET", ""),
		adminGroup: group,
	}, nil
}

func parseURL(raw string, production bool) (string, error) {
	trimmed := strings.TrimRight(strings.TrimSpace(raw), "/")
	if trimmed == "" {
		return "", nil
	}
	parsed, err := url.Parse(trimmed)
	if err != nil || parsed.Host == "" || (parsed.Scheme != "https" && parsed.Scheme != "http") {
		return "", errors.New("AUTHELIA_URL must be an http or https address")
	}
	if production && parsed.Scheme != "https" {
		return "", errors.New("AUTHELIA_URL must use https in production")
	}

	return trimmed, nil
}

func (c Client) Configured() bool {
	return c.url != "" && c.id != "" && c.secret != ""
}

// SocialProvider returns the provider to register. Without a client ID the framework refuses every login.
func (c Client) SocialProvider() social.OAuth2 {
	if !c.Configured() {
		return social.OAuth2{User: social.UserInfo("")}
	}

	return social.OAuth2{
		AuthorizeURL: c.url + "/api/oidc/authorization",
		TokenURL:     c.url + "/api/oidc/token",
		Scopes:       []string{"openid", "profile", "groups"},
		ClientID:     c.id,
		ClientSecret: c.secret,
		User:         social.UserInfo(c.url + "/api/oidc/userinfo"),
	}
}

// LogoutURL returns Authelia's sign-out page with returnTo as the rd parameter.
func (c Client) LogoutURL(returnTo string) string {
	return c.url + "/logout?rd=" + url.QueryEscape(returnTo)
}

// Role returns admin for a member of the admin group. Groups in any form other than a list of
// strings mean user.
func (c Client) Role(claims map[string]any) models.Role {
	groups, ok := claims["groups"].([]any)
	if !ok || c.adminGroup == "" {
		return models.RoleUser
	}
	names := make([]string, 0, len(groups))
	for _, group := range groups {
		name, ok := group.(string)
		if !ok {
			return models.RoleUser
		}
		names = append(names, name)
	}
	if slices.Contains(names, c.adminGroup) {
		return models.RoleAdmin
	}

	return models.RoleUser
}

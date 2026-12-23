package bootstrap

import (
	"net/http"

	"go.laravel.com/web"
)

// refuseCrossOrigin refuses requests from other sites that could change something, before a session
// starts. The browser sends them without the session cookie, so the framework's own check answers
// with a new one, which would replace the visitor's session and sign them out.
type refuseCrossOrigin struct{ protection *http.CrossOriginProtection }

func (m refuseCrossOrigin) Handle(r *web.Request, next web.Next) *web.Response {
	if err := m.protection.Check(r.Request); err != nil {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}

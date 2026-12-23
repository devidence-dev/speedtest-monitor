package bootstrap

import (
	"hash/maphash"
	"slices"
	"sync"

	"go.laravel.com/config"
	"go.laravel.com/middleware"
	"go.laravel.com/web"
)

// sessionQueue answers the requests of a session one after the other. The framework saves the whole
// session after every request, so a slow one, such as the list of Ookla, would undo what a faster one
// saved meanwhile: validation errors and the question before results are deleted.
type sessionQueue struct {
	seed maphash.Seed
	// Sessions that share a lock only wait for each other.
	locks *[64]sync.Mutex
}

func newSessionQueue() sessionQueue {
	return sessionQueue{seed: maphash.MakeSeed(), locks: new([64]sync.Mutex)}
}

func (q sessionQueue) Handle(r *web.Request, next web.Next) *web.Response {
	cookie, err := r.Cookie(config.From(r).Session.Cookie)
	if err != nil {
		return next(r)
	}
	lock := &q.locks[maphash.String(q.seed, cookie.Value)%uint64(len(q.locks))]
	lock.Lock()
	defer lock.Unlock()

	return next(r)
}

// beforeSession places m where cookies are readable and the session is not loaded yet.
func beforeSession(stack web.Stack, m web.Middleware) web.Stack {
	i := slices.IndexFunc(stack, func(m web.Middleware) bool {
		_, ok := m.(middleware.StartSession)

		return ok
	})

	return slices.Insert(stack, i, m)
}

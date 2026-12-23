package speedtest

import (
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"time"
	_ "time/tzdata" // the production image has no time zone files

	"github.com/robfig/cron/v3"
	"go.laravel.com/date"
	"go.laravel.com/model"

	"app/models"
)

var cronParser = cron.NewParser(cron.Minute | cron.Hour | cron.Dom | cron.Month | cron.Dow)

// Scheduler runs the scheduled tests. A single tick calls Check, so it needs no locking.
type Scheduler struct {
	tester    *Tester
	lastCheck time.Time // zero until the first check
}

func NewScheduler(tester *Tester) *Scheduler {
	return &Scheduler{tester: tester}
}

// Check runs a test if the schedule had one since the previous check. The first check only cleans up
// after the previous process, so tests missed while the application was down stay missed.
func (s *Scheduler) Check(ctx context.Context) error {
	now := date.Now(ctx)
	if s.lastCheck.IsZero() {
		if err := s.tester.FailInterrupted(ctx); err != nil && !errors.Is(err, ErrBusy) {
			return err
		}
		s.lastCheck = now

		return nil
	}

	settings, err := models.CurrentSettings(ctx)
	if err != nil {
		return err
	}
	isDue, err := due(settings.Schedule, settings.Timezone, s.lastCheck, now)
	if err != nil {
		return err
	}
	if !isDue {
		s.lastCheck = now

		return nil
	}

	serverID, err := randomSelectedServer(ctx)
	if err != nil {
		return err
	}
	_, err = s.tester.Run(ctx, models.Scheduled, serverID)
	if errors.Is(err, ErrBusy) {
		return nil // lastCheck stays, so the test runs once the current one ends
	}
	s.lastCheck = now

	return err
}

// Next returns the next time the cron expression runs after the given time,
// or the zero time when nothing is scheduled or the expression never fires.
func Next(expression, timezone string, after time.Time) (time.Time, error) {
	if expression == "" {
		return time.Time{}, nil
	}
	schedule, err := cronParser.Parse(expression)
	if err != nil {
		return time.Time{}, fmt.Errorf("speedtest: invalid schedule %q: %w", expression, err)
	}
	location, err := time.LoadLocation(timezone)
	if err != nil {
		return time.Time{}, fmt.Errorf("speedtest: invalid time zone: %w", err)
	}

	return schedule.Next(after.In(location)), nil
}

// due reports whether the cron expression has a time after last, up to and including now.
func due(expression, timezone string, last, now time.Time) (bool, error) {
	next, err := Next(expression, timezone, last)
	if err != nil {
		return false, err
	}

	return !next.IsZero() && !next.After(now), nil
}

// randomSelectedServer returns nil when no server is selected, which lets the CLI choose.
func randomSelectedServer(ctx context.Context) (*int64, error) {
	ids, err := model.Query[models.Server]().WhereEq("selected", true).Pluck[int64](ctx, "id")
	if err != nil || len(ids) == 0 {
		return nil, err
	}

	return &ids[rand.IntN(len(ids))], nil //nolint:gosec // choosing a server needs no secure randomness
}

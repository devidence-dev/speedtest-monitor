package speedtest

import (
	"context"
	"errors"
	"fmt"
	"math"
	"math/rand/v2"
	"strings"
	"time"
	_ "time/tzdata" // the production image has no time zone files

	"github.com/robfig/cron/v3"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

const (
	costWindow      = 30 * 24 * time.Hour
	maxMonthlyTests = 43200
	averageSample   = 100
)

type MonthlyCost struct {
	Tests int
	Bytes *int64
}

type ScheduleValidationError struct {
	Expression string
	Timezone   string
}

func (e *ScheduleValidationError) Error() string {
	switch {
	case e.Expression != "" && e.Timezone != "":
		return e.Expression + " " + e.Timezone
	case e.Expression != "":
		return e.Expression
	default:
		return e.Timezone
	}
}

var cronParser = cron.NewParser(cron.Minute | cron.Hour | cron.Dom | cron.Month | cron.Dow)

// Scheduler runs the scheduled tests. A single tick calls Check, so it needs no locking.
type Scheduler struct {
	tester        *Tester
	lastCheck     time.Time // zero until the first check
	lastRetention time.Time // zero until the first retention check
}

func NewScheduler(tester *Tester) *Scheduler {
	return &Scheduler{tester: tester}
}

// Check runs a test if the schedule had one since the previous check, and deletes expired results
// at most once an hour. Every check fails results left running by a previous process or by a failed
// save. The first check only does that, so tests missed while the application was down stay missed.
func (s *Scheduler) Check(ctx context.Context) error {
	now := date.Now(ctx)
	scheduleErr := s.tester.FailInterrupted(ctx)
	if errors.Is(scheduleErr, ErrBusy) {
		scheduleErr = nil // the running result belongs to a live test
	}
	switch {
	case scheduleErr != nil: // lastCheck stays, so the next check tries again
	case s.lastCheck.IsZero():
		s.lastCheck = now
	default:
		scheduleErr = s.checkSchedule(ctx, now)
	}

	retentionErr := s.checkRetention(ctx, now)

	return errors.Join(scheduleErr, retentionErr)
}

func (s *Scheduler) checkSchedule(ctx context.Context, now time.Time) error {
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

	serverID, err := RandomSelectedServer(ctx)
	if err != nil {
		return err
	}
	result, err := s.tester.Run(ctx, models.Scheduled, serverID)
	if errors.Is(err, ErrBusy) {
		return nil // lastCheck stays, so the test runs once the current one ends
	}
	if result.ID != 0 { // otherwise it never started, and the next check tries again
		s.lastCheck = now
	}

	return err
}

func (s *Scheduler) checkRetention(ctx context.Context, now time.Time) error {
	if !s.lastRetention.IsZero() && now.Before(s.lastRetention.Add(retentionInterval)) {
		return nil
	}
	if err := DeleteExpired(ctx); err != nil {
		return err // lastRetention stays, so the next check tries again
	}
	s.lastRetention = now

	return nil
}

// ValidateSchedule trims a schedule and its time zone, and returns a *ScheduleValidationError when one
// of them cannot be used. An empty expression turns scheduled tests off, but still needs a time zone.
func ValidateSchedule(expression, timezone string) (string, string, error) {
	expression, timezone = strings.TrimSpace(expression), strings.TrimSpace(timezone)

	invalid := ScheduleValidationError{
		Expression: expressionProblem(expression),
		Timezone:   timezoneProblem(timezone),
	}
	if invalid != (ScheduleValidationError{}) {
		return expression, timezone, &invalid
	}

	return expression, timezone, nil
}

func timezoneProblem(timezone string) string {
	if timezone == "" {
		return "Choose a time zone."
	}
	// Local would change with the machine.
	if _, err := time.LoadLocation(timezone); err != nil || timezone == "Local" {
		return "Choose a valid time zone."
	}

	return ""
}

func expressionProblem(expression string) string {
	switch {
	case expression == "":
		return ""
	case strings.Contains(expression, "="):
		return "Do not include a time zone such as CRON_TZ= in the expression."
	case len(strings.Fields(expression)) != 5:
		return "Enter a five-field cron expression (minute hour day month weekday)."
	}

	next, err := Next(expression, "UTC", time.Now())
	if err != nil {
		return "Enter a valid five-field cron expression."
	}
	if next.IsZero() {
		return "This cron expression never occurs."
	}

	return ""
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

// NextTimes returns up to count times the cron expression runs after the given time.
func NextTimes(expression, timezone string, after time.Time, count int) ([]time.Time, error) {
	times := []time.Time{}
	for range count {
		next, err := Next(expression, timezone, after)
		if err != nil {
			return nil, err
		}
		if next.IsZero() {
			break
		}
		times = append(times, next)
		after = next
	}

	return times, nil
}

// EstimateMonthlyCost counts the tests of the next 30 days and estimates their traffic from the
// average of recent completed tests. A schedule that cannot be read has no tests.
func EstimateMonthlyCost(ctx context.Context, expression, timezone string, after time.Time) (MonthlyCost, error) {
	cost := MonthlyCost{Tests: countTests(expression, timezone, after, after.Add(costWindow))}

	average, err := averageBytes(ctx)
	if err != nil || average == nil {
		return cost, err
	}
	total := int64(math.Round(*average * float64(cost.Tests)))
	cost.Bytes = &total

	return cost, nil
}

func countTests(expression, timezone string, after, until time.Time) int {
	schedule, err := cronParser.Parse(expression)
	if err != nil {
		return 0
	}
	location, err := time.LoadLocation(timezone)
	if err != nil {
		return 0
	}

	tests := 0
	next := schedule.Next(after.In(location))
	for tests < maxMonthlyTests && !next.IsZero() && !next.After(until) {
		tests++
		next = schedule.Next(next)
	}

	return tests
}

// averageBytes returns nil without a completed test that recorded both directions.
func averageBytes(ctx context.Context) (*float64, error) {
	type traffic struct {
		DownloadBytes int64 `json:"download_bytes"`
		UploadBytes   int64 `json:"upload_bytes"`
	}
	recent, err := db.Table("results").
		Select("download_bytes", "upload_bytes").
		WhereEq("status", models.Completed).
		WhereNotNull("download_bytes").
		WhereNotNull("upload_bytes").
		OrderByDesc("started_at").
		OrderByDesc("id").
		Limit(averageSample).
		Get[traffic](ctx)
	if err != nil || len(recent) == 0 {
		return nil, err
	}

	var total float64
	for _, t := range recent {
		total += float64(t.DownloadBytes + t.UploadBytes)
	}
	average := total / float64(len(recent))

	return &average, nil
}

// due reports whether the cron expression has a time after last, up to and including now.
func due(expression, timezone string, last, now time.Time) (bool, error) {
	next, err := Next(expression, timezone, last)
	if err != nil {
		return false, err
	}

	return !next.IsZero() && !next.After(now), nil
}

// RandomSelectedServer returns nil when no server is selected, which lets the CLI choose.
func RandomSelectedServer(ctx context.Context) (*int64, error) {
	ids, err := model.Query[models.Server]().WhereEq("selected", true).Pluck[int64](ctx, "id")
	if err != nil || len(ids) == 0 {
		return nil, err
	}

	return &ids[rand.IntN(len(ids))], nil //nolint:gosec // choosing a server needs no secure randomness
}

package speedtest

import (
	"context"
	"errors"
	"fmt"
	"sync"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// ErrBusy means another test is running. Tests at the same time would share the bandwidth.
var ErrBusy = errors.New("speedtest: another test is running")

const interrupted Failure = "The test was interrupted."

// Tester runs tests one at a time and saves their results.
type Tester struct {
	meter   Meter
	running sync.Mutex
}

func NewTester(meter Meter) *Tester {
	return &Tester{meter: meter}
}

// Start reserves the tester and records a running result. Callers must invoke the returned
// measure function once; it releases the lock even if measurement fails or panics.
func (t *Tester) Start(ctx context.Context, trigger models.Trigger, serverID *int64) (*models.Result, func(context.Context) error, error) {
	if !t.running.TryLock() {
		return nil, nil, ErrBusy
	}

	result := models.Result{StartedAt: date.Now(ctx), Status: models.Running, Trigger: trigger, ServerID: serverID}
	if err := model.Create(ctx, &result); err != nil {
		t.running.Unlock()
		return nil, nil, err
	}

	var once sync.Once
	measure := func(ctx context.Context) error {
		var err error
		once.Do(func() {
			err = t.measure(ctx, &result, serverID)
		})
		return err
	}

	return &result, measure, nil
}

// Run measures the connection and saves the result. A test that fails is a saved result with an
// error message, so the returned error only reports ErrBusy and database problems. A serverID must
// exist in the servers table.
func (t *Tester) Run(ctx context.Context, trigger models.Trigger, serverID *int64) (models.Result, error) {
	result, measure, err := t.Start(ctx, trigger, serverID)
	if err != nil {
		return models.Result{}, err
	}

	err = measure(ctx)

	return *result, err
}

func (t *Tester) measure(ctx context.Context, result *models.Result, serverID *int64) (err error) {
	defer t.running.Unlock()
	defer func() {
		if r := recover(); r != nil {
			panicErr := fmt.Errorf("speedtest: panic during test: %v", r)
			updateErr := model.Update(context.WithoutCancel(ctx), result, db.Values{
				"status": models.Failed,
				"error":  "The test failed unexpectedly.",
			})
			err = errors.Join(panicErr, updateErr)
		}
	}()

	measured, measureErr := t.meter.Measure(ctx, serverID)

	// A shutdown cancels ctx in the middle of a test, and its result must still be saved...
	ctx = context.WithoutCancel(ctx)
	if measureErr != nil {
		return model.Update(ctx, result, db.Values{"status": models.Failed, "error": measureErr.Error()})
	}

	return complete(ctx, result, measured)
}

func complete(ctx context.Context, result *models.Result, m Measurement) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		servers := []models.Server{m.Server}
		if _, err := model.Upsert(ctx, servers, []string{"id"}, "name", "location", "country", "host"); err != nil {
			return err
		}

		m.ApplyTo(result)

		return model.Save(ctx, result)
	})
}

// FailInterrupted marks the tests that a previous process or a failed save left running as failed.
func (t *Tester) FailInterrupted(ctx context.Context) error {
	if !t.running.TryLock() {
		return ErrBusy
	}
	defer t.running.Unlock()

	_, err := model.Query[models.Result]().
		WhereEq("status", models.Running).
		Update(ctx, db.Values{"status": models.Failed, "error": interrupted.Error()})

	return err
}

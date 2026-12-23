package speedtest

import (
	"context"
	"errors"
	"sync"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// ErrBusy means another test is running. Tests at the same time would share the bandwidth.
var ErrBusy = errors.New("speedtest: another test is running")

const interrupted = "The test was interrupted."

// Tester runs tests one at a time and saves their results.
type Tester struct {
	meter   Meter
	running sync.Mutex
}

func NewTester(meter Meter) *Tester {
	return &Tester{meter: meter}
}

// Run measures the connection and saves the result. A test that fails is a saved result with an
// error message, so the returned error only reports ErrBusy and database problems. A serverID must
// exist in the servers table.
func (t *Tester) Run(ctx context.Context, trigger models.Trigger, serverID *int64) (models.Result, error) {
	if !t.running.TryLock() {
		return models.Result{}, ErrBusy
	}
	defer t.running.Unlock()

	result := models.Result{StartedAt: date.Now(ctx), Status: models.Running, Trigger: trigger, ServerID: serverID}
	if err := model.Create(ctx, &result); err != nil {
		return models.Result{}, err
	}

	measured, err := t.meter.Measure(ctx, serverID)

	// A shutdown cancels ctx in the middle of a test, and its result must still be saved...
	ctx = context.WithoutCancel(ctx)
	if err != nil {
		return result, model.Update(ctx, &result, db.Values{"status": models.Failed, "error": err.Error()})
	}

	return result, complete(ctx, &result, measured)
}

func complete(ctx context.Context, result *models.Result, m Measurement) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		servers := []models.Server{m.Server}
		if _, err := model.Upsert(ctx, servers, []string{"id"}, "name", "location", "country", "host"); err != nil {
			return err
		}

		return model.Update(ctx, result, db.Values{
			"status":              models.Completed,
			"server_id":           m.Server.ID,
			"download_bps":        m.DownloadBPS,
			"upload_bps":          m.UploadBPS,
			"download_bytes":      m.DownloadBytes,
			"upload_bytes":        m.UploadBytes,
			"ping_ms":             m.PingMS,
			"ping_jitter_ms":      m.PingJitterMS,
			"download_latency_ms": m.DownloadLatencyMS,
			"download_jitter_ms":  m.DownloadJitterMS,
			"upload_latency_ms":   m.UploadLatencyMS,
			"upload_jitter_ms":    m.UploadJitterMS,
			"packet_loss":         m.PacketLoss,
			"raw":                 m.Raw,
		})
	})
}

// FailInterrupted marks the tests that a previous process left running as failed.
func (t *Tester) FailInterrupted(ctx context.Context) error {
	if !t.running.TryLock() {
		return ErrBusy
	}
	defer t.running.Unlock()

	_, err := model.Query[models.Result]().
		WhereEq("status", models.Running).
		Update(ctx, db.Values{"status": models.Failed, "error": interrupted})

	return err
}

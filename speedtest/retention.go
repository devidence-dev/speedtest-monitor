package speedtest

import (
	"context"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/model"

	"app/models"
)

const retentionInterval = time.Hour

// CountExpired returns how many finished results are at least the given number of days old.
func CountExpired(ctx context.Context, days int64) (int64, error) {
	count, err := expired(ctx, days).Count(ctx)

	return int64(count), err
}

// DeleteExpired deletes the finished results that the saved setting no longer keeps.
func DeleteExpired(ctx context.Context) error {
	settings, err := models.CurrentSettings(ctx)
	if err != nil || settings.RetentionDays == nil {
		return err
	}
	_, err = expired(ctx, *settings.RetentionDays).Delete(ctx)

	return err
}

func expired(ctx context.Context, days int64) *model.Builder[models.Result] {
	return model.Query[models.Result]().
		WhereNe("status", models.Running).
		WhereLe("started_at", date.Now(ctx).UTC().Add(-time.Duration(days)*24*time.Hour))
}

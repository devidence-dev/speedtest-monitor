package models

import (
	"context"

	"go.laravel.com/model"
)

// Settings is the single row of application settings, created by its migration.
type Settings struct {
	model.Model

	ID            int64  `json:"-"`
	Schedule      string `json:"schedule"` // five-field cron expression; empty disables scheduled tests
	Timezone      string `json:"timezone"`
	RetentionDays *int64 `json:"retention_days"` // nil keeps every result
}

func (Settings) TableName() string { return "settings" }

func CurrentSettings(ctx context.Context) (Settings, error) {
	return model.Query[Settings]().Sole(ctx)
}

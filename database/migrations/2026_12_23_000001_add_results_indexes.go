package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addResultsIndexes(ctx context.Context) error {
	return schema.Alter(ctx, "results", func(table *schema.Blueprint) {
		table.Index("status")
		table.Index("server_id")
	})
}

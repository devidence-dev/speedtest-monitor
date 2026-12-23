package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createUsersTable(ctx context.Context) error {
	return schema.Create(ctx, "users", func(table *schema.Blueprint) {
		table.ID()
		table.String("subject").Unique()
		table.String("username")
		table.String("role")
		table.Timestamps()
	})
}

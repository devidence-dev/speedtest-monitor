package migrations

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

func createSpeedtestTables(ctx context.Context) error {
	if err := schema.Create(ctx, "servers", func(table *schema.Blueprint) {
		table.BigInteger("id").Primary()
		table.String("name")
		table.String("location")
		table.String("country")
		table.String("host")
		table.Boolean("selected").Default(false)
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "results", func(table *schema.Blueprint) {
		table.ID()
		table.Timestamp("started_at").Index()
		table.String("status").Index()
		table.String("trigger")
		table.ForeignID("server_id").Nullable().Index().Constrained().NullOnDelete()
		table.Text("error").Nullable()
		table.BigInteger("download_bps").Nullable()
		table.BigInteger("upload_bps").Nullable()
		table.BigInteger("download_bytes").Nullable()
		table.BigInteger("upload_bytes").Nullable()
		table.Double("ping_ms").Nullable()
		table.Double("ping_jitter_ms").Nullable()
		table.Double("download_latency_ms").Nullable()
		table.Double("download_jitter_ms").Nullable()
		table.Double("upload_latency_ms").Nullable()
		table.Double("upload_jitter_ms").Nullable()
		table.Double("packet_loss").Nullable()
		table.JSON("raw").Nullable()
		table.BigInteger("imported_id").Nullable().Unique()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "settings", func(table *schema.Blueprint) {
		table.ID()
		table.String("schedule").Default("")
		table.String("timezone").Default("UTC")
		table.Integer("retention_days").Nullable()
	}); err != nil {
		return err
	}
	_, err := db.Exec(ctx, "insert into settings (id) values (1)")

	return err
}

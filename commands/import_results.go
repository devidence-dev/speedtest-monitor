package commands

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/console"

	"app/importer"
)

// ImportResults imports results from a Speedtest Tracker SQLite database.
type ImportResults struct {
	timezone string
}

func (*ImportResults) Name() string { return "results:import" }
func (*ImportResults) Description() string {
	return "Import speed test history from a Speedtest Tracker SQLite database"
}

func (cmd *ImportResults) Flags(flags *flag.FlagSet) {
	flags.StringVar(&cmd.timezone, "timezone", "", "Time zone of the source database timestamps (required, e.g. America/Guayaquil)")
}

func (*ImportResults) Arguments() []laravel.Argument {
	return []laravel.Argument{
		{Name: "PATH", Description: "Path to the Speedtest Tracker SQLite database", Required: true},
	}
}

func (cmd *ImportResults) Run(ctx context.Context, c *console.Console) error {
	if cmd.timezone == "" {
		return errors.New("the --timezone option is required")
	}
	if cmd.timezone == "Local" {
		return errors.New("the --timezone option cannot be Local")
	}

	location, err := time.LoadLocation(cmd.timezone)
	if err != nil {
		return fmt.Errorf("invalid --timezone %q: %w", cmd.timezone, err)
	}

	summary, err := importer.Import(ctx, c.Args[0], location)
	if err != nil {
		return err
	}

	for _, id := range summary.Unreadable {
		c.Warnf("Skipped unreadable result ID %d.", id)
	}

	c.Line(fmt.Sprintf("%d imported, %d already present, %d skipped.", summary.Imported, summary.AlreadyPresent, summary.Skipped))
	if summary.Imported > 0 {
		c.Line(fmt.Sprintf("Imported dates (UTC): %s to %s.", summary.First.Format(time.RFC3339), summary.Last.Format(time.RFC3339)))
	}

	return nil
}

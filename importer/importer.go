// Package importer reads speed test history from a Speedtest Tracker SQLite database.
package importer

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"path/filepath"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	_ "modernc.org/sqlite" // registers the driver that opens the source database

	"app/models"
	"app/speedtest"
)

const sourceTimeLayout = "2006-01-02 15:04:05"

// Summary describes the outcome of an import run.
type Summary struct {
	Imported       int
	AlreadyPresent int
	Skipped        int
	Unreadable     []int64
	First          time.Time
	Last           time.Time
}

type sourceRow struct {
	id        int64
	status    string
	scheduled bool
	createdAt string
	data      sql.NullString
}

type serverCandidate struct {
	server    models.Server
	startedAt time.Time
	sourceID  int64
}

// Import copies completed and failed results from the Speedtest Tracker SQLite database at path
// into the application's database. Source timestamps are interpreted in location and stored in UTC.
func Import(ctx context.Context, path string, location *time.Location) (Summary, error) {
	if location == nil || location == time.Local {
		return Summary{}, errors.New("importer: an explicit time zone location is required")
	}

	rows, err := readSource(ctx, path)
	if err != nil {
		return Summary{}, err
	}

	var summary Summary
	err = db.Transaction(ctx, func(ctx context.Context) error {
		return importRows(ctx, rows, location, &summary)
	})
	if err != nil {
		return Summary{}, err
	}

	return summary, nil
}

func importRows(ctx context.Context, rows []sourceRow, location *time.Location, summary *Summary) error {
	existing, err := loadImportedIDs(ctx)
	if err != nil {
		return err
	}
	knownServers, err := loadServerIDs(ctx)
	if err != nil {
		return err
	}

	newServers := make(map[int64]serverCandidate)
	toInsert := make([]models.Result, 0, len(rows))

	for _, row := range rows {
		if existing[row.id] {
			summary.AlreadyPresent++
			continue
		}
		if !isImportableStatus(row.status) {
			summary.Skipped++
			continue
		}

		result, srv, unreadable, err := convertRow(row, location)
		if err != nil {
			return err
		}
		if unreadable {
			summary.Skipped++
			summary.Unreadable = append(summary.Unreadable, row.id)
			continue
		}

		toInsert = append(toInsert, result)
		if srv != nil {
			recordServerCandidate(newServers, knownServers, *srv, result.StartedAt, row.id)
		}
	}

	if err := writeServers(ctx, newServers, knownServers); err != nil {
		return err
	}

	return writeResults(ctx, toInsert, knownServers, summary)
}

func isImportableStatus(status string) bool {
	return status == string(models.Completed) || status == string(models.Failed)
}

func convertRow(row sourceRow, location *time.Location) (models.Result, *models.Server, bool, error) {
	startedAt, err := time.ParseInLocation(sourceTimeLayout, row.createdAt, location)
	if err != nil {
		return models.Result{}, nil, false, fmt.Errorf("result %d: invalid created_at %q: %w", row.id, row.createdAt, err)
	}
	startedAt = startedAt.UTC()

	trigger := models.Manual
	if row.scheduled {
		trigger = models.Scheduled
	}

	if row.status == string(models.Completed) {
		result, srv, ok := convertCompleted(row, startedAt, trigger)
		return result, srv, !ok, nil
	}

	return convertFailed(row, startedAt, trigger), nil, false, nil
}

func convertCompleted(row sourceRow, startedAt time.Time, trigger models.Trigger) (models.Result, *models.Server, bool) {
	if !row.data.Valid {
		return models.Result{}, nil, false
	}

	m, err := speedtest.ParseResult(row.data.String)
	if err != nil {
		return models.Result{}, nil, false
	}

	sourceID := row.id
	result := models.Result{
		StartedAt:  startedAt,
		Trigger:    trigger,
		ImportedID: &sourceID,
	}
	m.ApplyTo(&result)

	srv := m.Server
	srv.Selected = false

	return result, &srv, true
}

func convertFailed(row sourceRow, startedAt time.Time, trigger models.Trigger) models.Result {
	sourceID := row.id
	result := models.Result{
		StartedAt:  startedAt,
		Status:     models.Failed,
		Trigger:    trigger,
		ImportedID: &sourceID,
	}
	if !row.data.Valid {
		return result
	}

	var entry struct {
		Message string `json:"message"`
		Server  *struct {
			ID int64 `json:"id"`
		} `json:"server"`
	}
	if json.Unmarshal([]byte(row.data.String), &entry) != nil {
		return result
	}
	if entry.Message != "" {
		msg := entry.Message
		result.Error = &msg
	}
	if entry.Server != nil && entry.Server.ID > 0 {
		srvID := entry.Server.ID
		result.ServerID = &srvID
	}

	return result
}

func recordServerCandidate(candidates map[int64]serverCandidate, known map[int64]bool, srv models.Server, startedAt time.Time, sourceID int64) {
	if known[srv.ID] {
		return
	}
	prev, ok := candidates[srv.ID]
	if ok && !isNewerCandidate(startedAt, sourceID, prev) {
		return
	}
	candidates[srv.ID] = serverCandidate{
		server:    srv,
		startedAt: startedAt,
		sourceID:  sourceID,
	}
}

func isNewerCandidate(startedAt time.Time, sourceID int64, prev serverCandidate) bool {
	return startedAt.After(prev.startedAt) || (startedAt.Equal(prev.startedAt) && sourceID > prev.sourceID)
}

func writeServers(ctx context.Context, newServers map[int64]serverCandidate, knownServers map[int64]bool) error {
	for id, candidate := range newServers {
		srv := candidate.server
		if err := model.Create(ctx, &srv); err != nil {
			return err
		}
		knownServers[id] = true
	}

	return nil
}

func writeResults(ctx context.Context, toInsert []models.Result, knownServers map[int64]bool, summary *Summary) error {
	for i := range toInsert {
		r := &toInsert[i]
		if r.ServerID != nil && !knownServers[*r.ServerID] {
			r.ServerID = nil
		}
		if err := model.Create(ctx, r); err != nil {
			return err
		}
		updateSummaryBounds(summary, r.StartedAt)
	}
	summary.Imported = len(toInsert)

	return nil
}

func updateSummaryBounds(summary *Summary, startedAt time.Time) {
	if summary.First.IsZero() || startedAt.Before(summary.First) {
		summary.First = startedAt
	}
	if summary.Last.IsZero() || startedAt.After(summary.Last) {
		summary.Last = startedAt
	}
}

func readSource(ctx context.Context, path string) ([]sourceRow, error) {
	absPath, err := filepath.Abs(path)
	if err != nil {
		return nil, fmt.Errorf("open %s: %w", path, err)
	}
	dsn := (&url.URL{
		Scheme:   "file",
		Path:     filepath.ToSlash(absPath),
		RawQuery: "mode=ro",
	}).String()

	source, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open %s: %w", path, err)
	}
	defer func() { _ = source.Close() }()

	rows, err := source.QueryContext(ctx, "SELECT id, status, scheduled, cast(created_at as text), data FROM results ORDER BY id ASC")
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", path, err)
	}
	defer func() { _ = rows.Close() }()

	var out []sourceRow
	for rows.Next() {
		var row sourceRow
		if err := rows.Scan(&row.id, &row.status, &row.scheduled, &row.createdAt, &row.data); err != nil {
			return nil, fmt.Errorf("read %s: %w", path, err)
		}
		out = append(out, row)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read %s: %w", path, err)
	}

	return out, nil
}

func loadImportedIDs(ctx context.Context) (map[int64]bool, error) {
	ids, err := model.Query[models.Result]().WhereNotNull("imported_id").Pluck[int64](ctx, "imported_id")
	if err != nil {
		return nil, err
	}

	return idSet(ids), nil
}

func loadServerIDs(ctx context.Context) (map[int64]bool, error) {
	ids, err := model.Query[models.Server]().Pluck[int64](ctx, "id")
	if err != nil {
		return nil, err
	}

	return idSet(ids), nil
}

func idSet(ids []int64) map[int64]bool {
	set := make(map[int64]bool, len(ids))
	for _, id := range ids {
		set[id] = true
	}

	return set
}

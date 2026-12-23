package feature_test

import (
	"database/sql"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	_ "modernc.org/sqlite"

	"app/importer"
	"app/models"
	"app/tests"
)

type sourceRow struct {
	id        int64
	status    string
	scheduled bool
	createdAt string
	data      string
	dataNull  bool
}

func completedJSON(serverID int64, serverName string, downloadBandwidth int64) string {
	return fmt.Sprintf(`{
		"type": "result",
		"timestamp": "2026-12-23T17:00:01Z",
		"ping": {"jitter": 0.42, "latency": 2.5},
		"download": {"bandwidth": %d, "bytes": 1000000000, "elapsed": 8000, "latency": {"iqm": 4.25, "jitter": 0.75}},
		"upload": {"bandwidth": 62500000, "bytes": 500000000, "elapsed": 8000, "latency": {"iqm": 12.5, "jitter": 1.5}},
		"packetLoss": 0.5,
		"interface": {"internalIp": "192.0.2.10", "macAddr": "00:00:5E:00:53:01", "externalIp": "203.0.113.10"},
		"server": {"id": %d, "host": "speedtest.example.net", "name": %q, "location": "Springfield", "country": "Exampleland"}
	}`, downloadBandwidth, serverID, serverName)
}

func failedJSON(message string, serverID int64) string {
	return fmt.Sprintf(`{"type":"log","level":"error","message":%q,"server":{"id":%d}}`, message, serverID)
}

func createSourceDB(t *testing.T, name string, rows []sourceRow) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), name)
	writeSourceRows(t, path, rows)

	return path
}

func writeSourceRows(t *testing.T, path string, rows []sourceRow) {
	t.Helper()
	dsn := (&url.URL{Scheme: "file", Path: filepath.ToSlash(path)}).String()
	source, err := sql.Open("sqlite", dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = source.Close() }()

	_, err = source.Exec(`
		CREATE TABLE IF NOT EXISTS "results" ("id" integer primary key autoincrement not null, "service" varchar not null default ('ookla'), "ping" float, "download" integer, "upload" integer, "comments" text, "data" text, "status" varchar not null, "scheduled" tinyint(1) not null default ('0'), "created_at" datetime, "updated_at" datetime, "benchmarks" text, "healthy" tinyint(1), "download_bytes" integer, "upload_bytes" integer, "dispatched_by" integer)
	`)
	if err != nil {
		t.Fatal(err)
	}

	stmt, err := source.Prepare(`INSERT INTO results (id, status, scheduled, created_at, data) VALUES (?, ?, ?, ?, ?)`)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = stmt.Close() }()

	for _, r := range rows {
		scheduled := 0
		if r.scheduled {
			scheduled = 1
		}
		var data any = r.data
		if r.dataNull {
			data = nil
		}
		if _, err := stmt.Exec(r.id, r.status, scheduled, r.createdAt, data); err != nil {
			t.Fatal(err)
		}
	}
}

func mustLocation(t *testing.T, name string) *time.Location {
	t.Helper()
	loc, err := time.LoadLocation(name)
	if err != nil {
		t.Fatal(err)
	}

	return loc
}

func TestImportCompletedTest(t *testing.T) {
	client := tests.New(t)
	raw := completedJSON(1234, "Example Net", 125000000)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 10, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:01", data: raw},
	})

	summary, err := importer.Import(client.Context(), src, mustLocation(t, "America/Guayaquil"))
	if err != nil {
		t.Fatal(err)
	}
	if summary.Imported != 1 || summary.AlreadyPresent != 0 || summary.Skipped != 0 {
		t.Fatalf("summary = %+v", summary)
	}

	got := results(t, client)
	if len(got) != 1 {
		t.Fatalf("got %d results, want 1", len(got))
	}
	r := got[0]
	if r.Status != models.Completed || r.Trigger != models.Scheduled {
		t.Errorf("status/trigger = %s/%s, want completed/scheduled", r.Status, r.Trigger)
	}
	assertInt64Ptr(t, "download_bps", r.DownloadBPS, 1000000000)
	assertInt64Ptr(t, "upload_bps", r.UploadBPS, 500000000)
	assertInt64Ptr(t, "server_id", r.ServerID, 1234)
	assertFloatPtr(t, "ping_ms", r.PingMS, 2.5)
	assertFloatPtr(t, "ping_jitter_ms", r.PingJitterMS, 0.42)
	assertFloatPtr(t, "download_latency_ms", r.DownloadLatencyMS, 4.25)
	assertFloatPtr(t, "download_jitter_ms", r.DownloadJitterMS, 0.75)
	assertFloatPtr(t, "upload_latency_ms", r.UploadLatencyMS, 12.5)
	assertFloatPtr(t, "upload_jitter_ms", r.UploadJitterMS, 1.5)
	assertFloatPtr(t, "packet_loss", r.PacketLoss, 0.5)
	assertStringPtr(t, "raw", r.Raw, raw)
	assertInt64Ptr(t, "imported_id", r.ImportedID, 10)
	client.AssertDatabaseHas("servers", db.Values{"id": 1234, "name": "Example Net", "selected": false})
}

func assertInt64Ptr(t *testing.T, name string, got *int64, want int64) {
	t.Helper()
	if got == nil || *got != want {
		t.Errorf("%s = %v, want %d", name, got, want)
	}
}

func assertFloatPtr(t *testing.T, name string, got *float64, want float64) {
	t.Helper()
	if got == nil || *got != want {
		t.Errorf("%s = %v, want %v", name, got, want)
	}
}

func assertStringPtr(t *testing.T, name string, got *string, want string) {
	t.Helper()
	if got == nil || *got != want {
		t.Errorf("%s = %v, want %q", name, got, want)
	}
}

func TestImportFailedTest(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 11:00:00", data: completedJSON(1234, "Example Net", 1000)},
		{id: 2, status: "failed", scheduled: false, createdAt: "2026-12-23 12:00:00", data: failedJSON("No servers defined", 1234)},
	})

	summary, err := importer.Import(client.Context(), src, time.UTC)
	if err != nil {
		t.Fatal(err)
	}
	if summary.Imported != 2 {
		t.Fatalf("summary = %+v", summary)
	}

	got := results(t, client)
	if len(got) != 2 {
		t.Fatalf("got %d results, want 2", len(got))
	}
	r := got[1]
	if r.Status != models.Failed || r.Trigger != models.Manual {
		t.Errorf("status/trigger = %s/%s, want failed/manual", r.Status, r.Trigger)
	}
	if r.Error == nil || *r.Error != "No servers defined" {
		t.Errorf("error = %v, want No servers defined", r.Error)
	}
	if r.ServerID == nil || *r.ServerID != 1234 {
		t.Errorf("server_id = %v, want 1234", r.ServerID)
	}
	if r.DownloadBPS != nil || r.UploadBPS != nil || r.PingMS != nil || r.PacketLoss != nil {
		t.Errorf("failed result should have no measurements: %+v", r)
	}
}

func TestImportSkipsUnfinishedTest(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "running", scheduled: true, createdAt: "2026-12-23 12:00:00", data: "{}"},
	})

	summary, err := importer.Import(client.Context(), src, time.UTC)
	if err != nil {
		t.Fatal(err)
	}
	if summary.Imported != 0 || summary.Skipped != 1 {
		t.Errorf("summary = %+v, want 0 imported and 1 skipped", summary)
	}
	if got := results(t, client); len(got) != 0 {
		t.Errorf("got %d results, want 0", len(got))
	}
}

func TestImportConvertsDatesToUTC(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:01", data: completedJSON(1234, "Example Net", 125000000)},
	})

	if _, err := importer.Import(client.Context(), src, mustLocation(t, "America/Guayaquil")); err != nil {
		t.Fatal(err)
	}

	got := results(t, client)
	if len(got) != 1 {
		t.Fatalf("got %d results, want 1", len(got))
	}
	want := time.Date(2026, 12, 23, 17, 0, 1, 0, time.UTC)
	if !got[0].StartedAt.Equal(want) {
		t.Errorf("started_at = %s, want %s", got[0].StartedAt.UTC(), want)
	}
}

func TestImportCommandRejectsInvalidTimezone(t *testing.T) {
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:01", data: completedJSON(1234, "Example Net", 125000000)},
	})

	cases := []struct {
		name string
		args []string
	}{
		{"missing", []string{"results:import", src}},
		{"local", []string{"results:import", "--timezone=Local", src}},
		{"unknown", []string{"results:import", "--timezone=Mars/Olympus", src}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			client := tests.New(t)
			client.CommandArgs(c.args).
				AssertFailed().
				AssertErrorOutputContains("--timezone")

			if got := results(t, client); len(got) != 0 {
				t.Errorf("got %d results, want 0", len(got))
			}
		})
	}
}

func TestImportCanBeRepeatedWithNewResults(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:00", data: completedJSON(1234, "Example Net", 100000000)},
	})

	loc := mustLocation(t, "UTC")
	first, err := importer.Import(client.Context(), src, loc)
	if err != nil {
		t.Fatal(err)
	}
	if first.Imported != 1 {
		t.Fatalf("first import = %+v", first)
	}

	writeSourceRows(t, src, []sourceRow{
		{id: 2, status: "completed", scheduled: true, createdAt: "2026-12-23 13:00:00", data: completedJSON(1234, "Example Net", 200000000)},
	})

	second, err := importer.Import(client.Context(), src, loc)
	if err != nil {
		t.Fatal(err)
	}
	if second.Imported != 1 || second.AlreadyPresent != 1 {
		t.Fatalf("second import = %+v, want 1 imported and 1 already present", second)
	}

	got := results(t, client)
	if len(got) != 2 {
		t.Fatalf("got %d results, want 2", len(got))
	}
	if *got[0].DownloadBPS != 800000000 || *got[1].DownloadBPS != 1600000000 {
		t.Errorf("speeds = %d, %d", *got[0].DownloadBPS, *got[1].DownloadBPS)
	}
}

func TestImportReadsReadOnlyFile(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source?v=1#frag.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:00", data: completedJSON(1234, "Example Net", 125000000)},
	})
	if err := os.Chmod(src, 0o400); err != nil {
		t.Fatal(err)
	}
	before, err := os.Stat(src)
	if err != nil {
		t.Fatal(err)
	}

	summary, err := importer.Import(client.Context(), src, time.UTC)
	if err != nil {
		t.Fatal(err)
	}
	if summary.Imported != 1 {
		t.Errorf("summary = %+v", summary)
	}

	after, err := os.Stat(src)
	if err != nil {
		t.Fatal(err)
	}
	if !after.ModTime().Equal(before.ModTime()) || after.Size() != before.Size() {
		t.Errorf("source file changed during import")
	}
}

func TestImportCommandFailsWhenSourceMissing(t *testing.T) {
	client := tests.New(t)
	missing := filepath.Join(t.TempDir(), "missing.sqlite")

	client.CommandArgs([]string{"results:import", "--timezone=UTC", missing}).
		AssertFailed().
		AssertErrorOutputContains(missing)

	if _, err := os.Stat(missing); !os.IsNotExist(err) {
		t.Errorf("expected %s not to exist, got err=%v", missing, err)
	}
}

func TestImportKeepsExistingSelectedServer(t *testing.T) {
	client := tests.New(t)
	existing := models.Server{ID: 1234, Name: "Preferred Name", Location: "Old Town", Country: "Oldland", Host: "old.example.net", Selected: true}
	if err := model.Create(client.Context(), &existing); err != nil {
		t.Fatal(err)
	}

	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:00", data: completedJSON(1234, "New Name", 125000000)},
	})

	if _, err := importer.Import(client.Context(), src, time.UTC); err != nil {
		t.Fatal(err)
	}

	client.AssertDatabaseHas("servers", db.Values{"id": 1234, "name": "Preferred Name", "selected": true})
}

func TestImportFailedTestWithoutServerDetails(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "failed", scheduled: true, createdAt: "2026-12-23 12:00:00", data: failedJSON("Server unreachable", 9999)},
	})

	summary, err := importer.Import(client.Context(), src, time.UTC)
	if err != nil {
		t.Fatal(err)
	}
	if summary.Imported != 1 {
		t.Fatalf("summary = %+v", summary)
	}

	got := results(t, client)
	if len(got) != 1 {
		t.Fatalf("got %d results, want 1", len(got))
	}
	if got[0].ServerID != nil {
		t.Errorf("server_id = %v, want nil", *got[0].ServerID)
	}
	client.AssertDatabaseMissing("servers", db.Values{"id": 9999})
}

func TestImportSkipsUnreadableResult(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:00", data: completedJSON(1234, "Example Net", 125000000)},
		{id: 42, status: "completed", scheduled: true, createdAt: "2026-12-23 13:00:00", data: "{not valid json"},
	})

	client.CommandArgs([]string{"results:import", "--timezone=UTC", src}).
		AssertSuccessful().
		AssertErrorOutputContains("42").
		AssertOutputContains("1 imported")

	got := results(t, client)
	if len(got) != 1 || *got[0].ImportedID != 1 {
		t.Errorf("got %+v, want only result 1", got)
	}
}

func TestImportCommandReportsRepeatedImportWithoutNews(t *testing.T) {
	client := tests.New(t)
	rows := make([]sourceRow, 729)
	base := time.Date(2026, 11, 20, 0, 0, 0, 0, time.UTC)
	for i := range rows {
		rows[i] = sourceRow{
			id:        int64(i + 1),
			status:    "completed",
			scheduled: true,
			createdAt: base.Add(time.Duration(i) * time.Hour).Format("2006-01-02 15:04:05"),
			data:      completedJSON(1234, "Example Net", 125000000),
		}
	}
	src := createSourceDB(t, "source.sqlite", rows)

	client.CommandArgs([]string{"results:import", "--timezone=UTC", src}).
		AssertSuccessful().
		AssertOutputContains("729 imported")

	client.CommandArgs([]string{"results:import", "--timezone=UTC", src}).
		AssertSuccessful().
		AssertOutputContains("0 imported").
		AssertOutputContains("729 already present")
}

func TestImportSkipsNullData(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:00", data: completedJSON(1234, "Example Net", 125000000)},
		{id: 2, status: "running", scheduled: true, createdAt: "2026-12-23 12:30:00", dataNull: true},
		{id: 42, status: "completed", scheduled: true, createdAt: "2026-12-23 13:00:00", dataNull: true},
	})

	summary, err := importer.Import(client.Context(), src, time.UTC)
	if err != nil {
		t.Fatal(err)
	}
	if summary.Imported != 1 || summary.Skipped != 2 {
		t.Fatalf("summary = %+v, want 1 imported and 2 skipped", summary)
	}
	if len(summary.Unreadable) != 1 || summary.Unreadable[0] != 42 {
		t.Errorf("unreadable = %v, want [42]", summary.Unreadable)
	}

	got := results(t, client)
	if len(got) != 1 || *got[0].ImportedID != 1 {
		t.Errorf("got %+v, want only result 1", got)
	}
}

func TestImportRollsBackOnUnexpectedError(t *testing.T) {
	client := tests.New(t)
	src := createSourceDB(t, "source.sqlite", []sourceRow{
		{id: 1, status: "completed", scheduled: true, createdAt: "2026-12-23 12:00:00", data: completedJSON(1234, "Example Net", 125000000)},
		{id: 2, status: "failed", scheduled: true, createdAt: "not-a-date", data: failedJSON("Network down", 1234)},
	})

	_, err := importer.Import(client.Context(), src, time.UTC)
	if err == nil {
		t.Fatal("expected error for unparseable created_at")
	}

	if got := results(t, client); len(got) != 0 {
		t.Errorf("got %d results, want 0", len(got))
	}
	client.AssertDatabaseMissing("servers", db.Values{"id": 1234})
}

# Design

## Context

The source `results` table holds `id`, `status`, `scheduled`, `created_at`, and a `data` column. For completed tests, `data` is the Ookla CLI's own JSON, the format `speedtest/ookla.go` already parses. For failed tests it is `{"type":"log","level":"error","message":"...","server":{"id":1}}`. `created_at` is text (`2006-01-02 15:04:05`) without a zone. The source may be in use while it is read.

The relevant part of the real source table, which test fixtures must copy exactly:

```sql
CREATE TABLE "results" ("id" integer primary key autoincrement not null, "service" varchar not null default ('ookla'), "ping" float, "download" integer, "upload" integer, "comments" text, "data" text, "status" varchar not null, "scheduled" tinyint(1) not null default ('0'), "created_at" datetime, "updated_at" datetime, "benchmarks" text, "healthy" tinyint(1), "download_bytes" integer, "upload_bytes" integer, "dispatched_by" integer)
```

Two consequences: the Go driver converts a `datetime` column to a time in UTC, which would lose the fact that it is local time, so the query reads it as `cast(created_at as text)`. And `data` can be NULL, for example in a test that never started.

The target already has `results.imported_id`, nullable and unique.

## Goals / Non-Goals

**Goals:** one parser for live and imported results, and one short code path that is easy to delete once the migration is over.

**Non-Goals:** speed for very large databases. The known source has under a thousand rows.

## Decisions

- **Package `importer`, command `commands/import_results.go`.** The command parses options and prints. `importer.Import(ctx, path, location) (Summary, error)` does the work, so tests can call either.
- **Reuse the CLI parser.** Export it as `speedtest.ParseResult`. The alternative, reading the source's own numeric columns, would lose latencies and jitter and need a second unit conversion.
- **Share the mapping to a result.** Move the assignment of measurements to a `Measurement` method that fills a `models.Result`, used by `Tester` and the importer. Two copies of 13 fields would drift apart.
- **Open the source with `database/sql` and `mode=ro`.** The framework's SQLite driver already registers `modernc.org/sqlite`, so there is no new dependency. The framework's own connections were rejected because they are configured at startup, turn on WAL, and create missing files. Build the DSN as an escaped `file:` URL, so a path with `?` or `#` cannot change the options.
- **Skip by `imported_id`.** Load the imported IDs first and skip them. An upsert was rejected because it would overwrite existing rows.
- **One transaction for the target.** Read the source completely before writing.
- **Insert only missing servers,** using the details from the newest completed test that names each one. Add them before the results, because `server_id` is a foreign key.
- **Time zone is a required option without a default.** A wrong value silently shifts the whole history, so it must be a choice. Reject an empty value and `Local`, which Go accepts and which depend on the machine.

## Risks / Trade-offs

- [A wrong time zone shifts every date, and a second import does not fix it] → The command prints the first and last imported dates in UTC so the owner can compare them.
- [Both applications test the same line during the transition] → Expected. They are different tests, and both are kept.
- [Results are missing if the source prunes them first] → Accepted by the owner in ADR 0005.

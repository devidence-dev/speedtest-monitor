package speedtest

import (
	"testing"
	"time"
)

func TestDue(t *testing.T) {
	at := func(value string) time.Time {
		parsed, err := time.Parse(time.RFC3339, value)
		if err != nil {
			t.Fatal(err)
		}

		return parsed
	}

	cases := []struct {
		name, expression, timezone, last, now string
		want                                  bool
	}{
		{"the hour passed since the last check", "0 * * * *", "UTC", "2026-01-01T09:59:55Z", "2026-01-01T10:00:05Z", true},
		{"the hour was already handled", "0 * * * *", "UTC", "2026-01-01T10:00:05Z", "2026-01-01T10:00:15Z", false},
		{"the check lands exactly on the hour", "0 * * * *", "UTC", "2026-01-01T09:59:50Z", "2026-01-01T10:00:00Z", true},
		{"a check that landed on the hour is not repeated", "0 * * * *", "UTC", "2026-01-01T10:00:00Z", "2026-01-01T10:00:10Z", false},
		{"08:00 in Guayaquil is 13:00 UTC", "0 8 * * *", "America/Guayaquil", "2026-01-01T12:59:55Z", "2026-01-01T13:00:05Z", true},
		{"08:00 UTC is not 08:00 in Guayaquil", "0 8 * * *", "America/Guayaquil", "2026-01-01T07:59:55Z", "2026-01-01T08:00:05Z", false},
		{"an empty schedule never runs", "", "UTC", "2026-01-01T09:59:55Z", "2026-01-01T10:00:05Z", false},
		{"February 30 never comes", "0 0 30 2 *", "UTC", "2026-01-01T09:59:55Z", "2026-01-01T10:00:05Z", false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := due(c.expression, c.timezone, at(c.last), at(c.now))
			if err != nil {
				t.Fatal(err)
			}
			if got != c.want {
				t.Errorf("due = %v, want %v", got, c.want)
			}
		})
	}
}

func TestDueRejectsInvalidSettings(t *testing.T) {
	for _, c := range [][2]string{{"not a cron", "UTC"}, {"@every 5m", "UTC"}, {"0 * * * *", "Mars/Olympus"}} {
		if _, err := due(c[0], c[1], time.Now(), time.Now()); err == nil {
			t.Errorf("due(%q, %q) returned no error", c[0], c[1])
		}
	}
}

func TestNext(t *testing.T) {
	at := func(value string) time.Time {
		parsed, err := time.Parse(time.RFC3339, value)
		if err != nil {
			t.Fatal(err)
		}

		return parsed
	}

	cases := []struct {
		name, expression, timezone, after string
		want                              time.Time
	}{
		{"normal hourly schedule", "0 * * * *", "UTC", "2026-01-01T10:20:00Z", at("2026-01-01T11:00:00Z")},
		{"schedule in a time zone", "0 * * * *", "America/Guayaquil", "2026-01-01T15:20:00Z", at("2026-01-01T16:00:00Z")},
		{"daily schedule in a time zone", "0 8 * * *", "America/Guayaquil", "2026-01-01T12:00:00Z", at("2026-01-01T13:00:00Z")},
		{"empty schedule", "", "UTC", "2026-01-01T10:20:00Z", time.Time{}},
		{"schedule that never comes", "0 0 30 2 *", "UTC", "2026-01-01T10:20:00Z", time.Time{}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := Next(c.expression, c.timezone, at(c.after))
			if err != nil {
				t.Fatal(err)
			}
			if !got.Equal(c.want) {
				t.Errorf("Next = %s, want %s", got, c.want)
			}
		})
	}
}

func TestNextRejectsInvalidSettings(t *testing.T) {
	for _, c := range [][2]string{{"not a cron", "UTC"}, {"@every 5m", "UTC"}, {"0 * * * *", "Mars/Olympus"}} {
		if _, err := Next(c[0], c[1], time.Now()); err == nil {
			t.Errorf("Next(%q, %q) returned no error", c[0], c[1])
		}
	}
}

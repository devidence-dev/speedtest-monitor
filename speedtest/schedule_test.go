package speedtest

import (
	"errors"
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

func TestValidateSchedule(t *testing.T) {
	cases := []struct {
		name        string
		expr, tz    string
		wantExpr    string
		wantTZ      string
		wantExprErr bool
		wantTZErr   bool
	}{
		{"valid hourly with outer spaces", "  0 * * * *  ", "  America/Guayaquil  ", "0 * * * *", "America/Guayaquil", false, false},
		{"empty expression disables schedule", "", "UTC", "", "UTC", false, false},
		{"empty expression still requires timezone", "", "", "", "", false, true},
		{"refuses Local timezone", "0 * * * *", "Local", "0 * * * *", "Local", false, true},
		{"refuses unknown timezone", "0 * * * *", "Mars/Olympus", "0 * * * *", "Mars/Olympus", false, true},
		{"refuses CRON_TZ=", "CRON_TZ=UTC 0 * * * *", "UTC", "CRON_TZ=UTC 0 * * * *", "UTC", true, false},
		{"refuses TZ=", "TZ=UTC 0 * * * *", "UTC", "TZ=UTC 0 * * * *", "UTC", true, false},
		{"refuses @every descriptor", "@every 5m", "UTC", "@every 5m", "UTC", true, false},
		{"refuses @hourly descriptor", "@hourly", "UTC", "@hourly", "UTC", true, false},
		{"refuses invalid minute", "61 * * * *", "UTC", "61 * * * *", "UTC", true, false},
		{"refuses six fields", "0 0 * * * *", "UTC", "0 0 * * * *", "UTC", true, false},
		{"refuses four fields", "0 * * *", "UTC", "0 * * *", "UTC", true, false},
		{"refuses Feb 30 that never comes", "0 0 30 2 *", "UTC", "0 0 30 2 *", "UTC", true, false},
		{"reports both errors together", "@hourly", "Local", "@hourly", "Local", true, true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			expr, tz, err := ValidateSchedule(tc.expr, tc.tz)
			if expr != tc.wantExpr || tz != tc.wantTZ {
				t.Errorf("trimmed = (%q, %q), want (%q, %q)", expr, tz, tc.wantExpr, tc.wantTZ)
			}
			var invalid *ScheduleValidationError
			if !errors.As(err, &invalid) {
				invalid = &ScheduleValidationError{}
			}
			if (invalid.Expression != "") != tc.wantExprErr || (invalid.Timezone != "") != tc.wantTZErr {
				t.Errorf("problems = %+v, want expression=%v timezone=%v", *invalid, tc.wantExprErr, tc.wantTZErr)
			}
		})
	}
}

func TestNextTimesDaylightSavingChange(t *testing.T) {
	// America/New_York springs forward on 2026-03-08 at 02:00 EST -> 03:00 EDT.
	after := time.Date(2026, 3, 8, 5, 30, 0, 0, time.UTC) // 00:30 EST
	times, err := NextTimes("0 * * * *", "America/New_York", after, 3)
	if err != nil {
		t.Fatal(err)
	}
	want := []time.Time{
		time.Date(2026, 3, 8, 6, 0, 0, 0, time.UTC), // 01:00 EST
		time.Date(2026, 3, 8, 7, 0, 0, 0, time.UTC), // 03:00 EDT
		time.Date(2026, 3, 8, 8, 0, 0, 0, time.UTC), // 04:00 EDT
	}
	if len(times) != len(want) {
		t.Fatalf("got %d times, want %d", len(times), len(want))
	}
	for i := range want {
		if !times[i].Equal(want[i]) {
			t.Errorf("times[%d] = %s, want %s", i, times[i], want[i])
		}
	}
}

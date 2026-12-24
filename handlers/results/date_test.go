package results

import (
	"strings"
	"testing"
	"time"
)

type dateFilterCase struct {
	name      string
	input     string
	now       time.Time
	loc       *time.Location
	wantOK    bool
	wantStart time.Time
	wantEnd   time.Time
	wantLabel string
}

func assertDateFilterCase(t *testing.T, tc dateFilterCase) {
	t.Helper()
	got, ok := parseDateFilter(tc.input, tc.now, tc.loc)
	if ok != tc.wantOK {
		t.Fatalf("parseDateFilter(%q) ok = %v, want %v (got %+v)", tc.input, ok, tc.wantOK, got)
	}
	if !ok {
		return
	}
	if !got.Start.Equal(tc.wantStart) {
		t.Errorf("Start = %v, want %v", got.Start, tc.wantStart)
	}
	if !got.End.Equal(tc.wantEnd) {
		t.Errorf("End = %v, want %v", got.End, tc.wantEnd)
	}
	if got.Label != tc.wantLabel {
		t.Errorf("Label = %q, want %q", got.Label, tc.wantLabel)
	}
}

func TestParseDateFilter(t *testing.T) {
	utc := time.UTC
	now := time.Date(2026, time.December, 23, 15, 30, 0, 0, utc)

	cases := []dateFilterCase{
		{
			name:      "today",
			input:     "today",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "TODAY uppercase with spaces",
			input:     "  TODAY  ",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "yesterday",
			input:     "yesterday",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 22, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantLabel: "22 Dec 2026",
		},
		{
			name:      "ISO day",
			input:     "2026-12-23",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "ISO month",
			input:     "2026-12",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 1, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2027, time.January, 1, 0, 0, 0, 0, utc),
			wantLabel: "December 2026",
		},
		{
			name:      "slash day first with year",
			input:     "23/12/2026",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "slash day first without year when date is today",
			input:     "23/12",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "slash day first without year when today is before the date",
			input:     "23/12",
			now:       time.Date(2026, time.December, 10, 12, 0, 0, 0, utc),
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2025, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2025, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2025",
		},
		{
			name:      "day and short month with today after",
			input:     "23 dec",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "day and short month with today before",
			input:     "23 dec",
			now:       time.Date(2026, time.December, 10, 12, 0, 0, 0, utc),
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2025, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2025, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2025",
		},
		{
			name:      "day and full month",
			input:     "23 december",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "day short month year",
			input:     "23 dec 2026",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "day full month year",
			input:     "23 december 2026",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.December, 24, 0, 0, 0, 0, utc),
			wantLabel: "23 Dec 2026",
		},
		{
			name:      "single digit day",
			input:     "1 jan 2020",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2020, time.January, 1, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2020, time.January, 2, 0, 0, 0, 0, utc),
			wantLabel: "1 Jan 2020",
		},
		{
			name:      "month only already started",
			input:     "dec",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 1, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2027, time.January, 1, 0, 0, 0, 0, utc),
			wantLabel: "December 2026",
		},
		{
			name:      "month only in future of current year rolls back",
			input:     "dec",
			now:       time.Date(2026, time.November, 30, 23, 59, 0, 0, utc),
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2025, time.December, 1, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.January, 1, 0, 0, 0, 0, utc),
			wantLabel: "December 2025",
		},
		{
			name:      "month prefix dece",
			input:     "dece",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 1, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2027, time.January, 1, 0, 0, 0, 0, utc),
			wantLabel: "December 2026",
		},
		{
			name:      "month prefix sept",
			input:     "sept",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.September, 1, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2026, time.October, 1, 0, 0, 0, 0, utc),
			wantLabel: "September 2026",
		},
		{
			name:      "full month with year",
			input:     "december 2026",
			now:       now,
			loc:       utc,
			wantOK:    true,
			wantStart: time.Date(2026, time.December, 1, 0, 0, 0, 0, utc),
			wantEnd:   time.Date(2027, time.January, 1, 0, 0, 0, 0, utc),
			wantLabel: "December 2026",
		},
		{name: "empty string", input: "", now: now, loc: utc, wantOK: false},
		{name: "not a date", input: "hello", now: now, loc: utc, wantOK: false},
		{name: "two letter month prefix", input: "de", now: now, loc: utc, wantOK: false},
		{name: "word starting with month prefix", input: "decimal", now: now, loc: utc, wantOK: false},
		{name: "impossible date 31/02", input: "31/02", now: now, loc: utc, wantOK: false},
		{name: "impossible ISO date", input: "2026-02-30", now: now, loc: utc, wantOK: false},
		{name: "impossible day in month", input: "32 dec 2026", now: now, loc: utc, wantOK: false},
		{name: "future day", input: "31 dec 2027", now: now, loc: utc, wantOK: false},
		{name: "future day in current year", input: "24 dec 2026", now: now, loc: utc, wantOK: false},
		{name: "future month", input: "2027-01", now: now, loc: utc, wantOK: false},
		{name: "future month name", input: "jan 2027", now: now, loc: utc, wantOK: false},
		{name: "over 50 chars truncated", input: "2026-12-23" + strings.Repeat(" ", 60), now: now, loc: utc, wantOK: true, wantStart: time.Date(2026, time.December, 23, 0, 0, 0, 0, utc), wantEnd: time.Date(2026, time.December, 24, 0, 0, 0, 0, utc), wantLabel: "23 Dec 2026"},
		{name: "over 50 chars with garbage after", input: "2026-12-23" + strings.Repeat("x", 60), now: now, loc: utc, wantOK: false},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			assertDateFilterCase(t, tc)
		})
	}
}

func TestParseDateFilterSpringForwardDST(t *testing.T) {
	ny, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, time.March, 10, 12, 0, 0, 0, ny)

	got, ok := parseDateFilter("2026-03-08", now, ny)
	if !ok {
		t.Fatal("expected 2026-03-08 to parse")
	}

	wantStart := time.Date(2026, time.March, 8, 0, 0, 0, 0, ny)
	wantEnd := time.Date(2026, time.March, 9, 0, 0, 0, 0, ny)
	if !got.Start.Equal(wantStart) || !got.End.Equal(wantEnd) {
		t.Fatalf("got [%v, %v), want [%v, %v)", got.Start, got.End, wantStart, wantEnd)
	}
	// Spring-forward day in America/New_York is 23 hours long, not 24.
	if diff := got.End.Sub(got.Start); diff != 23*time.Hour {
		t.Fatalf("DST day duration = %v, want 23h", diff)
	}
}

func TestParseDateFilterMidnightDSTHavana(t *testing.T) {
	havana, err := time.LoadLocation("America/Havana")
	if err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, time.March, 10, 12, 0, 0, 0, havana)

	// In America/Havana, 2026-03-08 skips 00:00–00:59 and starts at 01:00 CDT.
	day, ok := parseDateFilter("2026-03-08", now, havana)
	if !ok {
		t.Fatal("expected 2026-03-08 in America/Havana to parse")
	}
	wantStart := time.Date(2026, time.March, 8, 1, 0, 0, 0, havana)
	wantEnd := time.Date(2026, time.March, 9, 0, 0, 0, 0, havana)
	if !day.Start.Equal(wantStart) || !day.End.Equal(wantEnd) {
		t.Fatalf("2026-03-08 got [%v, %v), want [%v, %v)", day.Start, day.End, wantStart, wantEnd)
	}
	if diff := day.End.Sub(day.Start); diff != 23*time.Hour {
		t.Fatalf("2026-03-08 duration = %v, want 23h", diff)
	}
	if day.Label != "8 Mar 2026" {
		t.Fatalf("2026-03-08 label = %q, want %q", day.Label, "8 Mar 2026")
	}

	prev, ok := parseDateFilter("2026-03-07", now, havana)
	if !ok {
		t.Fatal("expected 2026-03-07 in America/Havana to parse")
	}
	wantPrevStart := time.Date(2026, time.March, 7, 0, 0, 0, 0, havana)
	if !prev.Start.Equal(wantPrevStart) || !prev.End.Equal(wantStart) {
		t.Fatalf("2026-03-07 got [%v, %v), want [%v, %v)", prev.Start, prev.End, wantPrevStart, wantStart)
	}
	if diff := prev.End.Sub(prev.Start); diff != 24*time.Hour {
		t.Fatalf("2026-03-07 duration = %v, want 24h", diff)
	}
}

func TestParseDateFilterLeapDayBeforeNextLeapYear(t *testing.T) {
	utc := time.UTC
	now := time.Date(2028, time.January, 10, 12, 0, 0, 0, utc)

	got, ok := parseDateFilter("29 feb", now, utc)
	if !ok {
		t.Fatal("expected 29 feb on 10 Jan 2028 to resolve to 29 Feb 2024")
	}
	wantStart := time.Date(2024, time.February, 29, 0, 0, 0, 0, utc)
	wantEnd := time.Date(2024, time.March, 1, 0, 0, 0, 0, utc)
	if !got.Start.Equal(wantStart) || !got.End.Equal(wantEnd) {
		t.Fatalf("got [%v, %v), want [%v, %v)", got.Start, got.End, wantStart, wantEnd)
	}
	if got.Label != "29 Feb 2024" {
		t.Fatalf("label = %q, want %q", got.Label, "29 Feb 2024")
	}
}

func TestTruncateDateFilter(t *testing.T) {
	long := strings.Repeat("a", 80)
	got := truncateDateFilter("  " + long + "  ")
	if len([]rune(got)) != maxDateRunes {
		t.Fatalf("len = %d, want %d", len([]rune(got)), maxDateRunes)
	}
}

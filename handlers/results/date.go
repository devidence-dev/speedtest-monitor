package results

import (
	"strconv"
	"strings"
	"time"
)

const maxDateRunes = 50

type dateRange struct {
	Start time.Time
	End   time.Time
	Label string
}

var monthNames = [12]string{
	"january", "february", "march", "april", "may", "june",
	"july", "august", "september", "october", "november", "december",
}

func truncateDateFilter(raw string) string {
	trimmed := strings.TrimSpace(raw)
	runes := []rune(trimmed)
	if len(runes) > maxDateRunes {
		return string(runes[:maxDateRunes])
	}
	return trimmed
}

func parseDateFilter(raw string, now time.Time, loc *time.Location) (dateRange, bool) {
	text := strings.ToLower(truncateDateFilter(raw))
	if text == "" {
		return dateRange{}, false
	}

	localNow := now.In(loc)
	today := firstInstantOfDay(localNow.Year(), localNow.Month(), localNow.Day(), loc)
	currentMonth := firstInstantOfDay(localNow.Year(), localNow.Month(), 1, loc)

	switch text {
	case "today":
		return dayRange(localNow.Year(), localNow.Month(), localNow.Day(), loc)
	case "yesterday":
		y := time.Date(localNow.Year(), localNow.Month(), localNow.Day()-1, 0, 0, 0, 0, time.UTC)
		return dayRange(y.Year(), y.Month(), y.Day(), loc)
	}

	if strings.Contains(text, "-") {
		return parseISO(text, today, currentMonth, loc)
	}
	if strings.Contains(text, "/") {
		return parseSlash(text, today, loc)
	}

	return parseNamedDate(strings.Fields(text), today, currentMonth, loc)
}

func parseISO(text string, today, currentMonth time.Time, loc *time.Location) (dateRange, bool) {
	parts := strings.Split(text, "-")
	switch len(parts) {
	case 2:
		year, ok1 := parseYear(parts[0])
		month, ok2 := parseMonthNumber(parts[1])
		if !ok1 || !ok2 {
			return dateRange{}, false
		}
		return monthRangeIfNotFuture(year, month, currentMonth, loc)
	case 3:
		year, ok1 := parseYear(parts[0])
		month, ok2 := parseMonthNumber(parts[1])
		day, ok3 := parsePositiveInt(parts[2], 1, 31)
		if !ok1 || !ok2 || !ok3 {
			return dateRange{}, false
		}
		return dayRangeIfNotFuture(year, month, day, today, loc)
	default:
		return dateRange{}, false
	}
}

func parseSlash(text string, today time.Time, loc *time.Location) (dateRange, bool) {
	parts := strings.Split(text, "/")
	switch len(parts) {
	case 2:
		day, ok1 := parsePositiveInt(parts[0], 1, 31)
		month, ok2 := parseMonthNumber(parts[1])
		if !ok1 || !ok2 {
			return dateRange{}, false
		}
		return mostRecentDay(day, month, today, loc)
	case 3:
		day, ok1 := parsePositiveInt(parts[0], 1, 31)
		month, ok2 := parseMonthNumber(parts[1])
		year, ok3 := parseYear(parts[2])
		if !ok1 || !ok2 || !ok3 {
			return dateRange{}, false
		}
		return dayRangeIfNotFuture(year, month, day, today, loc)
	default:
		return dateRange{}, false
	}
}

func parseNamedDate(fields []string, today, currentMonth time.Time, loc *time.Location) (dateRange, bool) {
	switch len(fields) {
	case 1:
		month, ok := matchMonth(fields[0])
		if !ok {
			return dateRange{}, false
		}
		year := today.Year()
		start := firstInstantOfDay(year, month, 1, loc)
		if start.After(currentMonth) {
			year--
		}
		return monthRange(year, month, loc), true
	case 2:
		return parseNamedPair(fields[0], fields[1], today, currentMonth, loc)
	case 3:
		day, dok := parsePositiveInt(fields[0], 1, 31)
		month, mok := matchMonth(fields[1])
		year, yok := parseYear(fields[2])
		if !dok || !mok || !yok {
			return dateRange{}, false
		}
		return dayRangeIfNotFuture(year, month, day, today, loc)
	default:
		return dateRange{}, false
	}
}

func parseNamedPair(first, second string, today, currentMonth time.Time, loc *time.Location) (dateRange, bool) {
	if day, ok := parsePositiveInt(first, 1, 31); ok {
		month, mok := matchMonth(second)
		if !mok {
			return dateRange{}, false
		}
		return mostRecentDay(day, month, today, loc)
	}
	month, mok := matchMonth(first)
	year, yok := parseYear(second)
	if !mok || !yok {
		return dateRange{}, false
	}
	return monthRangeIfNotFuture(year, month, currentMonth, loc)
}

func matchMonth(token string) (time.Month, bool) {
	if len(token) < 3 {
		return 0, false
	}
	for i, name := range monthNames {
		if strings.HasPrefix(name, token) {
			return time.Month(i + 1), true
		}
	}
	return 0, false
}

func parseYear(s string) (int, bool) {
	if len(s) != 4 {
		return 0, false
	}
	y, err := strconv.Atoi(s)
	if err != nil || y < 1 || y > 9999 {
		return 0, false
	}
	return y, true
}

func parseMonthNumber(s string) (time.Month, bool) {
	n, err := strconv.Atoi(s)
	if err != nil || n < 1 || n > 12 {
		return 0, false
	}
	return time.Month(n), true
}

func parsePositiveInt(s string, minVal, maxVal int) (int, bool) {
	n, err := strconv.Atoi(s)
	if err != nil || n < minVal || n > maxVal {
		return 0, false
	}
	return n, true
}

func validCalendarDate(year int, month time.Month, day int) bool {
	utc := time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
	return utc.Year() == year && utc.Month() == month && utc.Day() == day
}

// firstInstantOfDay returns the first instant of the given local calendar date in loc.
// When a clock change skips 00:00 (e.g. America/Havana on 2026-03-08), time.Date may
// land on the previous day; ZoneBounds gives the transition where the target day starts.
func firstInstantOfDay(year int, month time.Month, day int, loc *time.Location) time.Time {
	t := time.Date(year, month, day, 0, 0, 0, 0, loc)
	if t.Year() == year && t.Month() == month && t.Day() == day {
		return t
	}
	_, end := t.ZoneBounds()
	if !end.IsZero() {
		next := end.In(loc)
		if next.Year() == year && next.Month() == month && next.Day() == day {
			return next
		}
	}
	return t
}

func dayRange(year int, month time.Month, day int, loc *time.Location) (dateRange, bool) {
	if !validCalendarDate(year, month, day) {
		return dateRange{}, false
	}
	start := firstInstantOfDay(year, month, day, loc)
	nextDay := time.Date(year, month, day+1, 0, 0, 0, 0, time.UTC)
	end := firstInstantOfDay(nextDay.Year(), nextDay.Month(), nextDay.Day(), loc)
	return dateRange{
		Start: start,
		End:   end,
		Label: start.Format("2 Jan 2006"),
	}, true
}

func dayRangeIfNotFuture(year int, month time.Month, day int, today time.Time, loc *time.Location) (dateRange, bool) {
	dr, ok := dayRange(year, month, day, loc)
	if !ok || dr.Start.After(today) {
		return dateRange{}, false
	}
	return dr, true
}

func mostRecentDay(day int, month time.Month, today time.Time, loc *time.Location) (dateRange, bool) {
	year := today.Year()
	for back := range 9 {
		if dr, ok := dayRange(year-back, month, day, loc); ok && !dr.Start.After(today) {
			return dr, true
		}
	}
	return dateRange{}, false
}

func monthRange(year int, month time.Month, loc *time.Location) dateRange {
	start := firstInstantOfDay(year, month, 1, loc)
	nextMonth := time.Date(year, month+1, 1, 0, 0, 0, 0, time.UTC)
	end := firstInstantOfDay(nextMonth.Year(), nextMonth.Month(), 1, loc)
	return dateRange{
		Start: start,
		End:   end,
		Label: start.Format("January 2006"),
	}
}

func monthRangeIfNotFuture(year int, month time.Month, currentMonth time.Time, loc *time.Location) (dateRange, bool) {
	mr := monthRange(year, month, loc)
	if mr.Start.After(currentMonth) {
		return dateRange{}, false
	}
	return mr, true
}

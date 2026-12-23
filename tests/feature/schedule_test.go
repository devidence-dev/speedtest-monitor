package feature_test

import (
	"net/http"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/models"
	"app/tests"
)

func TestUpdateScheduleEveryHourAndNextThreeTimes(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	client.TravelTo(time.Date(2026, 1, 1, 15, 20, 0, 0, time.UTC)) // 10:20 in Guayaquil

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PutJSON("/settings/schedule", map[string]string{
			"expression": "  0 * * * *  ",
			"timezone":   "  America/Guayaquil  ",
		}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("settings", db.Values{
		"schedule": "0 * * * *",
		"timezone": "America/Guayaquil",
	})

	client.Get("/settings").
		AssertOK().
		AssertInertia("Settings").
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("schedule", func(s *webtest.JSON) {
				s.Equals("expression", "0 * * * *").
					Equals("timezone", "America/Guayaquil").
					Equals("tests_per_month", 720).
					Equals("bytes_per_month", nil).
					Count("next", 3)
			}).Etc()
		})
}

func TestUpdateScheduleTurnedOff(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	configure(t, client, db.Values{"schedule": "0 * * * *", "timezone": "UTC"})

	client.WithHeader("Sec-Fetch-Site", "same-origin").
		From("/settings").
		WithoutRedirects().
		PutJSON("/settings/schedule", map[string]string{
			"expression": "",
			"timezone":   "America/Guayaquil",
		}).
		AssertRedirect("/settings")

	client.AssertDatabaseHas("settings", db.Values{
		"schedule": "",
		"timezone": "America/Guayaquil",
	})

	client.Get("/").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("nextTestAt", nil)

	client.Get("/settings").
		AssertOK().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("schedule", func(s *webtest.JSON) {
				s.Equals("expression", "").
					Equals("timezone", "America/Guayaquil").
					Equals("tests_per_month", 0).
					Equals("bytes_per_month", nil).
					Count("next", 0)
			}).Etc()
		})
}

func TestUpdateScheduleRejectsInvalidValuesAndKeepsPrevious(t *testing.T) {
	cases := []struct {
		name       string
		expression string
		timezone   string
		invalidKey string
		validKey   string
	}{
		{"invalid minute", "61 * * * *", "UTC", "expression", "timezone"},
		{"descriptor", "@every 5m", "UTC", "expression", "timezone"},
		{"CRON_TZ override", "CRON_TZ=UTC 0 * * * *", "UTC", "expression", "timezone"},
		{"never occurs", "0 0 30 2 *", "UTC", "expression", "timezone"},
		{"unknown timezone", "0 * * * *", "Mars/Olympus", "timezone", "expression"},
		{"Local timezone", "0 * * * *", "Local", "timezone", "expression"},
		{"empty timezone with empty expression", "", "", "timezone", "expression"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			client := tests.SignedIn(t, models.RoleAdmin)
			configure(t, client, db.Values{"schedule": "0 */3 * * *", "timezone": "UTC"})

			client.WithHeader("Sec-Fetch-Site", "same-origin").
				PutJSON("/settings/schedule", map[string]string{
					"expression": tc.expression,
					"timezone":   tc.timezone,
				}).
				AssertStatus(http.StatusUnprocessableEntity).
				AssertInvalid(tc.invalidKey).
				AssertValid(tc.validKey)

			client.AssertDatabaseHas("settings", db.Values{
				"schedule": "0 */3 * * *",
				"timezone": "UTC",
			})
		})
	}
}

func TestScheduleCostUsesAverageOfLastHundredCompletedTests(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	ctx := client.Context()
	now := time.Date(2026, 5, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)
	configure(t, client, db.Values{"schedule": "0 * * * *", "timezone": "UTC"})

	// Older test that should be excluded by the 100-test limit.
	ancient := models.Result{
		StartedAt:     now.Add(-200 * time.Hour),
		Status:        models.Completed,
		Trigger:       models.Scheduled,
		DownloadBytes: int64Ptr(999_999_999_999),
		UploadBytes:   int64Ptr(999_999_999_999),
	}
	if err := model.Create(ctx, &ancient); err != nil {
		t.Fatal(err)
	}

	// Failed and incomplete tests must be ignored.
	failed := models.Result{
		StartedAt: now.Add(-1 * time.Minute),
		Status:    models.Failed,
		Trigger:   models.Scheduled,
		Error:     stringPtr("timeout"),
	}
	missingUpload := models.Result{
		StartedAt:     now.Add(-2 * time.Minute),
		Status:        models.Completed,
		Trigger:       models.Scheduled,
		DownloadBytes: int64Ptr(1_000_000),
		UploadBytes:   nil,
	}
	for _, r := range []*models.Result{&failed, &missingUpload} {
		if err := model.Create(ctx, r); err != nil {
			t.Fatal(err)
		}
	}

	// 100 completed tests with both byte counts totaling 2_090_000_000 each (~2.09 GB).
	for i := range 100 {
		r := models.Result{
			StartedAt:     now.Add(-time.Duration(i+1) * time.Hour),
			Status:        models.Completed,
			Trigger:       models.Scheduled,
			DownloadBytes: int64Ptr(1_590_000_000),
			UploadBytes:   int64Ptr(500_000_000),
		}
		if err := model.Create(ctx, &r); err != nil {
			t.Fatal(err)
		}
	}

	wantBytes := int64(720 * 2_090_000_000)
	client.Get("/settings").
		AssertOK().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("schedule", func(s *webtest.JSON) {
				s.Equals("tests_per_month", 720).
					Equals("bytes_per_month", wantBytes).
					Etc()
			}).Etc()
		})
}

func TestScheduleCostCapsEveryMinuteAt43200(t *testing.T) {
	client := tests.SignedIn(t, models.RoleAdmin)
	now := time.Date(2026, 5, 1, 12, 0, 0, 0, time.UTC)
	client.TravelTo(now)
	configure(t, client, db.Values{"schedule": "* * * * *", "timezone": "UTC"})

	client.Get("/settings").
		AssertOK().
		AssertInertiaMatches(func(props *webtest.JSON) {
			props.Scope("schedule", func(s *webtest.JSON) {
				s.Equals("tests_per_month", 43200).Etc()
			}).Etc()
		})
}

package feature_test

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/process"
	"go.laravel.com/processtest"

	"app/models"
	"app/services"
	"app/speedtest"
	"app/tests"
)

const ooklaCommand = "speedtest --accept-license --accept-gdpr --format=json*"

func sample(t *testing.T) processtest.Result {
	t.Helper()
	output, err := os.ReadFile("../../speedtest/testdata/result.json")
	if err != nil {
		t.Fatal(err)
	}

	return processtest.Result{Output: string(output)}
}

func configure(t *testing.T, client *laraveltest.Client, values db.Values) {
	t.Helper()
	settings, err := models.CurrentSettings(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := model.Update(client.Context(), &settings, values); err != nil {
		t.Fatal(err)
	}
}

func check(t *testing.T, client *laraveltest.Client) {
	t.Helper()
	if err := client.Tick("speedtest-schedule"); err != nil {
		t.Fatal(err)
	}
}

func results(t *testing.T, client *laraveltest.Client) []models.Result {
	t.Helper()
	found, err := model.Query[models.Result]().OrderBy("id").Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	return found
}

func TestAScheduledTestRunsOnceWhenItIsDue(t *testing.T) {
	client := tests.New(t)
	processtest.New(client).Respond(ooklaCommand, sample(t)).PreventStrayProcesses()
	configure(t, client, db.Values{"schedule": "0 * * * *", "timezone": "America/Guayaquil"})

	client.TravelTo(time.Date(2026, 1, 1, 9, 59, 55, 0, time.UTC))
	check(t, client)
	if got := results(t, client); len(got) != 0 {
		t.Fatalf("%d tests ran before the hour", len(got))
	}

	client.Travel(10 * time.Second)
	check(t, client)
	client.Travel(10 * time.Second)
	check(t, client)

	got := results(t, client)
	if len(got) != 1 {
		t.Fatalf("%d tests ran, want 1", len(got))
	}
	r := got[0]
	if r.Status != models.Completed || r.Trigger != models.Scheduled || *r.DownloadBPS != 179661006*8 {
		t.Errorf("result = %+v", r)
	}
	if !r.StartedAt.Equal(time.Date(2026, 1, 1, 10, 0, 5, 0, time.UTC)) {
		t.Errorf("started at %s", r.StartedAt)
	}
	client.AssertDatabaseHas("servers", db.Values{"id": 1234, "name": "Example Net"})
}

func TestNothingRunsWithoutASchedule(t *testing.T) {
	client := tests.New(t)
	processes := processtest.New(client)

	check(t, client)
	client.Travel(48 * time.Hour)
	check(t, client)

	processes.AssertNothingRan()
}

func TestAScheduledTestUsesASelectedServer(t *testing.T) {
	client := tests.New(t)
	processes := processtest.New(client).Respond(ooklaCommand, sample(t))
	for _, server := range []models.Server{{ID: 1234, Name: "Old name", Selected: true}, {ID: 99, Name: "Other"}} {
		if err := model.Create(client.Context(), &server); err != nil {
			t.Fatal(err)
		}
	}
	configure(t, client, db.Values{"schedule": "0 * * * *"})

	client.TravelTo(time.Date(2026, 1, 1, 9, 59, 55, 0, time.UTC))
	check(t, client)
	client.Travel(10 * time.Second)
	check(t, client)

	processes.AssertRan("speedtest --accept-license --accept-gdpr --format=json --server-id=1234")
	client.AssertDatabaseHas("servers", db.Values{"id": 1234, "name": "Example Net", "selected": true})
}

func TestAFailedTestIsSavedWithItsError(t *testing.T) {
	cases := []struct {
		name   string
		answer processtest.Answer
		want   string
	}{
		{"CLI error", processtest.Result{ExitCode: 2, ErrorOutput: `{"type":"log","level":"error","message":"No servers defined"}`}, "No servers defined"},
		{"timeout", processtest.TimedOut(processtest.Result{}), "The test took longer than 2m0s."},
		{"missing CLI", processtest.FailedToStart(exec.ErrNotFound), "The Ookla CLI is not installed."},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			client := tests.New(t)
			processtest.New(client).Respond(ooklaCommand, c.answer)

			result, err := services.From(client.Context()).Tester.Run(client.Context(), models.Manual, nil)
			if err != nil {
				t.Fatal(err)
			}
			if result.Status != models.Failed || result.Error == nil || *result.Error != c.want {
				t.Errorf("result = %+v, error = %v", result, result.Error)
			}
			client.AssertDatabaseHas("results", db.Values{"id": result.ID, "status": "failed", "download_bps": nil})
		})
	}
}

type blockedMeter struct{ started, release chan struct{} }

func (m blockedMeter) Measure(context.Context, *int64) (speedtest.Measurement, error) {
	close(m.started)
	<-m.release

	return speedtest.Measurement{}, errors.New("released")
}

func TestOnlyOneTestRunsAtATime(t *testing.T) {
	client := tests.New(t)
	meter := blockedMeter{make(chan struct{}), make(chan struct{})}
	tester := speedtest.NewTester(meter)

	done := make(chan error)
	go func() {
		_, err := tester.Run(client.Context(), models.Manual, nil)
		done <- err
	}()
	<-meter.started

	if _, err := tester.Run(client.Context(), models.Manual, nil); !errors.Is(err, speedtest.ErrBusy) {
		t.Errorf("second test returned %v, want ErrBusy", err)
	}
	close(meter.release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if got := results(t, client); len(got) != 1 {
		t.Errorf("%d results saved, want 1", len(got))
	}
}

func TestInterruptedTestsFailWhenTheServerStarts(t *testing.T) {
	client := tests.New(t)
	interrupted := models.Result{Status: models.Running, Trigger: models.Scheduled, StartedAt: client.Now()}
	if err := model.Create(client.Context(), &interrupted); err != nil {
		t.Fatal(err)
	}

	check(t, client)

	client.AssertDatabaseHas("results", db.Values{"id": interrupted.ID, "status": "failed", "error": "The test was interrupted."})
}

func TestResultsLeftRunningFailAtALaterCheck(t *testing.T) {
	client := tests.New(t)
	check(t, client)

	interrupted := models.Result{Status: models.Running, Trigger: models.Scheduled, StartedAt: client.Now()}
	if err := model.Create(client.Context(), &interrupted); err != nil {
		t.Fatal(err)
	}

	check(t, client)

	client.AssertDatabaseHas("results", db.Values{"id": interrupted.ID, "status": "failed", "error": "The test was interrupted."})
}

func TestACheckDuringALiveTestLeavesItRunning(t *testing.T) {
	client := tests.New(t)
	meter := blockedMeter{make(chan struct{}), make(chan struct{})}
	tester := speedtest.NewTester(meter)
	scheduler := speedtest.NewScheduler(tester)

	done := make(chan error)
	go func() {
		_, err := tester.Run(client.Context(), models.Manual, nil)
		done <- err
	}()
	<-meter.started

	if err := scheduler.Check(client.Context()); err != nil {
		t.Error(err)
	}
	if got := results(t, client); len(got) != 1 || got[0].Status != models.Running {
		t.Errorf("results during a live test = %+v, want one running result", got)
	}

	close(meter.release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}

func TestAScheduledTestThatCouldNotStartIsTriedAgain(t *testing.T) {
	client := tests.New(t)
	processes := processtest.New(client).Respond(ooklaCommand, sample(t))
	configure(t, client, db.Values{"schedule": "0 * * * *", "timezone": "America/Guayaquil"})

	client.TravelTo(time.Date(2026, 1, 1, 9, 59, 55, 0, time.UTC))
	check(t, client)

	if _, err := db.Exec(client.Context(), "create trigger refuse_results before insert on results begin select raise(abort, 'refused'); end"); err != nil {
		t.Fatal(err)
	}
	client.Travel(10 * time.Second)
	if err := client.Tick("speedtest-schedule"); err == nil {
		t.Fatal("check succeeded while inserts into results were refused")
	}
	if _, err := db.Exec(client.Context(), "drop trigger refuse_results"); err != nil {
		t.Fatal(err)
	}

	client.Travel(10 * time.Second)
	check(t, client)
	client.Travel(10 * time.Second)
	check(t, client)

	got := results(t, client)
	if len(got) != 1 || got[0].Status != models.Completed {
		t.Fatalf("results = %+v, want one completed result", got)
	}
	processes.AssertRan("speedtest --accept-license --accept-gdpr --format=json")
}

func TestTheCLIDoesNotInheritTheApplicationEnvironment(t *testing.T) {
	client := tests.New(t)
	processes := processtest.New(client).Respond(ooklaCommand, sample(t))

	if _, err := services.From(client.Context()).Tester.Run(client.Context(), models.Manual, nil); err != nil {
		t.Fatal(err)
	}

	processes.AssertRanWhere(func(cmd *process.Command) bool {
		_, hasPath := cmd.Env["PATH"]
		_, hasHome := cmd.Env["HOME"]

		return !cmd.InheritEnv && len(cmd.Env) == 2 && hasPath && hasHome
	})
}

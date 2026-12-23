package feature_test

import (
	"testing"

	"go.laravel.com/model"

	"app/models"
	"app/tests"
)

func TestResultLoadsWithAndWithoutServer(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	server := models.Server{
		ID:       42,
		Name:     "Example Net",
		Location: "Quito",
		Country:  "Ecuador",
		Host:     "speedtest.example.test:8080",
	}
	if err := model.Create(ctx, &server); err != nil {
		t.Fatal(err)
	}

	withServer := models.Result{
		StartedAt: client.Now(),
		Status:    models.Completed,
		Trigger:   models.Scheduled,
		ServerID:  &server.ID,
	}
	withoutServer := models.Result{
		StartedAt: client.Now(),
		Status:    models.Failed,
		Trigger:   models.Manual,
	}
	if err := model.Create(ctx, &withServer); err != nil {
		t.Fatal(err)
	}
	if err := model.Create(ctx, &withoutServer); err != nil {
		t.Fatal(err)
	}

	loadedWith, err := model.Query[models.Result]().With("server").Find(ctx, withServer.ID)
	if err != nil {
		t.Fatal(err)
	}
	if loadedWith.Server == nil {
		t.Fatal("expected Server to be loaded, got nil")
	}
	if loadedWith.Server.ID != server.ID || loadedWith.Server.Name != server.Name {
		t.Errorf("loaded server = %+v, want %+v", loadedWith.Server, server)
	}

	loadedWithout, err := model.Query[models.Result]().With("server").Find(ctx, withoutServer.ID)
	if err != nil {
		t.Fatal(err)
	}
	if loadedWithout.Server != nil {
		t.Errorf("expected nil Server for result without server_id, got %+v", loadedWithout.Server)
	}
}

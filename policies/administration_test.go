package policies_test

import (
	"testing"

	"app/models"
	"app/policies"
)

func TestAdministerAbility(t *testing.T) {
	admin := models.User{Role: models.RoleAdmin}
	viewer := models.User{Role: models.RoleUser}

	if err := policies.Administer()(t.Context(), &admin); err != nil {
		t.Errorf("expected admin to be allowed, got %v", err)
	}
	if err := policies.Administer()(t.Context(), &viewer); err == nil {
		t.Error("expected viewer to be denied")
	}
}

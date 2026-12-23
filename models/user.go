package models

import (
	"context"
	"strconv"
	"time"

	"go.laravel.com/auth"
)

type Role string

const (
	RoleAdmin Role = "admin"
	RoleUser  Role = "user"
)

type User struct {
	ID        int64     `json:"id"`
	Subject   string    `json:"-"` // Authelia's permanent identifier
	Username  string    `json:"username"`
	Role      Role      `json:"role"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

var _ auth.Authenticatable = User{}

func (u User) AuthIdentifier() string {
	return strconv.FormatInt(u.ID, 10)
}

func (u User) AuthPassword() string {
	return ""
}

func (u User) AuthRememberToken() string {
	return ""
}

func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}

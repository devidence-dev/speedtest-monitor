package models

import "go.laravel.com/model"

// Server is an Ookla server. Its ID is the one Ookla assigns.
type Server struct {
	model.Model

	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Location string `json:"location"`
	Country  string `json:"country"`
	Host     string `json:"host"`
	Selected bool   `json:"selected"`
}

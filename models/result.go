package models

import (
	"time"

	"go.laravel.com/model"
)

type Status string

const (
	Running   Status = "running"
	Completed Status = "completed"
	Failed    Status = "failed"
)

type Trigger string

const (
	Scheduled Trigger = "scheduled"
	Manual    Trigger = "manual"
)

// Result is one speed test. Its measurements are nil until the test completes.
type Result struct {
	model.Model

	ID        int64     `json:"id"`
	StartedAt time.Time `json:"started_at"`
	Status    Status    `json:"status"`
	Trigger   Trigger   `json:"trigger"`
	ServerID  *int64    `json:"server_id"`
	Error     *string   `json:"error"`

	DownloadBPS   *int64 `json:"download_bps"`
	UploadBPS     *int64 `json:"upload_bps"`
	DownloadBytes *int64 `json:"download_bytes"`
	UploadBytes   *int64 `json:"upload_bytes"`

	PingMS            *float64 `json:"ping_ms"`
	PingJitterMS      *float64 `json:"ping_jitter_ms"`
	DownloadLatencyMS *float64 `json:"download_latency_ms"`
	DownloadJitterMS  *float64 `json:"download_jitter_ms"`
	UploadLatencyMS   *float64 `json:"upload_latency_ms"`
	UploadJitterMS    *float64 `json:"upload_jitter_ms"`
	PacketLoss        *float64 `json:"packet_loss"` // percent; nil when the server does not report it

	Raw        *string `json:"-"` // original CLI output, which holds IP and MAC addresses
	ImportedID *int64  `json:"-"` // ID in the Speedtest Tracker database it came from

	Server *Server `json:"server" model:"belongs_to"`
}

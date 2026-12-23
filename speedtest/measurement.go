// Package speedtest measures the internet connection and decides when to do it.
package speedtest

import (
	"context"

	"app/models"
)

// Measurement is what a completed test found. Speeds are in bits per second.
type Measurement struct {
	Server            models.Server
	DownloadBPS       int64
	UploadBPS         int64
	DownloadBytes     int64
	UploadBytes       int64
	PingMS            float64
	PingJitterMS      float64
	DownloadLatencyMS float64
	DownloadJitterMS  float64
	UploadLatencyMS   float64
	UploadJitterMS    float64
	PacketLoss        *float64
	Raw               string
}

// Meter measures the connection against a server, or against one it chooses when serverID is nil.
// The message of its error is shown to users.
type Meter interface {
	Measure(ctx context.Context, serverID *int64) (Measurement, error)
}

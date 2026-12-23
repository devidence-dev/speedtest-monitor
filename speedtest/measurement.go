// Package speedtest measures the internet connection and decides when to do it.
package speedtest

import (
	"context"

	"app/models"
)

// Measurement is what a completed test found. Speeds are in bits per second.
// Latencies are nil when the CLI left them out or reported an impossible value.
type Measurement struct {
	Server            models.Server
	DownloadBPS       int64
	UploadBPS         int64
	DownloadBytes     int64
	UploadBytes       int64
	PingMS            *float64
	PingJitterMS      *float64
	DownloadLatencyMS *float64
	DownloadJitterMS  *float64
	UploadLatencyMS   *float64
	UploadJitterMS    *float64
	PacketLoss        *float64
	Raw               string
}

// ApplyTo marks result as completed and copies the measurement fields onto it.
func (m Measurement) ApplyTo(result *models.Result) {
	serverID := m.Server.ID
	result.Status = models.Completed
	result.ServerID = &serverID
	result.DownloadBPS = &m.DownloadBPS
	result.UploadBPS = &m.UploadBPS
	result.DownloadBytes = &m.DownloadBytes
	result.UploadBytes = &m.UploadBytes
	result.PingMS = m.PingMS
	result.PingJitterMS = m.PingJitterMS
	result.DownloadLatencyMS = m.DownloadLatencyMS
	result.DownloadJitterMS = m.DownloadJitterMS
	result.UploadLatencyMS = m.UploadLatencyMS
	result.UploadJitterMS = m.UploadJitterMS
	result.PacketLoss = m.PacketLoss
	result.Raw = &m.Raw
}

// Meter measures the connection against a server, or against one it chooses when serverID is nil.
// Its error should be a Failure, because users read the message.
type Meter interface {
	Measure(ctx context.Context, serverID *int64) (Measurement, error)
}

// Failure is why a test failed, as a sentence for users.
type Failure string

func (f Failure) Error() string { return string(f) }

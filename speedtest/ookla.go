package speedtest

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/process"

	"app/models"
)

const testTimeout = 2 * time.Minute

// Ookla measures with the official Ookla CLI.
type Ookla struct{}

func (Ookla) Measure(ctx context.Context, serverID *int64) (Measurement, error) {
	args := []string{"--accept-license", "--accept-gdpr", "--format=json"}
	if serverID != nil {
		args = append(args, "--server-id="+strconv.FormatInt(*serverID, 10))
	}

	// The CLI is third-party code, so it must not see APP_KEY or the OIDC secret...
	res, err := process.WithoutInheritingEnv().
		Env("PATH", os.Getenv("PATH")).
		Env("HOME", os.Getenv("HOME")).
		Timeout(testTimeout).
		Run(ctx, "speedtest", args...)

	var timeout *process.TimeoutError
	switch {
	case errors.As(err, &timeout):
		return Measurement{}, fmt.Errorf("The test took longer than %s.", testTimeout)
	case errors.Is(err, exec.ErrNotFound):
		return Measurement{}, errors.New("The Ookla CLI is not installed.")
	case ctx.Err() != nil:
		return Measurement{}, errors.New(interrupted)
	case err != nil:
		return Measurement{}, err
	case res.Failed():
		return Measurement{}, errors.New(errorMessage(res.Output + "\n" + res.ErrorOutput))
	}

	return parseResult(res.Output)
}

type transfer struct {
	Bandwidth int64 `json:"bandwidth"` // bytes per second
	Bytes     int64 `json:"bytes"`
	Latency   struct {
		IQM    float64 `json:"iqm"`
		Jitter float64 `json:"jitter"`
	} `json:"latency"`
}

func parseResult(output string) (Measurement, error) {
	var result struct {
		Type string `json:"type"`
		Ping struct {
			Latency float64 `json:"latency"`
			Jitter  float64 `json:"jitter"`
		} `json:"ping"`
		Download   transfer `json:"download"`
		Upload     transfer `json:"upload"`
		PacketLoss *float64 `json:"packetLoss"`
		Server     struct {
			ID       int64  `json:"id"`
			Name     string `json:"name"`
			Location string `json:"location"`
			Country  string `json:"country"`
			Host     string `json:"host"`
		} `json:"server"`
	}
	if err := json.Unmarshal([]byte(output), &result); err != nil {
		return Measurement{}, fmt.Errorf("The Ookla CLI returned invalid JSON: %w", err)
	}
	if result.Type != "result" {
		return Measurement{}, errors.New(errorMessage(output))
	}

	// The CLI sometimes reports negative values...
	return Measurement{
		Server: models.Server{
			ID:       result.Server.ID,
			Name:     result.Server.Name,
			Location: result.Server.Location,
			Country:  result.Server.Country,
			Host:     result.Server.Host,
		},
		DownloadBPS:       max(0, result.Download.Bandwidth) * 8,
		UploadBPS:         max(0, result.Upload.Bandwidth) * 8,
		DownloadBytes:     max(0, result.Download.Bytes),
		UploadBytes:       max(0, result.Upload.Bytes),
		PingMS:            max(0, result.Ping.Latency),
		PingJitterMS:      result.Ping.Jitter,
		DownloadLatencyMS: result.Download.Latency.IQM,
		DownloadJitterMS:  result.Download.Latency.Jitter,
		UploadLatencyMS:   result.Upload.Latency.IQM,
		UploadJitterMS:    result.Upload.Latency.Jitter,
		PacketLoss:        result.PacketLoss,
		Raw:               output,
	}, nil
}

var firstSentence = regexp.MustCompile(`^.*?\.(?:\s|$)`)

// errorMessage finds the reason in the CLI's output, which holds JSON log lines or, for some errors
// such as rate limits, plain text like "[2026-01-01 00:00:00.000] [error] Limit reached: ...".
func errorMessage(output string) string {
	var messages []string
	for line := range strings.Lines(output) {
		var entry struct {
			Message string `json:"message"`
		}
		if json.Unmarshal([]byte(line), &entry) == nil && entry.Message != "" && !slices.Contains(messages, entry.Message) {
			messages = append(messages, entry.Message)
		}
	}
	if len(messages) > 0 {
		return strings.Join(messages, " | ")
	}

	if _, text, found := strings.Cut(output, "[error]"); found {
		text = strings.Join(strings.Fields(text), " ")
		if sentence := firstSentence.FindString(text); sentence != "" {
			text = strings.TrimSpace(sentence)
		}
		if text != "" {
			return text
		}
	}

	return "The Ookla CLI failed without an error message."
}

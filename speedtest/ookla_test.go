package speedtest

import (
	_ "embed"
	"strings"
	"testing"
)

//go:embed testdata/result.json
var sampleResult string

func TestParseResultConvertsBandwidthToBits(t *testing.T) {
	m, err := ParseResult(sampleResult)
	if err != nil {
		t.Fatal(err)
	}

	if m.DownloadBPS != 179661006*8 || m.UploadBPS != 89465495*8 {
		t.Errorf("speeds = %d down, %d up", m.DownloadBPS, m.UploadBPS)
	}
	if *m.PingMS != 1.75 || *m.DownloadLatencyMS != 3.984 || *m.UploadJitterMS != 2.28 {
		t.Errorf("latencies = %+v", m)
	}
	if m.PacketLoss == nil || *m.PacketLoss != 0 {
		t.Errorf("packet loss = %v, want 0", m.PacketLoss)
	}
	if m.Server.ID != 1234 || m.Server.Name != "Example Net" || m.Server.Location != "Springfield" {
		t.Errorf("server = %+v", m.Server)
	}
	if m.Raw != sampleResult {
		t.Error("the original JSON was not kept")
	}
}

func TestParseResultKeepsMissingPacketLossUnknown(t *testing.T) {
	m, err := ParseResult(strings.Replace(sampleResult, `"packetLoss": 0,`, "", 1))
	if err != nil {
		t.Fatal(err)
	}
	if m.PacketLoss != nil {
		t.Errorf("packet loss = %v, want nil", *m.PacketLoss)
	}
}

func TestParseResultLeavesMissingAndImpossibleLatenciesUnknown(t *testing.T) {
	// The CLI produced both cases on a real line: no upload latency, and one of 57 days...
	output := strings.Replace(sampleResult, `"iqm": 3.984`, `"iqm": 4933393315.937`, 1)
	output = strings.Replace(output, `"iqm": 34.857,`, "", 1)
	m, err := ParseResult(output)
	if err != nil {
		t.Fatal(err)
	}
	if m.DownloadLatencyMS != nil || m.UploadLatencyMS != nil {
		t.Errorf("latencies = %v down, %v up, want both nil", m.DownloadLatencyMS, m.UploadLatencyMS)
	}
	if m.DownloadBPS != 179661006*8 || *m.DownloadJitterMS != 0.577 {
		t.Errorf("the other measurements were lost: %+v", m)
	}
}

func TestParseResultClampsNegativeValues(t *testing.T) {
	m, err := ParseResult(strings.Replace(sampleResult, `"bandwidth": 179661006`, `"bandwidth": -5`, 1))
	if err != nil {
		t.Fatal(err)
	}
	if m.DownloadBPS != 0 {
		t.Errorf("download = %d, want 0", m.DownloadBPS)
	}
}

func TestParseResultRejectsOtherOutput(t *testing.T) {
	for _, output := range []string{"", "not json", `{"type":"log","level":"error","message":"boom"}`} {
		if _, err := ParseResult(output); err == nil {
			t.Errorf("ParseResult(%q) returned no error", output)
		}
	}
}

func TestErrorMessage(t *testing.T) {
	cases := []struct{ name, output, want string }{
		{"JSON log lines", `{"type":"log","level":"error","message":"No servers defined"}` + "\n" + `{"type":"log","level":"error","message":"No servers defined"}`, "No servers defined"},
		{"several messages", `{"message":"First"}` + "\n" + `{"message":"Second"}`, "First | Second"},
		{"plain text", "[2026-11-02 02:24:05.521] [error] Limit reached: Too many\nrequests received. Try later.", "Limit reached: Too many requests received."},
		{"nothing useful", "segfault", "The Ookla CLI failed without an error message."},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := errorMessage(c.output); got != c.want {
				t.Errorf("got %q, want %q", got, c.want)
			}
		})
	}
}

package feature_test

import (
	"image/png"
	"strings"
	"testing"

	"app/tests"
)

func TestProductIconsBeforeSignIn(t *testing.T) {
	client := tests.New(t).WithoutRedirects()
	client.Get("/login").AssertOK().
		AssertSeeHTML(`rel="icon" href="/favicon.ico"`).
		AssertSeeHTML(`rel="icon" href="/favicon.svg"`).
		AssertSeeHTML(`rel="apple-touch-icon" href="/apple-touch-icon.png"`).
		AssertSeeHTML(`rel="manifest" href="/manifest.webmanifest"`)

	ico := client.Get("/favicon.ico").AssertOK()
	if !strings.HasPrefix(ico.Body, "\x00\x00\x01\x00\x03\x00") {
		t.Error("expected an ICO containing three sizes")
	}
	client.Get("/favicon.svg").AssertOK().AssertHeaderContains("Content-Type", "image/svg+xml")
	client.Get("/manifest.webmanifest").AssertOK().
		AssertJSONPath("name", "Speedtest Monitor").
		AssertJSONPath("start_url", "/").
		AssertJSONPath("display", "standalone").
		AssertJSONFragment(map[string]any{"src": "/icons/monitor-192.png", "sizes": "192x192"}).
		AssertJSONFragment(map[string]any{"src": "/icons/monitor-512.png", "sizes": "512x512"}).
		AssertJSONFragment(map[string]any{"src": "/icons/monitor-maskable-512.png", "sizes": "512x512", "purpose": "maskable"})

	for path, size := range map[string]int{
		"/apple-touch-icon.png":           180,
		"/icons/monitor-192.png":          192,
		"/icons/monitor-512.png":          512,
		"/icons/monitor-maskable-512.png": 512,
	} {
		response := client.Get(path).AssertOK()
		icon, err := png.DecodeConfig(strings.NewReader(response.Body))
		if err != nil || icon.Width != size || icon.Height != size {
			t.Errorf("%s: expected a %dx%d PNG, got %dx%d, error %v", path, size, size, icon.Width, icon.Height, err)
		}
	}
}

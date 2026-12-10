package main

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"tranduil/updater/update"
)

type world struct {
	cfg    Config
	hits   atomic.Int32
	now    time.Time
	staged []string
}

func newWorld(t *testing.T, installed, offered string) *world {
	t.Helper()
	pub, priv, _ := ed25519.GenerateKey(rand.Reader)
	w := &world{now: time.Date(2026, 12, 11, 12, 0, 0, 0, time.UTC)}
	installer := []byte("fake installer")
	var manifest, sig []byte
	srv := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		w.hits.Add(1)
		switch r.URL.Path {
		case "/stable.json":
			rw.Write(manifest)
		case "/stable.json.sig":
			rw.Write(sig)
		case "/i.exe":
			rw.Write(installer)
		}
	}))
	t.Cleanup(srv.Close)
	sum := sha256.Sum256(installer)
	manifest, _ = json.Marshal(update.Manifest{Version: offered, URL: srv.URL + "/i.exe",
		SHA256: hex.EncodeToString(sum[:]), Size: int64(len(installer))})
	sig = ed25519.Sign(priv, manifest)

	app := t.TempDir()
	os.MkdirAll(filepath.Join(app, installed), 0o755)
	w.cfg = Config{
		Feed:     srv.URL + "/",
		StateDir: t.TempDir(),
		AppDir:   app,
		PubKey:   pub,
		Now:      func() time.Time { return w.now },
		Verify:   func(string) error { return nil },
		Stage: func(_ context.Context, p string) error {
			w.staged = append(w.staged, p)
			return nil
		},
	}
	return w
}

func (w *world) log(t *testing.T) []string {
	t.Helper()
	b, _ := os.ReadFile(filepath.Join(w.cfg.StateDir, "update.log"))
	return strings.Split(strings.TrimRight(string(b), "\n"), "\n")
}

func TestStagesNewerVersion(t *testing.T) {
	w := newWorld(t, "158.0.8127.10701", "159.0.8154.5801")
	if err := Run(context.Background(), w.cfg); err != nil {
		t.Fatal(err)
	}
	if len(w.staged) != 1 {
		t.Fatalf("staged %v", w.staged)
	}
	if last := w.log(t); !strings.Contains(last[len(last)-1], "staged 159.0.8154.5801 over 158.0.8127.10701") {
		t.Fatalf("log: %v", last)
	}
}

func TestUpToDateStagesNothing(t *testing.T) {
	w := newWorld(t, "159.0.8154.5801", "159.0.8154.5801")
	Run(context.Background(), w.cfg)
	if len(w.staged) != 0 {
		t.Fatal("staged the same version")
	}
	if last := w.log(t); !strings.Contains(last[len(last)-1], "up to date") {
		t.Fatalf("log: %v", last)
	}
}

func TestSkipsWithin24h(t *testing.T) {
	w := newWorld(t, "158.0.8127.10701", "159.0.8154.5801")
	Run(context.Background(), w.cfg)
	before := w.hits.Load()
	w.now = w.now.Add(23 * time.Hour)
	Run(context.Background(), w.cfg)
	if w.hits.Load() != before {
		t.Fatal("made a request within 24 hours")
	}
}

func TestChecksAfter24h(t *testing.T) {
	w := newWorld(t, "159.0.8154.5801", "159.0.8154.5801")
	Run(context.Background(), w.cfg)
	before := w.hits.Load()
	w.now = w.now.Add(25 * time.Hour)
	Run(context.Background(), w.cfg)
	if w.hits.Load() == before {
		t.Fatal("no request after 24 hours")
	}
}

func TestLogCapped(t *testing.T) {
	w := newWorld(t, "159.0.8154.5801", "159.0.8154.5801")
	for i := 0; i < 250; i++ {
		w.now = w.now.Add(25 * time.Hour)
		Run(context.Background(), w.cfg)
	}
	if n := len(w.log(t)); n != 200 {
		t.Fatalf("log has %d lines, want 200", n)
	}
}

func TestInstalledIsHighestVersionDir(t *testing.T) {
	app := t.TempDir()
	for _, d := range []string{"158.0.8127.10701", "159.0.8154.5801", "Locales", "SetupMetrics"} {
		os.MkdirAll(filepath.Join(app, d), 0o755)
	}
	if v, err := installedVersion(app); err != nil || v != "159.0.8154.5801" {
		t.Fatalf("got %q, %v", v, err)
	}
}

func TestRefusesPlaceholderKey(t *testing.T) {
	for _, k := range [][]byte{[]byte("PLACEHOLDER"), make([]byte, 32), nil} {
		w := newWorld(t, "158.0.8127.10701", "159.0.8154.5801")
		w.cfg.PubKey = k
		if err := Run(context.Background(), w.cfg); err == nil {
			t.Fatalf("ran with key %q", k)
		}
		if w.hits.Load() != 0 {
			t.Fatal("contacted the feed without a real key")
		}
	}
}

func TestVerifyFailureStagesNothing(t *testing.T) {
	w := newWorld(t, "158.0.8127.10701", "159.0.8154.5801")
	w.cfg.Verify = func(string) error { return update.ErrSigner }
	if err := Run(context.Background(), w.cfg); err == nil {
		t.Fatal("no error for a bad code signature")
	}
	if len(w.staged) != 0 {
		t.Fatal("staged an installer that failed verification")
	}
}

// Review I7: starting the browser offline must not use up the day's check.
func TestOfflineDoesNotUseUpTheDay(t *testing.T) {
	w := newWorld(t, "158.0.8127.10701", "159.0.8154.5801")
	feed := w.cfg.Feed
	w.cfg.Feed = "http://127.0.0.1:1/" // nothing listens on port 1
	if err := Run(context.Background(), w.cfg); err == nil {
		t.Fatal("offline check reported success")
	}
	w.cfg.Feed = feed
	w.now = w.now.Add(4 * time.Hour) // the browser asks again 4 hours later
	if err := Run(context.Background(), w.cfg); err != nil {
		t.Fatal(err)
	}
	if len(w.staged) != 1 {
		t.Fatal("did not retry after the offline attempt")
	}
}

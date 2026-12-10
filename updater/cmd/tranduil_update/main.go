// tranduil_update checks Tom's feed once a day and stages a newer Tranduil for the next launch.
// The browser starts it ("--check") 60 seconds after launch; it shows no UI and never restarts
// anything. One line per run goes to update.log in the state folder.
package main

import (
	"bytes"
	"context"
	"crypto/ed25519"
	_ "embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"tranduil/updater/update"
)

// Set at link time by tbuild.py. Release builds: -X main.signerSubject=<Tom's certificate subject>.
// Test builds: -X main.thumbprints=<test cert> -X main.allowUntrusted=true.
var (
	defaultFeed    = ""
	signerSubject  = ""
	thumbprints    = ""
	allowUntrusted = "false"
)

//go:embed update_pub.key
var embeddedPubKey []byte

const (
	checkEvery = 24 * time.Hour
	logLines   = 200
)

type Config struct {
	Feed     string
	StateDir string
	AppDir   string
	PubKey   []byte
	Now      func() time.Time
	Verify   func(installer string) error
	Stage    func(ctx context.Context, installer string) error
}

type state struct {
	LastCheck time.Time `json:"last_check"`
}

func validKey(k []byte) bool {
	return len(k) == ed25519.PublicKeySize && !bytes.Equal(k, make([]byte, ed25519.PublicKeySize))
}

func installedVersion(app string) (string, error) {
	entries, err := os.ReadDir(app)
	if err != nil {
		return "", err
	}
	best := ""
	for _, e := range entries {
		if !e.IsDir() || strings.Count(e.Name(), ".") != 3 {
			continue
		}
		if best == "" {
			best = e.Name()
			continue
		}
		if newer, err := update.Newer(best, e.Name()); err == nil && newer {
			best = e.Name()
		}
	}
	if best == "" {
		return "", fmt.Errorf("no installed version in %s", app)
	}
	return best, nil
}

// Run does one check. It returns an error when the check failed; "skipped" and "up to date" are
// successes.
func Run(ctx context.Context, cfg Config) (err error) {
	if !validKey(cfg.PubKey) {
		return logLine(cfg, errors.New("no update key built in: refusing to check"))
	}
	statePath := filepath.Join(cfg.StateDir, "state.json")
	var st state
	if b, e := os.ReadFile(statePath); e == nil {
		json.Unmarshal(b, &st)
	}
	now := cfg.Now()
	if !st.LastCheck.IsZero() && now.Sub(st.LastCheck) < checkEvery && now.After(st.LastCheck) {
		return nil // quiet: no log line, no network
	}
	installed, err := installedVersion(cfg.AppDir)
	if err != nil {
		return logLine(cfg, err)
	}
	m, err := update.FetchManifest(ctx, cfg.Feed, cfg.PubKey)
	if err != nil {
		return logLine(cfg, err) // not recorded: the browser asks again in a few hours
	}
	// The feed answered with a signed manifest, so this counts as the day's check whatever follows.
	st.LastCheck = now
	if b, e := json.Marshal(st); e == nil {
		os.MkdirAll(cfg.StateDir, 0o755)
		os.WriteFile(statePath, b, 0o644)
	}
	newer, err := update.Newer(installed, m.Version)
	if err != nil {
		return logLine(cfg, err)
	}
	if !newer {
		return logLine(cfg, nil, "up to date (", installed, ")")
	}
	dir := filepath.Join(cfg.StateDir, "download")
	os.MkdirAll(dir, 0o755)
	path, err := update.Download(ctx, m, dir)
	if err != nil {
		return logLine(cfg, err)
	}
	defer os.Remove(path)
	if err := cfg.Verify(path); err != nil {
		return logLine(cfg, err)
	}
	if err := cfg.Stage(ctx, path); err != nil {
		return logLine(cfg, err)
	}
	return logLine(cfg, nil, "staged ", m.Version, " over ", installed)
}

// logLine appends one line to update.log (keeping the last 200) and returns err unchanged.
func logLine(cfg Config, err error, msg ...string) error {
	line := strings.Join(msg, "")
	if err != nil {
		line = "error: " + err.Error()
	}
	path := filepath.Join(cfg.StateDir, "update.log")
	var lines []string
	if b, e := os.ReadFile(path); e == nil && len(b) > 0 {
		lines = strings.Split(strings.TrimRight(string(b), "\n"), "\n")
	}
	lines = append(lines, cfg.Now().UTC().Format(time.RFC3339)+" "+line)
	if len(lines) > logLines {
		lines = lines[len(lines)-logLines:]
	}
	os.MkdirAll(cfg.StateDir, 0o755)
	os.WriteFile(path, []byte(strings.Join(lines, "\n")+"\n"), 0o644)
	return err
}

func main() {
	local := os.Getenv("LOCALAPPDATA")
	check := flag.Bool("check", false, "check the feed once (at most once a day)")
	feed := flag.String("feed", defaultFeed, "update feed URL")
	stateDir := flag.String("state", filepath.Join(local, "Tranduil", "Update"), "state folder")
	appDir := flag.String("app", filepath.Join(local, "Tranduil", "Application"), "install folder")
	flag.Parse()
	if !*check {
		flag.Usage()
		os.Exit(2)
	}
	var pins []string
	for _, t := range strings.Split(thumbprints, ",") {
		if t = strings.TrimSpace(t); t != "" {
			pins = append(pins, t)
		}
	}
	cfg := Config{
		Feed: *feed, StateDir: *stateDir, AppDir: *appDir, PubKey: embeddedPubKey, Now: time.Now,
		Verify: func(p string) error {
			return update.VerifyAuthenticode(p, update.Pin{Subject: signerSubject, Thumbprints: pins,
				AllowUntrustedRoot: allowUntrusted == "true"})
		},
		Stage: update.Stage,
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()
	if err := Run(ctx, cfg); err != nil {
		os.Exit(1)
	}
}

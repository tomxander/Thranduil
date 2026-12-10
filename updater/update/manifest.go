// Package update checks Tom's signed feed for a newer Tranduil and stages it.
package update

import (
	"context"
	"crypto/ed25519"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

var (
	ErrSignature = errors.New("update feed signature is missing or wrong")
	ErrHash      = errors.New("downloaded installer does not match the feed's hash")
	ErrSigner    = errors.New("installer is not signed by Tranduil's certificate")
)

// Manifest is stable.json. Its exact bytes are signed; stable.json.sig holds the raw signature.
type Manifest struct {
	Version string `json:"version"`
	URL     string `json:"url"`
	SHA256  string `json:"sha256"`
	Size    int64  `json:"size"`
}

const maxFeedBytes = 64 << 10

var (
	feedTimeout  = 30 * time.Second // whole request, for the small feed files
	downloadIdle = 60 * time.Second // a download fails only after this long with no bytes
)

func feedClient() *http.Client { return &http.Client{Timeout: feedTimeout} }

func get(ctx context.Context, url string, limit int64) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Tranduil-Update")
	resp, err := feedClient().Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s: HTTP %d", url, resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(body)) > limit {
		return nil, fmt.Errorf("%s is larger than %d bytes", url, limit)
	}
	return body, nil
}

// FetchManifest downloads stable.json and its signature from feed (a URL ending in "/") and
// parses the manifest only after the signature checks out.
func FetchManifest(ctx context.Context, feed string, pub ed25519.PublicKey) (Manifest, error) {
	if !strings.HasSuffix(feed, "/") {
		feed += "/"
	}
	body, err := get(ctx, feed+"stable.json", maxFeedBytes)
	if err != nil {
		return Manifest{}, err
	}
	sig, err := get(ctx, feed+"stable.json.sig", ed25519.SignatureSize)
	if err != nil {
		return Manifest{}, fmt.Errorf("%w: %v", ErrSignature, err)
	}
	if len(pub) != ed25519.PublicKeySize || !ed25519.Verify(pub, body, sig) {
		return Manifest{}, ErrSignature
	}
	var m Manifest
	if err := json.Unmarshal(body, &m); err != nil {
		return Manifest{}, fmt.Errorf("signed feed is not valid JSON: %w", err)
	}
	if _, err := parse(m.Version); err != nil {
		return Manifest{}, err
	}
	if m.Size <= 0 || len(m.SHA256) != 64 || !strings.HasPrefix(m.URL, "http") {
		return Manifest{}, fmt.Errorf("signed feed is incomplete: %+v", m)
	}
	return m, nil
}

package update

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// Download fetches the installer the manifest names into dir and returns its path. The file is
// kept only if its size and SHA-256 match the signed manifest; otherwise it is deleted.
func Download(ctx context.Context, m Manifest, dir string) (path string, err error) {
	// No overall deadline: an installer on a slow line can take many minutes. Only a stall ends
	// it: each read pushes the idle timer back, and the timer cancels the request when it fires.
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	idle := time.AfterFunc(downloadIdle, cancel)
	defer idle.Stop()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, m.URL, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", "Tranduil-Update")
	client := &http.Client{Transport: &http.Transport{
		Proxy:                 http.ProxyFromEnvironment,
		ResponseHeaderTimeout: feedTimeout,
	}}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("%s: HTTP %d", m.URL, resp.StatusCode)
	}

	dest := filepath.Join(dir, "Tranduil_"+m.Version+"_installer_x64.exe")
	f, err := os.Create(dest)
	if err != nil {
		return "", err
	}
	defer func() {
		f.Close()
		if err != nil {
			os.Remove(dest) // not path: the failing return has already set it to ""
		}
	}()
	h := sha256.New()
	body := idleReader{r: resp.Body, timer: idle}
	n, err := io.Copy(io.MultiWriter(f, h), io.LimitReader(body, m.Size+1))
	if err != nil {
		return "", err
	}
	if n != m.Size {
		return "", fmt.Errorf("%w: got %d bytes, feed says %d", ErrHash, n, m.Size)
	}
	if hex.EncodeToString(h.Sum(nil)) != strings.ToLower(m.SHA256) {
		return "", ErrHash
	}
	if err = f.Close(); err != nil {
		return "", err
	}
	return dest, nil
}

// Pin says which signer to accept.
//   - Releases set Subject: the signature must chain to a root Windows trusts and the signing
//     certificate's subject must equal Subject exactly. Azure Trusted Signing renews its certificate
//     about daily, so a thumbprint can't be pinned for releases; the subject is Tom's verified identity.
//   - Test builds set Thumbprints (and AllowUntrustedRoot): only the pinned test certificate, whose
//     root Windows doesn't trust.
type Pin struct {
	Thumbprints        []string
	Subject            string
	AllowUntrustedRoot bool
}

// VerifyAuthenticode checks the file's code signature against the pin.
func VerifyAuthenticode(path string, p Pin) error {
	ps := "$s = Get-AuthenticodeSignature -LiteralPath $env:TRANDUIL_SIGFILE; " +
		"@{status = [string]$s.Status; thumb = $s.SignerCertificate.Thumbprint; " +
		"subject = $s.SignerCertificate.Subject} | ConvertTo-Json -Compress"
	cmd := exec.Command("powershell", "-NoProfile", "-NonInteractive", "-Command", ps)
	cmd.Env = append(os.Environ(), "TRANDUIL_SIGFILE="+path)
	out, err := cmd.Output()
	if err != nil {
		return fmt.Errorf("%w: can't read signature: %v", ErrSigner, err)
	}
	var sig struct {
		Status  string `json:"status"`
		Thumb   string `json:"thumb"`
		Subject string `json:"subject"`
	}
	if err := json.Unmarshal(out, &sig); err != nil {
		return fmt.Errorf("%w: %v", ErrSigner, err)
	}

	if p.Subject != "" {
		if sig.Status == "Valid" && sig.Subject == p.Subject {
			return nil
		}
		return fmt.Errorf("%w (status %s, subject %q)", ErrSigner, sig.Status, sig.Subject)
	}

	pinned := false
	for _, t := range p.Thumbprints {
		if t != "" && strings.EqualFold(t, sig.Thumb) {
			pinned = true
		}
	}
	switch {
	case !pinned:
		return fmt.Errorf("%w (status %s, thumbprint %q)", ErrSigner, sig.Status, sig.Thumb)
	case sig.Status == "Valid":
		return nil
	case p.AllowUntrustedRoot && sig.Status == "UnknownError":
		return nil
	default:
		return fmt.Errorf("%w (status %s)", ErrSigner, sig.Status)
	}
}

// Stage runs the installer without launching the browser. If Tranduil is open, Chromium's
// installer leaves the new version beside the old one and swaps it in at the next launch.
func Stage(ctx context.Context, installer string) error {
	cmd := exec.CommandContext(ctx, installer, "--do-not-launch-chrome")
	if out, err := cmd.CombinedOutput(); err != nil {
		return fmt.Errorf("installer failed: %v: %s", err, strings.TrimSpace(string(out)))
	}
	return nil
}

// idleReader pushes the stall timer back on every read that returns data.
type idleReader struct {
	r     io.Reader
	timer *time.Timer
}

func (r idleReader) Read(p []byte) (int, error) {
	n, err := r.r.Read(p)
	if n > 0 {
		r.timer.Reset(downloadIdle)
	}
	return n, err
}

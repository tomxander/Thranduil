package update

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

type feed struct {
	pub       ed25519.PublicKey
	priv      ed25519.PrivateKey
	manifest  []byte
	sig       []byte
	installer []byte
	srv       *httptest.Server
	noSig     bool
	truncate  bool
}

func newFeed(t *testing.T, version string) *feed {
	t.Helper()
	pub, priv, _ := ed25519.GenerateKey(rand.Reader)
	f := &feed{pub: pub, priv: priv, installer: []byte(strings.Repeat("installer bytes ", 4096))}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/stable.json":
			w.Write(f.manifest)
		case "/stable.json.sig":
			if f.noSig {
				http.NotFound(w, r)
				return
			}
			w.Write(f.sig)
		case "/installer.exe":
			if f.truncate {
				hj := w.(http.Hijacker)
				w.Header().Set("Content-Length", "999999")
				w.WriteHeader(200)
				w.Write(f.installer[:100])
				w.(http.Flusher).Flush()
				conn, _, _ := hj.Hijack()
				conn.Close()
				return
			}
			w.Write(f.installer)
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(f.srv.Close)
	sum := sha256.Sum256(f.installer)
	f.setManifest(Manifest{Version: version, URL: f.srv.URL + "/installer.exe",
		SHA256: hex.EncodeToString(sum[:]), Size: int64(len(f.installer))})
	return f
}

func (f *feed) setManifest(m Manifest) {
	f.manifest, _ = json.Marshal(m)
	f.sig = ed25519.Sign(f.priv, f.manifest)
}

func ctx(t *testing.T) context.Context {
	c, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	t.Cleanup(cancel)
	return c
}

func TestAcceptsValidFeed(t *testing.T) {
	f := newFeed(t, "159.0.8154.5801")
	m, err := FetchManifest(ctx(t), f.srv.URL+"/", f.pub)
	if err != nil || m.Version != "159.0.8154.5801" {
		t.Fatalf("got %+v, %v", m, err)
	}
}

func TestRejectsBadSignature(t *testing.T) {
	f := newFeed(t, "159.0.8154.5801")
	f.manifest = append([]byte{}, f.manifest...)
	f.manifest[5] ^= 1
	if _, err := FetchManifest(ctx(t), f.srv.URL+"/", f.pub); !errors.Is(err, ErrSignature) {
		t.Fatalf("want ErrSignature, got %v", err)
	}
}

func TestRejectsMissingSig(t *testing.T) {
	f := newFeed(t, "159.0.8154.5801")
	f.noSig = true
	if _, err := FetchManifest(ctx(t), f.srv.URL+"/", f.pub); !errors.Is(err, ErrSignature) {
		t.Fatalf("want ErrSignature, got %v", err)
	}
}

func TestRejectsOtherKey(t *testing.T) {
	f := newFeed(t, "159.0.8154.5801")
	other, _, _ := ed25519.GenerateKey(rand.Reader)
	if _, err := FetchManifest(ctx(t), f.srv.URL+"/", other); !errors.Is(err, ErrSignature) {
		t.Fatalf("want ErrSignature, got %v", err)
	}
}

func TestRejectsOlderOrSame(t *testing.T) {
	for _, c := range [][2]string{
		{"159.0.8154.5801", "159.0.8154.5801"},
		{"159.0.8154.5801", "158.0.8127.10701"},
		{"159.0.8154.5802", "159.0.8154.5801"},
	} {
		if newer, err := Newer(c[0], c[1]); err != nil || newer {
			t.Errorf("Newer(%s, %s) = %v, %v; want false", c[0], c[1], newer, err)
		}
	}
	if newer, err := Newer("158.0.8127.10701", "159.0.8154.5801"); err != nil || !newer {
		t.Errorf("upgrade not seen as newer: %v %v", newer, err)
	}
	if _, err := Newer("158.0.8127", "159.0.8154.5801"); err == nil {
		t.Error("3-part version accepted")
	}
}

func TestDownloadsMatchingFile(t *testing.T) {
	f := newFeed(t, "159.0.8154.5801")
	m, _ := FetchManifest(ctx(t), f.srv.URL+"/", f.pub)
	p, err := Download(ctx(t), m, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	got, _ := os.ReadFile(p)
	if string(got) != string(f.installer) {
		t.Fatal("downloaded bytes differ")
	}
}

func TestRejectsHashMismatch(t *testing.T) {
	f := newFeed(t, "159.0.8154.5801")
	m, _ := FetchManifest(ctx(t), f.srv.URL+"/", f.pub)
	m.SHA256 = strings.Repeat("0", 64)
	dir := t.TempDir()
	if _, err := Download(ctx(t), m, dir); !errors.Is(err, ErrHash) {
		t.Fatalf("want ErrHash, got %v", err)
	}
	assertEmpty(t, dir)
}

func TestRejectsTruncated(t *testing.T) {
	f := newFeed(t, "159.0.8154.5801")
	f.truncate = true
	m, _ := FetchManifest(ctx(t), f.srv.URL+"/", f.pub)
	dir := t.TempDir()
	if _, err := Download(ctx(t), m, dir); err == nil {
		t.Fatal("truncated download accepted")
	}
	assertEmpty(t, dir)
}

func TestRejectsOversized(t *testing.T) {
	f := newFeed(t, "159.0.8154.5801")
	m, _ := FetchManifest(ctx(t), f.srv.URL+"/", f.pub)
	m.Size = 10 // the server sends more than the manifest promised
	dir := t.TempDir()
	if _, err := Download(ctx(t), m, dir); err == nil {
		t.Fatal("oversized download accepted")
	}
	assertEmpty(t, dir)
}

func TestFeedOffline(t *testing.T) {
	l, _ := net.Listen("tcp", "127.0.0.1:0")
	addr := l.Addr().String()
	l.Close()
	pub, _, _ := ed25519.GenerateKey(rand.Reader)
	if _, err := FetchManifest(ctx(t), "http://"+addr+"/", pub); err == nil {
		t.Fatal("offline feed gave no error")
	}
}

func assertEmpty(t *testing.T, dir string) {
	t.Helper()
	entries, _ := os.ReadDir(dir)
	if len(entries) != 0 {
		t.Fatalf("left files behind: %v", entries)
	}
}

// --- Authenticode ---------------------------------------------------------------

func msSigned(t *testing.T) (path, thumb, subject string) {
	t.Helper()
	path = filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
	out, err := exec.Command("powershell", "-NoProfile", "-Command",
		"$c = (Get-AuthenticodeSignature -LiteralPath '"+path+"').SignerCertificate; $c.Thumbprint; $c.Subject").Output()
	lines := strings.Split(strings.TrimSpace(string(out)), "\n")
	if err != nil || len(lines) != 2 {
		t.Skip("no Microsoft-signed exe with an embedded signature to test against")
	}
	return path, strings.TrimSpace(lines[0]), strings.TrimSpace(lines[1])
}

// Test builds: the pinned test certificate, whose root Windows doesn't trust.
func TestAcceptsPinnedThumbprint(t *testing.T) {
	p, thumb, _ := msSigned(t)
	if err := VerifyAuthenticode(p, Pin{Thumbprints: []string{thumb}}); err != nil {
		t.Fatal(err)
	}
}

func TestRejectsWrongThumbprint(t *testing.T) {
	p, _, _ := msSigned(t)
	if err := VerifyAuthenticode(p, Pin{Thumbprints: []string{strings.Repeat("00", 20)}}); !errors.Is(err, ErrSigner) {
		t.Fatalf("want ErrSigner, got %v", err)
	}
}

// Releases (review C3): Azure Trusted Signing renews its certificate about daily, so a release is
// accepted on a fully trusted chain plus the exact subject of Tom's verified identity.
func TestAcceptsTrustedSubject(t *testing.T) {
	p, _, subject := msSigned(t)
	if err := VerifyAuthenticode(p, Pin{Subject: subject}); err != nil {
		t.Fatal(err)
	}
}

func TestRejectsOtherSubject(t *testing.T) {
	p, _, _ := msSigned(t)
	if err := VerifyAuthenticode(p, Pin{Subject: "CN=Someone Else, O=Someone Else, C=US"}); !errors.Is(err, ErrSigner) {
		t.Fatalf("want ErrSigner, got %v", err)
	}
}

func TestSubjectModeNeverAllowsUntrustedRoot(t *testing.T) {
	self, _ := os.Executable() // unsigned
	if err := VerifyAuthenticode(self, Pin{Subject: "", AllowUntrustedRoot: true}); !errors.Is(err, ErrSigner) {
		t.Fatalf("an empty pin accepted a file: %v", err)
	}
}

func TestRejectsUnsignedExe(t *testing.T) {
	self, _ := os.Executable() // the go test binary: never signed
	if err := VerifyAuthenticode(self, Pin{Thumbprints: []string{strings.Repeat("00", 20)}, AllowUntrustedRoot: true}); !errors.Is(err, ErrSigner) {
		t.Fatalf("want ErrSigner, got %v", err)
	}
}

func TestStagePassesDoNotLaunch(t *testing.T) {
	dir := t.TempDir()
	out := filepath.Join(dir, "args.txt")
	bat := filepath.Join(dir, "fake_installer.bat")
	os.WriteFile(bat, []byte("@echo %*> \""+out+"\"\r\n"), 0o644)
	if err := Stage(ctx(t), bat); err != nil {
		t.Fatal(err)
	}
	got, _ := os.ReadFile(out)
	if !strings.Contains(string(got), "--do-not-launch-chrome") {
		t.Fatalf("installer args: %q", got)
	}
}

// Review C2: a big installer on a slow line takes minutes. Only a stalled download may fail.
func slowServer(t *testing.T, chunks int, gap time.Duration, stallAfter int) (*httptest.Server, []byte) {
	t.Helper()
	body := []byte(strings.Repeat("x", chunks*1024))
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Length", strconv.Itoa(len(body)))
		for i := 0; i < chunks; i++ {
			if i == stallAfter {
				select {
				case <-r.Context().Done():
				case <-time.After(5 * time.Second):
				}
				return
			}
			w.Write(body[i*1024 : (i+1)*1024])
			w.(http.Flusher).Flush()
			time.Sleep(gap)
		}
	}))
	t.Cleanup(srv.Close)
	return srv, body
}

func withTimeouts(t *testing.T, feed, idle time.Duration) {
	t.Helper()
	oldFeed, oldIdle := feedTimeout, downloadIdle
	feedTimeout, downloadIdle = feed, idle
	t.Cleanup(func() { feedTimeout, downloadIdle = oldFeed, oldIdle })
}

func TestSlowDownloadLongerThanFeedTimeoutSucceeds(t *testing.T) {
	withTimeouts(t, 300*time.Millisecond, 500*time.Millisecond)
	srv, body := slowServer(t, 12, 100*time.Millisecond, -1) // about 1.2 s in total, never idle long
	sum := sha256.Sum256(body)
	m := Manifest{Version: "159.0.8154.5801", URL: srv.URL + "/i.exe", SHA256: hex.EncodeToString(sum[:]), Size: int64(len(body))}
	if _, err := Download(ctx(t), m, t.TempDir()); err != nil {
		t.Fatalf("slow but steady download failed: %v", err)
	}
}

func TestStalledDownloadFails(t *testing.T) {
	withTimeouts(t, 300*time.Millisecond, 400*time.Millisecond)
	srv, body := slowServer(t, 12, 10*time.Millisecond, 3)
	sum := sha256.Sum256(body)
	m := Manifest{Version: "159.0.8154.5801", URL: srv.URL + "/i.exe", SHA256: hex.EncodeToString(sum[:]), Size: int64(len(body))}
	dir := t.TempDir()
	start := time.Now()
	if _, err := Download(ctx(t), m, dir); err == nil {
		t.Fatal("stalled download succeeded")
	}
	if time.Since(start) > 3*time.Second {
		t.Fatal("stall not detected promptly")
	}
	assertEmpty(t, dir)
}

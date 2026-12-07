//go:build windows

package main

import (
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"

	"github.com/jchv/go-webview2"
)

func main() {
	runtime.LockOSThread()

	// Enable crisp Per-Monitor V2 HiDPI scaling before creating any window
	enableDPIAwareness()

	// Start embedded local HTTP server on an ephemeral loopback port
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		showErrorBox("Bingo-Karten-Generator", fmt.Sprintf("Lokaler Server konnte nicht gestartet werden:\n%v", err))
		os.Exit(1)
	}
	defer listener.Close()

	srv := &http.Server{Handler: newAppHandler()}
	go func() {
		_ = srv.Serve(listener)
	}()

	url := fmt.Sprintf("http://%s/", listener.Addr().String())

	// Store WebView2 cache inside %LOCALAPPDATA% so the user's Desktop / USB folder stays 100% clean
	dataPath := filepath.Join(os.Getenv("LOCALAPPDATA"), "BingoGenerator", "WebView2")
	_ = os.MkdirAll(dataPath, 0o755)

	w := webview2.NewWithOptions(webview2.WebViewOptions{
		Debug:     false,
		AutoFocus: true,
		DataPath:  dataPath,
		WindowOptions: webview2.WindowOptions{
			Title:  "Bingo-Karten-Generator",
			Width:  1380,
			Height: 900,
			Center: true,
			IconId: 1,
		},
	})
	if w == nil {
		// Fallback: open in default browser if WebView2 runtime is missing on an older PC
		openPathWithShell(url)
		showErrorBox(
			"Bingo-Karten-Generator",
			"Microsoft Edge WebView2 Runtime wurde nicht gefunden.\nDie Anwendung wurde stattdessen in deinem Standard-Browser geöffnet.\n\nLasse dieses Fenster geöffnet, solange du arbeitest.",
		)
		return
	}
	defer w.Destroy()

	// Explicitly apply our embedded PE icon (resource ID 1) to titlebar & taskbar + set min size
	applyWindowIcon(w.Window(), 1)

	w.SetSize(1380, 900, webview2.HintNone)
	w.SetSize(1020, 680, webview2.HintMin)
	w.Navigate(url)
	w.Run()
}

package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"time"

	"github.com/jchv/go-webview2"
	"github.com/javadroid/sqlcompass/internal/server"
)

//go:embed all:out/renderer
var embeddedAssets embed.FS

func main() {
	// Sub-filesystem for the compiled renderer
	rendererFS, err := fs.Sub(embeddedAssets, "out/renderer")
	if err != nil {
		fmt.Printf("Error accessing embedded assets: %v\n", err)
		os.Exit(1)
	}

	apiHandler := server.NewApiHandler()
	fileServer := http.FileServer(http.FS(rendererFS))

	mux := http.NewServeMux()

	// API Endpoints
	mux.Handle("/api/db/", apiHandler)

	// Static Assets with SPA Fallback
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/")
		if path == "" || path == "index.html" {
			serveFile(w, r, rendererFS, "index.html", "text/html")
			return
		}

		// Try opening the requested file
		f, err := rendererFS.Open(path)
		if err == nil {
			_ = f.Close()
			fileServer.ServeHTTP(w, r)
			return
		}

		// SPA Fallback: serve index.html for unknown routes
		serveFile(w, r, rendererFS, "index.html", "text/html")
	})

	// Find an available port on localhost
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		// Fallback to default port
		listener, err = net.Listen("tcp", "127.0.0.1:54321")
		if err != nil {
			fmt.Printf("Failed to bind port: %v\n", err)
			os.Exit(1)
		}
	}

	port := listener.Addr().(*net.TCPAddr).Port
	appURL := fmt.Sprintf("http://127.0.0.1:%d", port)

	// Start local HTTP server in background
	httpServer := &http.Server{
		Handler:      mux,
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 60 * time.Second,
	}

	go func() {
		if err := httpServer.Serve(listener); err != nil && err != http.ErrServerClosed {
			fmt.Printf("HTTP server error: %v\n", err)
		}
	}()

	// Try launching native Windows WebView2 window
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		Debug:  false,
		Window: nil,
	})

	if w != nil {
		defer w.Destroy()
		w.SetTitle("SQLCompass")
		w.SetSize(1280, 820, webview2.HintNone)
		w.Navigate(appURL)
		w.Run()
		return
	}

	// Graceful fallback: Open in default browser if WebView2 is unavailable
	fmt.Printf("WebView2 not available, launching in default browser: %s\n", appURL)
	openBrowser(appURL)

	// Keep alive
	select {}
}

func serveFile(w http.ResponseWriter, r *http.Request, fsys fs.FS, filename, contentType string) {
	data, err := fs.ReadFile(fsys, filename)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	if contentType != "" {
		w.Header().Set("Content-Type", contentType)
	}
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}

func openBrowser(url string) {
	var cmd string
	var args []string

	switch runtime.GOOS {
	case "windows":
		cmd = "rundll32"
		args = []string{"url.dll,FileProtocolHandler", url}
	case "darwin":
		cmd = "open"
		args = []string{url}
	default:
		cmd = "xdg-open"
		args = []string{url}
	}
	_ = exec.Command(cmd, args...).Start()
}

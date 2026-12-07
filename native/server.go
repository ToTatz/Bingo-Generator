//go:build windows

package main

import (
	"embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
)

//go:embed all:embedded
var embeddedAssets embed.FS

var (
	fontsCssOnce   sync.Once
	cachedFontsCss string
)

var mimeByExt = map[string]string{
	".png":   "image/png",
	".jpg":   "image/jpeg",
	".jpeg":  "image/jpeg",
	".webp":  "image/webp",
	".svg":   "image/svg+xml",
	".gif":   "image/gif",
	".ttf":   "font/ttf",
	".otf":   "font/otf",
	".woff":  "font/woff",
	".woff2": "font/woff2",
}

type fontSpec struct {
	Family string
	Weight string
	File   string
	Format string
}

var bundledFontSpecs = []fontSpec{
	{"Mountains of Christmas", "400", "mountains-of-christmas-latin-400-normal.woff2", "woff2"},
	{"Mountains of Christmas", "700", "mountains-of-christmas-latin-700-normal.woff2", "woff2"},
	{"Bree Serif", "400", "bree-serif-latin-400-normal.woff2", "woff2"},
	{"Bree Serif", "700", "bree-serif-latin-400-normal.woff2", "woff2"},
	{"Lobster Two", "400", "LobsterTwo-Regular.otf", "opentype"},
	{"Lobster Two", "700", "LobsterTwo-Bold.otf", "opentype"},
	{"Fredoka", "400", "fredoka-latin-400-normal.woff2", "woff2"},
	{"Fredoka", "700", "fredoka-latin-700-normal.woff2", "woff2"},
	{"Amatic SC", "400", "amatic-sc-latin-400-normal.woff2", "woff2"},
	{"Amatic SC", "700", "amatic-sc-latin-700-normal.woff2", "woff2"},
	{"Pacifico", "400", "pacifico-latin-400-normal.woff2", "woff2"},
	{"Pacifico", "700", "pacifico-latin-400-normal.woff2", "woff2"},
	{"Oswald", "400", "oswald-latin-400-normal.woff2", "woff2"},
	{"Oswald", "700", "oswald-latin-700-normal.woff2", "woff2"},
	{"Open Sans Condensed", "400", "OpenSans-CondBold.ttf", "truetype"},
	{"Open Sans Condensed", "700", "OpenSans-CondBold.ttf", "truetype"},
	{"Playfair Display", "400", "playfair-display-latin-400-normal.woff2", "woff2"},
	{"Playfair Display", "700", "playfair-display-latin-700-normal.woff2", "woff2"},
	{"Lora", "400", "lora-latin-400-normal.woff2", "woff2"},
	{"Lora", "700", "lora-latin-700-normal.woff2", "woff2"},
	{"Merriweather", "400", "merriweather-latin-400-normal.woff2", "woff2"},
	{"Merriweather", "700", "merriweather-latin-700-normal.woff2", "woff2"},
	{"EB Garamond", "400", "eb-garamond-latin-400-normal.woff2", "woff2"},
	{"EB Garamond", "700", "eb-garamond-latin-700-normal.woff2", "woff2"},
	{"Comfortaa", "400", "Comfortaa-Regular.ttf", "truetype"},
	{"Comfortaa", "700", "Comfortaa-Bold.ttf", "truetype"},
	{"Poppins", "400", "poppins-latin-400-normal.woff2", "woff2"},
	{"Poppins", "700", "poppins-latin-700-normal.woff2", "woff2"},
	{"Quicksand", "400", "quicksand-latin-400-normal.woff2", "woff2"},
	{"Quicksand", "700", "quicksand-latin-700-normal.woff2", "woff2"},
	{"Lato", "400", "Lato-Regular.ttf", "truetype"},
	{"Lato", "700", "Lato-Bold.ttf", "truetype"},
	{"Lato", "900", "Lato-Black.ttf", "truetype"},
	{"Cabin", "400", "Cabin-Regular.otf", "opentype"},
	{"Cabin", "700", "Cabin-Bold.otf", "opentype"},
	{"Roboto Condensed", "400", "RobotoCondensed-Regular.ttf", "truetype"},
	{"Roboto Condensed", "700", "RobotoCondensed-Bold.ttf", "truetype"},
	{"Patrick Hand", "400", "patrick-hand-latin-400-normal.woff2", "woff2"},
	{"Patrick Hand", "700", "patrick-hand-latin-400-normal.woff2", "woff2"},
	{"Caveat", "400", "caveat-latin-400-normal.woff2", "woff2"},
	{"Caveat", "700", "caveat-latin-700-normal.woff2", "woff2"},
	{"Special Elite", "400", "special-elite-latin-400-normal.woff2", "woff2"},
	{"Special Elite", "700", "special-elite-latin-400-normal.woff2", "woff2"},
}

func getExeDir() string {
	exe, err := os.Executable()
	if err != nil {
		return "."
	}
	return filepath.Dir(exe)
}

func getPrimaryDesignsDir() string {
	return filepath.Join(getExeDir(), "designs")
}

func getAppDataDesignsDir() string {
	base := os.Getenv("APPDATA")
	if base == "" {
		base, _ = os.UserConfigDir()
	}
	return filepath.Join(base, "BingoGenerator", "designs")
}

func canWriteDir(dir string) bool {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return false
	}
	probe := filepath.Join(dir, ".write-probe")
	if err := os.WriteFile(probe, []byte("ok"), 0o644); err != nil {
		return false
	}
	_ = os.Remove(probe)
	return true
}

// resolveActiveDesignsDir reports where custom designs will be stored without cluttering
// the exe directory prematurely until the user actually saves a design or opens the folder.
func resolveDisplayDesignsDir() string {
	primary := getPrimaryDesignsDir()
	if info, err := os.Stat(primary); err == nil && info.IsDir() {
		return primary
	}
	// Check if exe directory itself is writable without creating designs/ yet
	probe := filepath.Join(getExeDir(), ".bingo-write-check")
	if err := os.WriteFile(probe, []byte("ok"), 0o644); err == nil {
		_ = os.Remove(probe)
		return primary
	}
	return getAppDataDesignsDir()
}

func ensureWritableDesignsDir() string {
	primary := getPrimaryDesignsDir()
	if canWriteDir(primary) {
		return primary
	}
	fallback := getAppDataDesignsDir()
	_ = os.MkdirAll(fallback, 0o755)
	return fallback
}

func bytesToDataURL(ext string, data []byte) string {
	mime := mimeByExt[strings.ToLower(ext)]
	if mime == "" {
		mime = "application/octet-stream"
	}
	return "data:" + mime + ";base64," + base64.StdEncoding.EncodeToString(data)
}

func fileToDataURL(path string) (string, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	return bytesToDataURL(filepath.Ext(path), data), nil
}

func getEmbeddedFontsCSS() string {
	fontsCssOnce.Do(func() {
		var sb strings.Builder
		for _, f := range bundledFontSpecs {
			data, err := embeddedAssets.ReadFile("embedded/assets/fonts/" + f.File)
			if err != nil {
				continue
			}
			dataURL := bytesToDataURL(filepath.Ext(f.File), data)
			fmt.Fprintf(
				&sb,
				"@font-face { font-family: '%s'; font-weight: %s; font-style: normal; src: url('%s') format('%s'); }\n",
				f.Family, f.Weight, dataURL, f.Format,
			)
		}
		cachedFontsCss = sb.String()
	})
	return cachedFontsCss
}

var slugRe = regexp.MustCompile(`[^a-z0-9]+`)

func sanitizeSlug(str string) string {
	s := strings.ToLower(strings.TrimSpace(str))
	replacer := strings.NewReplacer("ä", "ae", "ö", "oe", "ü", "ue", "ß", "ss")
	s = replacer.Replace(s)
	s = slugRe.ReplaceAllString(s, "-")
	s = strings.Trim(s, "-")
	if len(s) > 48 {
		s = s[:48]
	}
	if s == "" {
		return "custom-design"
	}
	return s
}

func loadDesignMapFromEmbed(target map[string]map[string]any) {
	entries, err := embeddedAssets.ReadDir("embedded/designs")
	if err != nil {
		return
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		raw, err := embeddedAssets.ReadFile("embedded/designs/" + entry.Name() + "/design.json")
		if err != nil {
			continue
		}
		var d map[string]any
		if err := json.Unmarshal(raw, &d); err != nil {
			continue
		}
		id, _ := d["id"].(string)
		if id == "" {
			id = entry.Name()
			d["id"] = id
		}
		if _, ok := d["name"]; !ok {
			d["name"] = id
		}
		d["builtin"] = true
		target[id] = d
	}
}

func loadDesignFile(jsonPath string, target map[string]map[string]any) {
	raw, err := os.ReadFile(jsonPath)
	if err != nil {
		return
	}
	var d map[string]any
	if err := json.Unmarshal(raw, &d); err != nil {
		return
	}
	dirName := filepath.Base(filepath.Dir(jsonPath))
	stem := strings.TrimSuffix(filepath.Base(jsonPath), filepath.Ext(jsonPath))
	id, _ := d["id"].(string)
	if id == "" {
		if stem == "design" {
			id = dirName
		} else {
			id = stem
		}
		d["id"] = id
	}
	if _, ok := d["name"]; !ok {
		d["name"] = id
	}
	if bg, ok := d["background"].(map[string]any); ok {
		if imgName, ok := bg["image"].(string); ok && imgName != "" && !strings.HasPrefix(imgName, "data:") {
			imgPath := filepath.Join(filepath.Dir(jsonPath), imgName)
			if du, err := fileToDataURL(imgPath); err == nil {
				bg["imageDataUrl"] = du
			}
		}
	}
	d["_sourcePath"] = jsonPath
	target[id] = d
}

func scanDesignsDir(dir string, target map[string]map[string]any) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, entry := range entries {
		if strings.HasPrefix(entry.Name(), ".") {
			continue
		}
		full := filepath.Join(dir, entry.Name())
		if entry.IsDir() {
			jp := filepath.Join(full, "design.json")
			if _, err := os.Stat(jp); err == nil {
				loadDesignFile(jp, target)
			}
		} else if strings.HasSuffix(strings.ToLower(entry.Name()), ".json") {
			loadDesignFile(full, target)
		}
	}
}

func listAllDesigns() ([]map[string]any, string) {
	byID := make(map[string]map[string]any)
	// 1. Always start with the 7 embedded built-in designs (so single-file exe works anywhere)
	loadDesignMapFromEmbed(byID)
	// 2. Merge %APPDATA%\BingoGenerator\designs
	appDataDir := getAppDataDesignsDir()
	scanDesignsDir(appDataDir, byID)
	// 3. Merge <exeDir>\designs (highest priority)
	primaryDir := getPrimaryDesignsDir()
	if primaryDir != appDataDir {
		scanDesignsDir(primaryDir, byID)
	}

	list := make([]map[string]any, 0, len(byID))
	for _, d := range byID {
		list = append(list, d)
	}
	sort.Slice(list, func(i, j int) bool {
		oi := 100.0
		if v, ok := list[i]["order"].(float64); ok {
			oi = v
		}
		oj := 100.0
		if v, ok := list[j]["order"].(float64); ok {
			oj = v
		}
		if oi != oj {
			return oi < oj
		}
		ni, _ := list[i]["name"].(string)
		nj, _ := list[j]["name"].(string)
		return strings.ToLower(ni) < strings.ToLower(nj)
	})

	return list, resolveDisplayDesignsDir()
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_ = json.NewEncoder(w).Encode(v)
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer out.Close()
	_, err = io.Copy(out, in)
	return err
}

func newAppHandler() http.Handler {
	mux := http.NewServeMux()

	// Serve embedded renderer + assets
	// index.html references ../assets/... so mount renderer at /renderer/ and assets at /assets/,
	// and redirect / -> /renderer/index.html so all relative paths match Electron 1-to-1!
	embeddedSub, _ := fs.Sub(embeddedAssets, "embedded")
	fileServer := http.FileServer(http.FS(embeddedSub))

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" {
			http.Redirect(w, r, "/renderer/index.html", http.StatusFound)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		fileServer.ServeHTTP(w, r)
	})

	// --- API Routes ---

	mux.HandleFunc("/api/designs", func(w http.ResponseWriter, r *http.Request) {
		designs, dir := listAllDesigns()
		writeJSON(w, map[string]any{"designs": designs, "designsDir": dir})
	})

	mux.HandleFunc("/api/designs/open-folder", func(w http.ResponseWriter, r *http.Request) {
		dir := ensureWritableDesignsDir()
		// Write designs/README.md if not present yet so the user immediately sees the guide!
		readmeDst := filepath.Join(dir, "README.md")
		if _, err := os.Stat(readmeDst); os.IsNotExist(err) {
			if raw, err := embeddedAssets.ReadFile("embedded/designs/README.md"); err == nil {
				_ = os.WriteFile(readmeDst, raw, 0o644)
			}
		}
		openPathWithShell(dir)
		writeJSON(w, map[string]any{"ok": true, "dir": dir})
	})

	mux.HandleFunc("/api/designs/pick-image", func(w http.ResponseWriter, r *http.Request) {
		path, canceled, err := pickImageDialog()
		if err != nil {
			writeJSON(w, map[string]any{"canceled": true, "error": err.Error()})
			return
		}
		if canceled || path == "" {
			writeJSON(w, map[string]any{"canceled": true})
			return
		}
		du, err := fileToDataURL(path)
		if err != nil {
			writeJSON(w, map[string]any{"canceled": true, "error": err.Error()})
			return
		}
		writeJSON(w, map[string]any{
			"canceled":   false,
			"sourcePath": path,
			"fileName":   filepath.Base(path),
			"dataUrl":    du,
		})
	})

	mux.HandleFunc("/api/designs/save", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Design          map[string]any `json:"design"`
			SourceImagePath string         `json:"sourceImagePath"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		baseDir := ensureWritableDesignsDir()
		rawID, _ := req.Design["id"].(string)
		if rawID == "" {
			rawID, _ = req.Design["name"].(string)
		}
		id := sanitizeSlug(rawID)
		designDir := filepath.Join(baseDir, id)
		if err := os.MkdirAll(designDir, 0o755); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}

		req.Design["id"] = id
		req.Design["builtin"] = false
		delete(req.Design, "_sourcePath")
		delete(req.Design, "_sourceDir")

		if bg, ok := req.Design["background"].(map[string]any); ok {
			delete(bg, "imageDataUrl")
			if req.SourceImagePath != "" {
				if _, err := os.Stat(req.SourceImagePath); err == nil {
					ext := strings.ToLower(filepath.Ext(req.SourceImagePath))
					if ext == "" {
						ext = ".png"
					}
					imgName := "background" + ext
					if err := copyFile(req.SourceImagePath, filepath.Join(designDir, imgName)); err == nil {
						bg["image"] = imgName
					}
				}
			}
		}

		pretty, err := json.MarshalIndent(req.Design, "", "  ")
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if err := os.WriteFile(filepath.Join(designDir, "design.json"), pretty, 0o644); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}

		designs, dir := listAllDesigns()
		writeJSON(w, map[string]any{"ok": true, "id": id, "designs": designs, "designsDir": dir})
	})

	mux.HandleFunc("/api/designs/delete", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			DesignID string `json:"designId"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		designs, _ := listAllDesigns()
		var target map[string]any
		for _, d := range designs {
			if id, _ := d["id"].(string); id == req.DesignID {
				target = d
				break
			}
		}
		if target == nil {
			writeJSON(w, map[string]any{"ok": false, "error": "Design nicht gefunden."})
			return
		}
		if b, _ := target["builtin"].(bool); b {
			writeJSON(w, map[string]any{"ok": false, "error": "Standard-Designs können nicht gelöscht werden."})
			return
		}
		if src, _ := target["_sourcePath"].(string); src != "" {
			if filepath.Base(src) == "design.json" {
				_ = os.RemoveAll(filepath.Dir(src))
			} else {
				_ = os.Remove(src)
			}
		}
		refreshed, dir := listAllDesigns()
		writeJSON(w, map[string]any{"ok": true, "designs": refreshed, "designsDir": dir})
	})

	mux.HandleFunc("/api/fonts/css", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/css; charset=utf-8")
		_, _ = w.Write([]byte(getEmbeddedFontsCSS()))
	})

	mux.HandleFunc("/api/export/pdf-bytes", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Title  string `json:"title"`
			Base64 string `json:"base64"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		defaultName := sanitizeSlug(req.Title) + ".pdf"
		savePath, canceled, err := savePdfDialog(defaultName)
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if canceled || savePath == "" {
			writeJSON(w, map[string]any{"canceled": true})
			return
		}
		if !strings.HasSuffix(strings.ToLower(savePath), ".pdf") {
			savePath += ".pdf"
		}
		pdfBytes, err := base64.StdEncoding.DecodeString(req.Base64)
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if err := os.WriteFile(savePath, pdfBytes, 0o644); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		writeJSON(w, map[string]any{"ok": true, "filePath": savePath})
	})

	mux.HandleFunc("/api/export/png-single", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			DataURL     string `json:"dataUrl"`
			DefaultName string `json:"defaultName"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if req.DefaultName == "" {
			req.DefaultName = "bingo-karte.png"
		}
		savePath, canceled, err := savePngDialog(req.DefaultName)
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if canceled || savePath == "" {
			writeJSON(w, map[string]any{"canceled": true})
			return
		}
		if !strings.HasSuffix(strings.ToLower(savePath), ".png") {
			savePath += ".png"
		}
		b64 := strings.TrimPrefix(req.DataURL, "data:image/png;base64,")
		raw, err := base64.StdEncoding.DecodeString(b64)
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if err := os.WriteFile(savePath, raw, 0o644); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		writeJSON(w, map[string]any{"ok": true, "filePath": savePath})
	})

	mux.HandleFunc("/api/export/png-batch", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Files []struct {
				Name    string `json:"name"`
				DataURL string `json:"dataUrl"`
			} `json:"files"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		dir, canceled, err := pickFolderDialog("Zielordner für alle PNG-Karten wählen")
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if canceled || dir == "" {
			writeJSON(w, map[string]any{"canceled": true})
			return
		}
		for _, f := range req.Files {
			b64 := strings.TrimPrefix(f.DataURL, "data:image/png;base64,")
			raw, err := base64.StdEncoding.DecodeString(b64)
			if err != nil {
				writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
				return
			}
			if err := os.WriteFile(filepath.Join(dir, filepath.Base(f.Name)), raw, 0o644); err != nil {
				writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
				return
			}
		}
		writeJSON(w, map[string]any{"ok": true, "targetDir": dir, "count": len(req.Files)})
	})

	mux.HandleFunc("/api/open-file", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			TargetPath string `json:"targetPath"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err == nil && req.TargetPath != "" {
			openPathWithShell(req.TargetPath)
			writeJSON(w, map[string]any{"ok": true})
			return
		}
		writeJSON(w, map[string]any{"ok": false})
	})

	mux.HandleFunc("/api/project/save", func(w http.ResponseWriter, r *http.Request) {
		var proj map[string]any
		if err := json.NewDecoder(r.Body).Decode(&proj); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		title, _ := proj["title"].(string)
		defaultName := sanitizeSlug(title) + ".bingo.json"
		savePath, canceled, err := saveProjectDialog(defaultName)
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if canceled || savePath == "" {
			writeJSON(w, map[string]any{"canceled": true})
			return
		}
		if !strings.HasSuffix(strings.ToLower(savePath), ".json") {
			savePath += ".bingo.json"
		}
		pretty, _ := json.MarshalIndent(proj, "", "  ")
		if err := os.WriteFile(savePath, pretty, 0o644); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		writeJSON(w, map[string]any{"ok": true, "filePath": savePath})
	})

	mux.HandleFunc("/api/project/load", func(w http.ResponseWriter, r *http.Request) {
		p, canceled, err := loadProjectDialog()
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if canceled || p == "" {
			writeJSON(w, map[string]any{"canceled": true})
			return
		}
		raw, err := os.ReadFile(p)
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		var data map[string]any
		if err := json.Unmarshal(raw, &data); err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		writeJSON(w, map[string]any{"ok": true, "data": data, "filePath": p})
	})

	mux.HandleFunc("/api/items/import-txt", func(w http.ResponseWriter, r *http.Request) {
		p, canceled, err := importTxtDialog()
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		if canceled || p == "" {
			writeJSON(w, map[string]any{"canceled": true})
			return
		}
		raw, err := os.ReadFile(p)
		if err != nil {
			writeJSON(w, map[string]any{"ok": false, "error": err.Error()})
			return
		}
		writeJSON(w, map[string]any{"ok": true, "text": string(raw)})
	})

	return mux
}

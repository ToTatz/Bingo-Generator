//go:build windows

package main

import (
	"errors"
	"os"
	"path/filepath"
	"syscall"
	"unsafe"

	"github.com/ncruces/zenity"
)

var (
	shell32           = syscall.NewLazyDLL("shell32.dll")
	procShellExecuteW = shell32.NewProc("ShellExecuteW")
)

func defaultDir(sub string) string {
	home, err := os.UserHomeDir()
	if err != nil {
		return ""
	}
	p := filepath.Join(home, sub)
	if info, err := os.Stat(p); err == nil && info.IsDir() {
		return p
	}
	return home
}

func isCanceled(err error) bool {
	return errors.Is(err, zenity.ErrCanceled)
}

func savePdfDialog(defaultName string) (string, bool, error) {
	initial := filepath.Join(defaultDir("Documents"), defaultName)
	p, err := zenity.SelectFileSave(
		zenity.Title("Bingo-Karten als PDF speichern"),
		zenity.Filename(initial),
		zenity.ConfirmOverwrite(),
		zenity.FileFilter{Name: "PDF-Dokument (*.pdf)", Patterns: []string{"*.pdf"}},
	)
	if isCanceled(err) {
		return "", true, nil
	}
	return p, false, err
}

func savePngDialog(defaultName string) (string, bool, error) {
	initial := filepath.Join(defaultDir("Pictures"), defaultName)
	p, err := zenity.SelectFileSave(
		zenity.Title("Bingo-Karte als PNG speichern"),
		zenity.Filename(initial),
		zenity.ConfirmOverwrite(),
		zenity.FileFilter{Name: "PNG-Bild (*.png)", Patterns: []string{"*.png"}},
	)
	if isCanceled(err) {
		return "", true, nil
	}
	return p, false, err
}

func pickFolderDialog(title string) (string, bool, error) {
	p, err := zenity.SelectFile(
		zenity.Title(title),
		zenity.Directory(),
		zenity.Filename(defaultDir("Pictures")),
	)
	if isCanceled(err) {
		return "", true, nil
	}
	return p, false, err
}

func pickImageDialog() (string, bool, error) {
	p, err := zenity.SelectFile(
		zenity.Title("Hintergrundbild für Design wählen"),
		zenity.Filename(defaultDir("Pictures")),
		zenity.FileFilter{
			Name:     "Bilder (*.png, *.jpg, *.svg, *.webp)",
			Patterns: []string{"*.png", "*.jpg", "*.jpeg", "*.svg", "*.webp"},
		},
	)
	if isCanceled(err) {
		return "", true, nil
	}
	return p, false, err
}

func saveProjectDialog(defaultName string) (string, bool, error) {
	initial := filepath.Join(defaultDir("Documents"), defaultName)
	p, err := zenity.SelectFileSave(
		zenity.Title("Bingo-Projekt speichern"),
		zenity.Filename(initial),
		zenity.ConfirmOverwrite(),
		zenity.FileFilter{Name: "Bingo-Projekt (*.json)", Patterns: []string{"*.json"}},
	)
	if isCanceled(err) {
		return "", true, nil
	}
	return p, false, err
}

func loadProjectDialog() (string, bool, error) {
	p, err := zenity.SelectFile(
		zenity.Title("Bingo-Projekt öffnen"),
		zenity.Filename(defaultDir("Documents")),
		zenity.FileFilter{Name: "Bingo-Projekt (*.json)", Patterns: []string{"*.json"}},
	)
	if isCanceled(err) {
		return "", true, nil
	}
	return p, false, err
}

func importTxtDialog() (string, bool, error) {
	p, err := zenity.SelectFile(
		zenity.Title("Textdatei mit Fragen/Begriffen importieren"),
		zenity.Filename(defaultDir("Documents")),
		zenity.FileFilter{Name: "Textdateien (*.txt, *.csv)", Patterns: []string{"*.txt", "*.csv"}},
	)
	if isCanceled(err) {
		return "", true, nil
	}
	return p, false, err
}

func openPathWithShell(target string) {
	verb, _ := syscall.UTF16PtrFromString("open")
	file, _ := syscall.UTF16PtrFromString(target)
	_, _, _ = procShellExecuteW.Call(
		0,
		uintptr(unsafe.Pointer(verb)),
		uintptr(unsafe.Pointer(file)),
		0,
		0,
		1, // SW_SHOWNORMAL
	)
}

//go:build windows

package main

import (
	"syscall"
	"unsafe"
)

var (
	user32                          = syscall.NewLazyDLL("user32.dll")
	kernel32                        = syscall.NewLazyDLL("kernel32.dll")
	procSetProcessDpiAwarenessCtx   = user32.NewProc("SetProcessDpiAwarenessContext")
	procSetProcessDPIAware          = user32.NewProc("SetProcessDPIAware")
	procGetModuleHandleW            = kernel32.NewProc("GetModuleHandleW")
	procLoadImageW                  = user32.NewProc("LoadImageW")
	procSendMessageW                = user32.NewProc("SendMessageW")
	procMessageBoxW                 = user32.NewProc("MessageBoxW")
)

func enableDPIAwareness() {
	// DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = (DPI_AWARENESS_CONTEXT)-4
	if procSetProcessDpiAwarenessCtx.Find() == nil {
		ctx := ^uintptr(3)
		r, _, _ := procSetProcessDpiAwarenessCtx.Call(ctx)
		if r != 0 {
			return
		}
	}
	if procSetProcessDPIAware.Find() == nil {
		_, _, _ = procSetProcessDPIAware.Call()
	}
}

func applyWindowIcon(hwnd unsafe.Pointer, iconID uintptr) {
	if hwnd == nil {
		return
	}
	hInst, _, _ := procGetModuleHandleW.Call(0)
	if hInst == 0 {
		return
	}
	const (
		imageIcon   = 1
		lrShared    = 0x00008000
		wmSetIcon   = 0x0080
		iconSmall   = 0
		iconBig     = 1
	)
	bigIcon, _, _ := procLoadImageW.Call(hInst, iconID, imageIcon, 48, 48, lrShared)
	if bigIcon != 0 {
		_, _, _ = procSendMessageW.Call(uintptr(hwnd), wmSetIcon, iconBig, bigIcon)
	}
	smallIcon, _, _ := procLoadImageW.Call(hInst, iconID, imageIcon, 16, 16, lrShared)
	if smallIcon != 0 {
		_, _, _ = procSendMessageW.Call(uintptr(hwnd), wmSetIcon, iconSmall, smallIcon)
	}
}

func showErrorBox(title, msg string) {
	t, _ := syscall.UTF16PtrFromString(title)
	m, _ := syscall.UTF16PtrFromString(msg)
	_, _, _ = procMessageBoxW.Call(0, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(t)), 0x10)
}

#!/usr/bin/env node
'use strict';

/**
 * Builds a single standalone, ultra-fast Windows executable (~10-12 MB):
 *   release/BingoGenerator.exe
 *
 * Everything (HTML/CSS/JS, 21 offline fonts, pdf-lib, app icon, all 7 built-in designs)
 * is embedded directly inside the single .exe. Users can freely move or send just
 * BingoGenerator.exe with zero companion DLLs or folders!
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ResEdit = require('resedit');

const ROOT = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT, 'app');
const DESIGNS_DIR = path.join(ROOT, 'designs');
const NATIVE_DIR = path.join(ROOT, 'native');
const EMBED_DIR = path.join(NATIVE_DIR, 'embedded');
const OUT_DIR = path.join(ROOT, 'release');
const OUT_EXE = path.join(OUT_DIR, 'BingoGenerator.exe');
const ICON_PATH = path.join(APP_DIR, 'assets', 'icon.ico');

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

function findGoBinary() {
  const candidates = [
    process.env.GO_BIN,
    '/tmp/go-sdk/go/bin/go',
    '/usr/local/go/bin/go',
    'go'
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      execFileSync(c, ['version'], { stdio: 'ignore' });
      return c;
    } catch (_) {}
  }
  throw new Error('Go compiler not found. Install Go or set GO_BIN.');
}

function embedWindowsResources(exePath, icoPath) {
  const data = fs.readFileSync(exePath);
  const exe = ResEdit.NtExecutable.from(data, { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);

  // 1. Embed multi-resolution app icon as Icon Group ID 1 (matched by main.go IconId: 1 & WM_SETICON)
  if (fs.existsSync(icoPath)) {
    const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
      res.entries,
      1,
      1033,
      iconFile.icons.map((item) => item.data)
    );
  }

  // 2. Embed clean Windows File Explorer version metadata
  const vi = ResEdit.Resource.VersionInfo.createEmpty();
  vi.setFileVersion(1, 1, 0, 0, 1033);
  vi.setProductVersion(1, 1, 0, 0, 1033);
  vi.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      FileDescription: 'Bingo-Karten-Generator (Portable)',
      ProductName: 'Bingo-Karten-Generator',
      CompanyName: 'BingoGenerator',
      OriginalFilename: 'BingoGenerator.exe',
      InternalName: 'BingoGenerator',
      LegalCopyright: 'Custom Bingo Card Generator'
    }
  );
  vi.outputToResourceEntries(res.entries);

  // 3. Embed Windows Common Controls v6 + Per-Monitor V2 DPI Manifest (RT_MANIFEST = 24, ID = 1)
  const manifestXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <assemblyIdentity version="1.1.0.0" processorArchitecture="amd64" name="BingoGenerator" type="win32"/>
  <description>Bingo-Karten-Generator</description>
  <dependency>
    <dependentAssembly>
      <assemblyIdentity type="win32" name="Microsoft.Windows.Common-Controls" version="6.0.0.0" processorArchitecture="*" publicKeyToken="6595b64144ccf1df" language="*"/>
    </dependentAssembly>
  </dependency>
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2, PerMonitor</dpiAwareness>
    </windowsSettings>
  </application>
</assembly>`;
  res.entries.push({
    type: 24,
    id: 1,
    lang: 1033,
    codepage: 1200,
    bin: Buffer.from(manifestXml, 'utf8')
  });

  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
}

function main() {
  const goBin = findGoBinary();
  console.log('Syncing renderer, assets, and built-in designs into native/embedded/...');
  fs.rmSync(EMBED_DIR, { recursive: true, force: true });
  copyDirRecursive(path.join(APP_DIR, 'renderer'), path.join(EMBED_DIR, 'renderer'));
  copyDirRecursive(path.join(APP_DIR, 'assets'), path.join(EMBED_DIR, 'assets'));
  copyDirRecursive(DESIGNS_DIR, path.join(EMBED_DIR, 'designs'));

  fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log('Cross-compiling standalone Windows x64 GUI executable via Go...');
  execFileSync(
    goBin,
    ['build', '-trimpath', '-ldflags', '-s -w -H windowsgui', '-o', OUT_EXE, '.'],
    {
      cwd: NATIVE_DIR,
      stdio: 'inherit',
      env: Object.assign({}, process.env, {
        CGO_ENABLED: '0',
        GOOS: 'windows',
        GOARCH: 'amd64'
      })
    }
  );

  console.log('Embedding festive icon, version metadata & HiDPI manifest into BingoGenerator.exe...');
  embedWindowsResources(OUT_EXE, ICON_PATH);

  // Clean up temporary embedded mirror so git stays spotless
  fs.rmSync(EMBED_DIR, { recursive: true, force: true });

  // Update convenient launcher script to start the single standalone exe
  const batPath = path.join(ROOT, 'BingoGenerator_Starten.bat');
  fs.writeFileSync(
    batPath,
    '@echo off\r\nstart "" "%~dp0release\\BingoGenerator.exe"\r\n',
    'ascii'
  );

  const stat = fs.statSync(OUT_EXE);
  console.log(`\nSingle-file Windows build complete!`);
  console.log(`  Executable: ${OUT_EXE} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
}

main();

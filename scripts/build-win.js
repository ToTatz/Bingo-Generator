#!/usr/bin/env node
'use strict';

/**
 * Builds the fast-starting Windows x64 Electron executable:
 *   release/BingoGenerator-win32-x64/BingoGenerator.exe
 * Embeds the custom Windows .ico & PE metadata in pure JS (via resedit, no Wine required)
 * and places the editable designs/ folder directly alongside BingoGenerator.exe.
 */

const fs = require('fs');
const path = require('path');
const { packager } = require('@electron/packager');
const ResEdit = require('resedit');

const ROOT = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT, 'app');
const DESIGNS_SRC = path.join(ROOT, 'designs');
const OUT_DIR = path.join(ROOT, 'release');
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

function patchWindowsExeResources(exePath, icoPath) {
  const data = fs.readFileSync(exePath);
  const exe = ResEdit.NtExecutable.from(data, { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);

  // 1. Replace executable icon with our multi-resolution festive Bingo .ico
  if (fs.existsSync(icoPath)) {
    const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
      res.entries,
      1, // Electron's main icon group ID
      1033, // en-US default resource lang
      iconFile.icons.map((item) => item.data)
    );
  }

  // 2. Update Windows File Explorer version metadata
  const viList = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  if (viList.length > 0) {
    const vi = viList[0];
    vi.setFileVersion(1, 0, 0, 0, 1033);
    vi.setProductVersion(1, 0, 0, 0, 1033);
    vi.setStringValues(
      { lang: 1033, codepage: 1200 },
      {
        FileDescription: 'Bingo-Karten-Generator',
        ProductName: 'Bingo-Karten-Generator',
        CompanyName: 'BingoGenerator',
        OriginalFilename: 'BingoGenerator.exe',
        InternalName: 'BingoGenerator',
        LegalCopyright: 'Custom Bingo Card Generator'
      }
    );
    vi.outputToResourceEntries(res.entries);
  }

  res.outputResource(exe);
  const outBuf = Buffer.from(exe.generate());
  fs.writeFileSync(exePath, outBuf);
}

async function main() {
  console.log('Packing BingoGenerator for Windows (win32-x64)...');
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const appPaths = await packager({
    dir: APP_DIR,
    name: 'BingoGenerator',
    platform: 'win32',
    arch: 'x64',
    out: OUT_DIR,
    overwrite: true,
    asar: false,
    prune: true,
    quiet: false
  });

  if (!appPaths || appPaths.length === 0) {
    throw new Error('electron-packager produced no output.');
  }

  const releaseDir = appPaths[0];
  const exePath = path.join(releaseDir, 'BingoGenerator.exe');
  if (!fs.existsSync(exePath)) {
    throw new Error(`Expected executable not found: ${exePath}`);
  }

  // Patch Windows .exe icon & metadata without requiring Wine
  console.log('Embedding Windows icon & version metadata into BingoGenerator.exe...');
  patchWindowsExeResources(exePath, ICON_PATH);

  // Copy extensible designs/ folder directly alongside BingoGenerator.exe
  const designsDest = path.join(releaseDir, 'designs');
  console.log(`Copying designs/ -> ${designsDest}`);
  copyDirRecursive(DESIGNS_SRC, designsDest);

  // Create convenient Windows batch shortcut in workspace root
  const batPath = path.join(ROOT, 'BingoGenerator_Starten.bat');
  fs.writeFileSync(
    batPath,
    '@echo off\r\nstart "" "%~dp0release\\BingoGenerator-win32-x64\\BingoGenerator.exe"\r\n',
    'ascii'
  );

  const stat = fs.statSync(exePath);
  console.log(`\nBuild complete!`);
  console.log(`  Executable: ${exePath} (${(stat.size / (1024 * 1024)).toFixed(1)} MB)`);
  console.log(`  Designs:    ${designsDest}`);
  console.log(`  Launcher:   ${batPath}`);
}

main().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});

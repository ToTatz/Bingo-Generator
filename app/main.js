'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

let mainWindow = null;
let cachedEmbeddedFontsCss = null;

/**
 * Resolve primary designs directory:
 * - Packaged .exe: <dir of BingoGenerator.exe>/designs  (easy to edit right beside the exe!)
 * - Dev mode:      <repo root>/designs
 */
function getPrimaryDesignsDir() {
  if (app.isPackaged) {
    return path.join(path.dirname(process.execPath), 'designs');
  }
  return path.join(__dirname, '..', 'designs');
}

function getFallbackUserDesignsDir() {
  return path.join(app.getPath('userData'), 'designs');
}

function getWritableDesignsDir() {
  const primary = getPrimaryDesignsDir();
  try {
    fs.mkdirSync(primary, { recursive: true });
    const probe = path.join(primary, '.write-test');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return primary;
  } catch (_) {
    const fallback = getFallbackUserDesignsDir();
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function fileToDataUrl(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function loadDesignFromFile(jsonPath, sourceDir) {
  try {
    const raw = fs.readFileSync(jsonPath, 'utf8');
    const design = JSON.parse(raw);
    if (!design || typeof design !== 'object') return null;

    const dirName = path.basename(path.dirname(jsonPath));
    const fileStem = path.basename(jsonPath, '.json');
    if (!design.id) {
      design.id = fileStem === 'design' ? dirName : fileStem;
    }
    if (!design.name) {
      design.name = design.id;
    }

    // Resolve relative custom background image inside design folder into a Data URL
    if (design.background && design.background.image && !design.background.image.startsWith('data:')) {
      const imgPath = path.resolve(path.dirname(jsonPath), design.background.image);
      if (fs.existsSync(imgPath) && fs.statSync(imgPath).isFile()) {
        design.background.imageDataUrl = fileToDataUrl(imgPath);
      }
    }

    design._sourcePath = jsonPath;
    design._sourceDir = sourceDir;
    return design;
  } catch (err) {
    console.warn(`Konnte Design nicht laden (${jsonPath}):`, err.message);
    return null;
  }
}

function scanDesignsInDir(dirPath, map) {
  if (!fs.existsSync(dirPath)) return;
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (_) {
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const jsonPath = path.join(full, 'design.json');
      if (fs.existsSync(jsonPath)) {
        const d = loadDesignFromFile(jsonPath, dirPath);
        if (d) map.set(d.id, d);
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.json')) {
      const d = loadDesignFromFile(full, dirPath);
      if (d) map.set(d.id, d);
    }
  }
}

function listAllDesigns() {
  const map = new Map();
  const primaryDir = getPrimaryDesignsDir();
  const userDir = getFallbackUserDesignsDir();

  scanDesignsInDir(primaryDir, map);
  if (userDir !== primaryDir) {
    scanDesignsInDir(userDir, map);
  }

  const list = Array.from(map.values()).sort((a, b) => {
    const oa = typeof a.order === 'number' ? a.order : 100;
    const ob = typeof b.order === 'number' ? b.order : 100;
    if (oa !== ob) return oa - ob;
    return String(a.name).localeCompare(String(b.name), 'de');
  });

  return {
    designs: list,
    designsDir: fs.existsSync(primaryDir) ? primaryDir : userDir
  };
}

function sanitizeSlug(str) {
  return String(str || 'custom-design')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'custom-design';
}

/**
 * Build base64-embedded @font-face CSS once so Canvas PNG exports & Print/PDF HTML
 * render with 100% identical bundled fonts offline.
 */
function getEmbeddedFontsCss() {
  if (cachedEmbeddedFontsCss) return cachedEmbeddedFontsCss;
  const fontsDir = path.join(__dirname, 'assets', 'fonts');
  const fontSpecs = [
    // Festive & Display
    { family: 'Mountains of Christmas', weight: '400', file: 'mountains-of-christmas-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Mountains of Christmas', weight: '700', file: 'mountains-of-christmas-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Bree Serif', weight: '400', file: 'bree-serif-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Bree Serif', weight: '700', file: 'bree-serif-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Lobster Two', weight: '400', file: 'LobsterTwo-Regular.otf', fmt: 'opentype' },
    { family: 'Lobster Two', weight: '700', file: 'LobsterTwo-Bold.otf', fmt: 'opentype' },
    { family: 'Fredoka', weight: '400', file: 'fredoka-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Fredoka', weight: '700', file: 'fredoka-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Amatic SC', weight: '400', file: 'amatic-sc-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Amatic SC', weight: '700', file: 'amatic-sc-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Pacifico', weight: '400', file: 'pacifico-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Pacifico', weight: '700', file: 'pacifico-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Oswald', weight: '400', file: 'oswald-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Oswald', weight: '700', file: 'oswald-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Open Sans Condensed', weight: '400', file: 'OpenSans-CondBold.ttf', fmt: 'truetype' },
    { family: 'Open Sans Condensed', weight: '700', file: 'OpenSans-CondBold.ttf', fmt: 'truetype' },
    // Classic Serif
    { family: 'Playfair Display', weight: '400', file: 'playfair-display-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Playfair Display', weight: '700', file: 'playfair-display-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Lora', weight: '400', file: 'lora-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Lora', weight: '700', file: 'lora-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Merriweather', weight: '400', file: 'merriweather-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Merriweather', weight: '700', file: 'merriweather-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'EB Garamond', weight: '400', file: 'eb-garamond-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'EB Garamond', weight: '700', file: 'eb-garamond-latin-700-normal.woff2', fmt: 'woff2' },
    // Modern & Clean Sans
    { family: 'Comfortaa', weight: '400', file: 'Comfortaa-Regular.ttf', fmt: 'truetype' },
    { family: 'Comfortaa', weight: '700', file: 'Comfortaa-Bold.ttf', fmt: 'truetype' },
    { family: 'Poppins', weight: '400', file: 'poppins-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Poppins', weight: '700', file: 'poppins-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Quicksand', weight: '400', file: 'quicksand-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Quicksand', weight: '700', file: 'quicksand-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Lato', weight: '400', file: 'Lato-Regular.ttf', fmt: 'truetype' },
    { family: 'Lato', weight: '700', file: 'Lato-Bold.ttf', fmt: 'truetype' },
    { family: 'Lato', weight: '900', file: 'Lato-Black.ttf', fmt: 'truetype' },
    { family: 'Cabin', weight: '400', file: 'Cabin-Regular.otf', fmt: 'opentype' },
    { family: 'Cabin', weight: '700', file: 'Cabin-Bold.otf', fmt: 'opentype' },
    { family: 'Roboto Condensed', weight: '400', file: 'RobotoCondensed-Regular.ttf', fmt: 'truetype' },
    { family: 'Roboto Condensed', weight: '700', file: 'RobotoCondensed-Bold.ttf', fmt: 'truetype' },
    // Handwriting & Retro
    { family: 'Patrick Hand', weight: '400', file: 'patrick-hand-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Patrick Hand', weight: '700', file: 'patrick-hand-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Caveat', weight: '400', file: 'caveat-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Caveat', weight: '700', file: 'caveat-latin-700-normal.woff2', fmt: 'woff2' },
    { family: 'Special Elite', weight: '400', file: 'special-elite-latin-400-normal.woff2', fmt: 'woff2' },
    { family: 'Special Elite', weight: '700', file: 'special-elite-latin-400-normal.woff2', fmt: 'woff2' }
  ];

  const rules = [];
  for (const f of fontSpecs) {
    const p = path.join(fontsDir, f.file);
    if (fs.existsSync(p)) {
      const dataUrl = fileToDataUrl(p);
      rules.push(
        `@font-face { font-family: '${f.family}'; font-weight: ${f.weight}; font-style: normal; src: url('${dataUrl}') format('${f.fmt}'); }`
      );
    }
  }
  cachedEmbeddedFontsCss = rules.join('\n');
  return cachedEmbeddedFontsCss;
}

/**
 * Build a complete print-ready HTML document for PDF export or direct printing.
 */
function buildPrintHtml(payload) {
  const {
    cardSvgs = [],
    cardsPerPage = 1,
    paperSize = 'A4',
    showCutLines = false,
    includeCallSheet = false,
    callSheet = [],
    title = 'Bingo'
  } = payload;

  const isLetter = paperSize === 'Letter';
  const isTwoUp = cardsPerPage === 2;
  const pageSizeCss = isTwoUp
    ? isLetter
      ? 'letter landscape'
      : 'A4 landscape'
    : isLetter
      ? 'letter portrait'
      : 'A4 portrait';

  const pageW = isTwoUp ? (isLetter ? '279.4mm' : '297mm') : isLetter ? '215.9mm' : '210mm';
  const pageH = isTwoUp ? (isLetter ? '215.9mm' : '210mm') : isLetter ? '279.4mm' : '297mm';

  const pagesHtml = [];
  for (let i = 0; i < cardSvgs.length; i += cardsPerPage) {
    const chunk = cardSvgs.slice(i, i + cardsPerPage);
    const slots = chunk
      .map((svg) => `<div class="card-slot">${svg}</div>`)
      .join('\n');
    const cutClass = showCutLines && cardsPerPage > 1 ? ' with-cut-lines' : '';
    pagesHtml.push(
      `<section class="print-page layout-${cardsPerPage}${cutClass}">${slots}</section>`
    );
  }

  if (includeCallSheet && callSheet.length > 0) {
    const escHtml = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const rows = callSheet
      .map(
        (item, idx) =>
          `<div class="call-item"><span class="call-box"></span><span class="call-num">${idx + 1}.</span><span class="call-text">${escHtml(item)}</span></div>`
      )
      .join('\n');
    pagesHtml.push(`
      <section class="print-page call-sheet-page">
        <div class="call-sheet-inner">
          <header class="call-header">
            <h1>Ziehungsliste (Call Sheet)</h1>
            <p>${escHtml(title.replace(/\n/g, ' '))} &middot; ${callSheet.length} Begriffe in zufälliger Reihenfolge</p>
          </header>
          <div class="call-grid">${rows}</div>
        </div>
      </section>
    `);
  }

  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<title>${String(title).replace(/[<>]/g, '')}</title>
<style>
${getEmbeddedFontsCss()}
@page {
  size: ${pageSizeCss};
  margin: 0;
}
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
html, body {
  width: 100%;
  background: #ffffff;
  font-family: 'Lato', sans-serif;
}
.print-page {
  width: ${pageW};
  height: ${pageH};
  page-break-after: always;
  break-after: page;
  position: relative;
  overflow: hidden;
  display: grid;
  background: #ffffff;
}
.print-page:last-child {
  page-break-after: auto;
  break-after: auto;
}
.layout-1 {
  grid-template-columns: 1fr;
  grid-template-rows: 1fr;
  padding: 8mm;
}
.layout-2 {
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr;
  padding: 7mm;
  gap: 8mm;
}
.layout-4 {
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  padding: 6mm;
  gap: 6mm;
}
.layout-2.with-cut-lines::after {
  content: '';
  position: absolute;
  top: 4mm;
  bottom: 4mm;
  left: 50%;
  border-left: 0.35mm dashed #94a3b8;
}
.layout-4.with-cut-lines::before {
  content: '';
  position: absolute;
  left: 4mm;
  right: 4mm;
  top: 50%;
  border-top: 0.35mm dashed #94a3b8;
}
.layout-4.with-cut-lines::after {
  content: '';
  position: absolute;
  top: 4mm;
  bottom: 4mm;
  left: 50%;
  border-left: 0.35mm dashed #94a3b8;
}
.card-slot {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.card-slot svg {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  display: block;
}
.card-slot svg text {
  text-rendering: geometricPrecision;
  font-synthesis: none;
}
.call-sheet-page {
  display: block;
  padding: 14mm 16mm;
}
.call-header {
  border-bottom: 2px solid #c01525;
  padding-bottom: 5mm;
  margin-bottom: 6mm;
}
.call-header h1 {
  font-size: 20pt;
  color: #1e293b;
  margin-bottom: 2mm;
}
.call-header p {
  font-size: 10pt;
  color: #64748b;
}
.call-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3.5mm 8mm;
}
.call-item {
  display: flex;
  align-items: flex-start;
  gap: 2.5mm;
  font-size: 10pt;
  line-height: 1.35;
  color: #1f2937;
  padding: 1.5mm 0;
  border-bottom: 0.25mm solid #e2e8f0;
}
.call-box {
  flex: 0 0 4.2mm;
  width: 4.2mm;
  height: 4.2mm;
  border: 0.45mm solid #64748b;
  border-radius: 0.8mm;
  margin-top: 0.4mm;
}
.call-num {
  font-weight: 700;
  color: #94a3b8;
  min-width: 6mm;
}
</style>
</head>
<body>
${pagesHtml.join('\n')}
</body>
</html>`;
}

async function createHiddenPrintWindow(html) {
  const tmpFile = path.join(os.tmpdir(), `bingo-print-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmpFile, html, 'utf8');

  const win = new BrowserWindow({
    show: false,
    width: 1200,
    height: 1600,
    webPreferences: {
      sandbox: false,
      contextIsolation: true
    }
  });

  await win.loadFile(tmpFile);
  await win.webContents.executeJavaScript('document.fonts ? document.fonts.ready.then(() => true) : true');

  const cleanup = () => {
    try {
      if (!win.isDestroyed()) win.close();
    } catch (_) {}
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch (_) {}
  };

  return { win, cleanup };
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1020,
    minHeight: 680,
    show: false,
    title: 'Bingo-Karten-Generator',
    backgroundColor: '#f5f2ed',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// --- IPC Handlers ---

ipcMain.handle('designs:list', () => {
  return listAllDesigns();
});

ipcMain.handle('designs:openFolder', async () => {
  const dir = getWritableDesignsDir();
  await shell.openPath(dir);
  return { ok: true, dir };
});

ipcMain.handle('designs:pickImage', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Hintergrundbild für Design wählen',
    properties: ['openFile'],
    filters: [{ name: 'Bilder (PNG, JPG, SVG, WebP)', extensions: ['png', 'jpg', 'jpeg', 'svg', 'webp'] }]
  });
  if (res.canceled || !res.filePaths.length) {
    return { canceled: true };
  }
  const srcPath = res.filePaths[0];
  return {
    canceled: false,
    sourcePath: srcPath,
    fileName: path.basename(srcPath),
    dataUrl: fileToDataUrl(srcPath)
  };
});

ipcMain.handle('designs:save', async (_event, payload) => {
  try {
    const { design, sourceImagePath } = payload;
    const baseDir = getWritableDesignsDir();
    const id = sanitizeSlug(design.id || design.name);
    const designDir = path.join(baseDir, id);
    fs.mkdirSync(designDir, { recursive: true });

    const toWrite = JSON.parse(JSON.stringify(design));
    toWrite.id = id;
    delete toWrite._sourcePath;
    delete toWrite._sourceDir;

    if (toWrite.background) {
      delete toWrite.background.imageDataUrl;
      if (sourceImagePath && fs.existsSync(sourceImagePath)) {
        const ext = path.extname(sourceImagePath).toLowerCase() || '.png';
        const imgName = `background${ext}`;
        fs.copyFileSync(sourceImagePath, path.join(designDir, imgName));
        toWrite.background.image = imgName;
      }
    }

    const jsonPath = path.join(designDir, 'design.json');
    fs.writeFileSync(jsonPath, JSON.stringify(toWrite, null, 2), 'utf8');

    const refreshed = listAllDesigns();
    return { ok: true, id, designs: refreshed.designs, designsDir: refreshed.designsDir };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('designs:delete', async (_event, designId) => {
  try {
    const { designs } = listAllDesigns();
    const target = designs.find((d) => d.id === designId);
    if (!target) return { ok: false, error: 'Design nicht gefunden.' };
    if (target.builtin) return { ok: false, error: 'Standard-Designs können nicht gelöscht werden.' };

    const src = target._sourcePath;
    if (src && fs.existsSync(src)) {
      if (path.basename(src) === 'design.json') {
        fs.rmSync(path.dirname(src), { recursive: true, force: true });
      } else {
        fs.unlinkSync(src);
      }
    }
    const refreshed = listAllDesigns();
    return { ok: true, designs: refreshed.designs, designsDir: refreshed.designsDir };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('fonts:getEmbeddedCss', () => {
  return getEmbeddedFontsCss();
});

ipcMain.handle('export:pdf', async (_event, payload) => {
  const defaultName = `${sanitizeSlug(payload.title || 'bingo-karten')}.pdf`;
  const saveRes = await dialog.showSaveDialog(mainWindow, {
    title: 'Bingo-Karten als PDF speichern',
    defaultPath: path.join(app.getPath('documents'), defaultName),
    filters: [{ name: 'PDF-Dokument', extensions: ['pdf'] }]
  });
  if (saveRes.canceled || !saveRes.filePath) {
    return { canceled: true };
  }

  const html = buildPrintHtml(payload);
  const { win, cleanup } = await createHiddenPrintWindow(html);
  try {
    const pdfBuffer = await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    });
    fs.writeFileSync(saveRes.filePath, pdfBuffer);
    return { ok: true, filePath: saveRes.filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    cleanup();
  }
});

ipcMain.handle('export:print', async (_event, payload) => {
  const html = buildPrintHtml(payload);
  const { win, cleanup } = await createHiddenPrintWindow(html);
  return new Promise((resolve) => {
    win.webContents.print({ silent: false, printBackground: true }, (success, failureReason) => {
      cleanup();
      resolve({ ok: success, error: failureReason || null });
    });
  });
});

ipcMain.handle('export:pngSingle', async (_event, payload) => {
  const { dataUrl, defaultName } = payload;
  const saveRes = await dialog.showSaveDialog(mainWindow, {
    title: 'Bingo-Karte als PNG speichern',
    defaultPath: path.join(app.getPath('pictures'), defaultName || 'bingo-karte.png'),
    filters: [{ name: 'PNG-Bild', extensions: ['png'] }]
  });
  if (saveRes.canceled || !saveRes.filePath) return { canceled: true };
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(saveRes.filePath, Buffer.from(base64, 'base64'));
  return { ok: true, filePath: saveRes.filePath };
});

ipcMain.handle('export:pngBatch', async (_event, payload) => {
  const { files } = payload; // Array of { name, dataUrl }
  const dirRes = await dialog.showOpenDialog(mainWindow, {
    title: 'Zielordner für alle PNG-Karten wählen',
    properties: ['openDirectory', 'createDirectory']
  });
  if (dirRes.canceled || !dirRes.filePaths.length) return { canceled: true };
  const targetDir = dirRes.filePaths[0];
  for (const f of files) {
    const base64 = f.dataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(path.join(targetDir, f.name), Buffer.from(base64, 'base64'));
  }
  return { ok: true, targetDir, count: files.length };
});

ipcMain.handle('export:openFile', async (_event, targetPath) => {
  if (targetPath && fs.existsSync(targetPath)) {
    await shell.openPath(targetPath);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle('project:save', async (_event, projectData) => {
  const saveRes = await dialog.showSaveDialog(mainWindow, {
    title: 'Bingo-Projekt speichern',
    defaultPath: path.join(app.getPath('documents'), `${sanitizeSlug(projectData.title || 'bingo-projekt')}.bingo.json`),
    filters: [{ name: 'Bingo-Projekt (.bingo.json)', extensions: ['json'] }]
  });
  if (saveRes.canceled || !saveRes.filePath) return { canceled: true };
  fs.writeFileSync(saveRes.filePath, JSON.stringify(projectData, null, 2), 'utf8');
  return { ok: true, filePath: saveRes.filePath };
});

ipcMain.handle('project:load', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Bingo-Projekt öffnen',
    properties: ['openFile'],
    filters: [{ name: 'Bingo-Projekt (.json)', extensions: ['json'] }]
  });
  if (res.canceled || !res.filePaths.length) return { canceled: true };
  try {
    const data = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
    return { ok: true, data, filePath: res.filePaths[0] };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('items:importTxt', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Textdatei mit Fragen/Begriffen importieren',
    properties: ['openFile'],
    filters: [{ name: 'Textdateien (.txt, .csv)', extensions: ['txt', 'csv'] }]
  });
  if (res.canceled || !res.filePaths.length) return { canceled: true };
  const text = fs.readFileSync(res.filePaths[0], 'utf8');
  return { ok: true, text };
});

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

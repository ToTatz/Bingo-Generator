/**
 * Standalone HTTP API Bridge for Single-File Go + WebView2 Executable
 * When running inside Electron, preload.js already exposes window.bingoApi and this file is a no-op.
 * When running inside the single-file BingoGenerator.exe (Go + WebView2), this bridge provides the
 * exact same window.bingoApi interface backed by the embedded local Go server + pure-JS 300-DPI PDF export.
 */
(function () {
  'use strict';

  if (window.bingoApi) return;

  let cachedFontsCss = null;

  async function postJson(endpoint, body) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => res.statusText);
      return { ok: false, error: txt || `HTTP ${res.status}` };
    }
    return res.json();
  }

  async function getJson(endpoint) {
    const res = await fetch(endpoint);
    if (!res.ok) {
      const txt = await res.text().catch(() => res.statusText);
      return { ok: false, error: txt || `HTTP ${res.status}` };
    }
    return res.json();
  }

  async function getEmbeddedFontsCss() {
    if (cachedFontsCss !== null) return cachedFontsCss;
    const res = await fetch('/api/fonts/css');
    cachedFontsCss = res.ok ? await res.text() : '';
    return cachedFontsCss;
  }

  /**
   * Rasterize a pure SVG card into opaque high-quality JPEG bytes (Uint8Array) with bundled @font-face embedded.
   * Using opaque JPEG (0.94) instead of RGBA PNG eliminates PDF alpha SMask layers so Adobe Acrobat Reader
   * renders and scrolls smoothly at 60 FPS with 5-6x smaller file sizes and razor-sharp 300-DPI edges.
   */
  async function svgToJpegBytes(svgMarkup, widthPx, heightPx, quality) {
    const fontsCss = await getEmbeddedFontsCss();
    const styleBlock = fontsCss
      ? `<style type="text/css"><![CDATA[\n${fontsCss}\n]]></style>`
      : '';
    const enriched = svgMarkup
      .replace(/width="100%"\s+height="100%"/, `width="${widthPx}" height="${heightPx}"`)
      .replace('<defs>', `<defs>${styleBlock}`);

    const blob = new Blob([enriched], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = (err) => reject(err);
        image.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = widthPx;
      canvas.height = heightPx;
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, widthPx, heightPx);
      ctx.drawImage(img, 0, 0, widthPx, heightPx);
      const dataUrl = canvas.toDataURL('image/jpeg', quality || 0.94);
      const binStr = atob(dataUrl.split(',')[1]);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      return bytes;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /**
   * Render a crisp A4/Letter Call Sheet page as PNG bytes using Canvas so German umlauts render cleanly.
   */
  async function renderCallSheetPagePng(title, items, startIndex, widthPx, heightPx) {
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);

    const padX = Math.round(widthPx * 0.075);
    let y = Math.round(heightPx * 0.065);

    ctx.fillStyle = '#1e293b';
    ctx.font = `700 ${Math.round(widthPx * 0.032)}px 'Lato', sans-serif`;
    ctx.fillText('Ziehungsliste (Call Sheet)', padX, y);
    y += Math.round(widthPx * 0.026);

    ctx.fillStyle = '#64748b';
    ctx.font = `400 ${Math.round(widthPx * 0.016)}px 'Lato', sans-serif`;
    const cleanTitle = String(title || 'Bingo').replace(/\s+/g, ' ').trim();
    ctx.fillText(`${cleanTitle}  ·  ${items.length} Begriffe`, padX, y);
    y += Math.round(widthPx * 0.016);

    ctx.strokeStyle = '#c01525';
    ctx.lineWidth = Math.max(3, Math.round(widthPx * 0.0025));
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(widthPx - padX, y);
    ctx.stroke();

    y += Math.round(widthPx * 0.032);
    const colGap = Math.round(widthPx * 0.04);
    const colW = (widthPx - padX * 2 - colGap) / 2;
    const fontSize = Math.round(widthPx * 0.016);
    const lineH = Math.round(fontSize * 1.38);
    ctx.font = `400 ${fontSize}px 'Lato', sans-serif`;

    const maxBottom = heightPx - Math.round(heightPx * 0.06);
    let col = 0;
    let curY = y;
    let consumed = 0;

    function wrapLines(text, maxW) {
      const words = String(text || '').split(/\s+/);
      const lines = [];
      let cur = '';
      for (const w of words) {
        const test = cur ? cur + ' ' + w : w;
        if (ctx.measureText(test).width <= maxW || !cur) {
          cur = test;
        } else {
          lines.push(cur);
          cur = w;
        }
      }
      if (cur) lines.push(cur);
      return lines;
    }

    for (let i = startIndex; i < items.length; i++) {
      const numLabel = `${i + 1}.`;
      const boxSize = Math.round(fontSize * 0.95);
      const textOffset = boxSize + Math.round(fontSize * 2.1);
      const lines = wrapLines(items[i], colW - textOffset);
      const itemH = lines.length * lineH + Math.round(fontSize * 0.75);

      if (curY + itemH > maxBottom) {
        if (col === 0) {
          col = 1;
          curY = y;
        } else {
          break;
        }
      }

      const x = padX + col * (colW + colGap);
      // Checkbox
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = Math.max(1.5, widthPx * 0.0012);
      ctx.strokeRect(x, curY - boxSize + 3, boxSize, boxSize);

      // Number
      ctx.fillStyle = '#94a3b8';
      ctx.font = `700 ${fontSize}px 'Lato', sans-serif`;
      ctx.fillText(numLabel, x + boxSize + Math.round(fontSize * 0.45), curY);

      // Text lines
      ctx.fillStyle = '#1f2937';
      ctx.font = `400 ${fontSize}px 'Lato', sans-serif`;
      lines.forEach((ln, li) => {
        ctx.fillText(ln, x + textOffset, curY + li * lineH);
      });

      const sepY = curY + (lines.length - 1) * lineH + Math.round(fontSize * 0.45);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1, widthPx * 0.0008);
      ctx.beginPath();
      ctx.moveTo(x, sepY);
      ctx.lineTo(x + colW, sepY);
      ctx.stroke();

      curY += itemH;
      consumed++;
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    const binStr = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return { bytes, consumed };
  }

  function bytesToBase64(uint8) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < uint8.length; i += chunk) {
      binary += String.fromCharCode.apply(null, uint8.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  /**
   * Build a crisp multi-page PDF via pdf-lib and ask Go host to show native Windows Save dialog.
   */
  async function exportPdf(payload) {
    if (!window.PDFLib) {
      return { ok: false, error: 'PDF-Bibliothek konnte nicht geladen werden.' };
    }
    const {
      cardSvgs = [],
      cardsPerPage = 1,
      paperSize = 'A4',
      showCutLines = false,
      includeCallSheet = false,
      callSheet = [],
      title = 'Bingo'
    } = payload || {};

    const mmToPt = (mm) => (mm * 72) / 25.4;
    const sampleLayout = window.BingoEngine.computePrintPageLayout(cardsPerPage, cardsPerPage, paperSize, showCutLines);
    const baseW = paperSize === 'Letter' ? 612 : mmToPt(210);
    const baseH = paperSize === 'Letter' ? 792 : mmToPt(297);
    const pageW = mmToPt(sampleLayout.pageW);
    const pageH = mmToPt(sampleLayout.pageH);

    // Crisp 300-DPI resolution scaled cleanly by page layout
    const renderW = cardsPerPage === 1 ? 2400 : cardsPerPage === 2 ? 1800 : 1400;
    const renderH = Math.round((renderW * 960) / 800);

    const pdfDoc = await window.PDFLib.PDFDocument.create();
    const { rgb } = window.PDFLib;

    // Pre-rasterize and embed each card as opaque high-quality JPEG (no alpha SMask -> smooth in Adobe Reader!)
    const embeddedImages = [];
    for (const svg of cardSvgs) {
      const jpgBytes = await svgToJpegBytes(svg, renderW, renderH, 0.94);
      embeddedImages.push(await pdfDoc.embedJpg(jpgBytes));
    }

    for (let i = 0; i < embeddedImages.length; i += cardsPerPage) {
      const chunk = embeddedImages.slice(i, i + cardsPerPage);
      const layout = window.BingoEngine.computePrintPageLayout(chunk.length, cardsPerPage, paperSize, showCutLines);
      const page = pdfDoc.addPage([pageW, pageH]);

      chunk.forEach((img, idx) => {
        const r = layout.rects[idx];
        const x = mmToPt(r.x);
        const w = mmToPt(r.w);
        const h = mmToPt(r.h);
        const y = pageH - mmToPt(r.y + r.h); // PDF Y origin is bottom-left
        page.drawImage(img, { x, y, width: w, height: h });
      });

      // Draw extended outer-edge crop marks (never crossing card artwork!)
      for (const l of layout.cropLines) {
        page.drawLine({
          start: { x: mmToPt(l.x1), y: pageH - mmToPt(l.y1) },
          end: { x: mmToPt(l.x2), y: pageH - mmToPt(l.y2) },
          thickness: 0.55,
          color: rgb(0.38, 0.43, 0.5)
        });
      }
    }

    if (includeCallSheet && callSheet.length > 0) {
      let cursor = 0;
      const csW = 1654;
      const csH = Math.round((csW * baseH) / baseW);
      while (cursor < callSheet.length) {
        const res = await renderCallSheetPagePng(title, callSheet, cursor, csW, csH);
        if (res.consumed <= 0) break;
        const csImg = await pdfDoc.embedJpg(res.bytes);
        const csPage = pdfDoc.addPage([baseW, baseH]);
        csPage.drawImage(csImg, { x: 0, y: 0, width: baseW, height: baseH });
        cursor += res.consumed;
      }
    }

    const pdfBytes = await pdfDoc.save();
    return postJson('/api/export/pdf-bytes', {
      title,
      base64: bytesToBase64(pdfBytes)
    });
  }

  /**
   * Native vector printing via Chromium/WebView2 window.print() using dedicated @media print container.
   */
  async function printCards(payload) {
    const {
      cardSvgs = [],
      cardsPerPage = 1,
      paperSize = 'A4',
      showCutLines = false,
      includeCallSheet = false,
      callSheet = [],
      title = 'Bingo'
    } = payload || {};

    let styleEl = document.getElementById('dynamicPrintPageStyle');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamicPrintPageStyle';
      document.head.appendChild(styleEl);
    }

    const isLetter = paperSize === 'Letter';
    const isTwoUp = cardsPerPage === 2;
    const pageSizeCss = isTwoUp
      ? (isLetter ? 'letter landscape' : 'A4 landscape')
      : (isLetter ? 'letter portrait' : 'A4 portrait');
    const pageW = isTwoUp ? (isLetter ? '279.4mm' : '297mm') : (isLetter ? '215.9mm' : '210mm');
    const pageH = isTwoUp ? (isLetter ? '215.9mm' : '210mm') : (isLetter ? '279.4mm' : '297mm');

    styleEl.textContent = `@media print { @page { size: ${pageSizeCss}; margin: 0; } .print-sheet-page { width: ${pageW}; height: ${pageH}; } }`;

    let host = document.getElementById('printSheetHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'printSheetHost';
      document.body.appendChild(host);
    }

    const pagesHtml = [];
    for (let i = 0; i < cardSvgs.length; i += cardsPerPage) {
      const chunk = cardSvgs.slice(i, i + cardsPerPage);
      const layout = window.BingoEngine.computePrintPageLayout(chunk.length, cardsPerPage, paperSize, showCutLines);
      const slots = chunk
        .map((svg, idx) => {
          const r = layout.rects[idx];
          return `<div class="print-sheet-slot-abs" style="left:${r.x.toFixed(3)}mm;top:${r.y.toFixed(3)}mm;width:${r.w.toFixed(3)}mm;height:${r.h.toFixed(3)}mm;">${svg}</div>`;
        })
        .join('');
      const marksSvg =
        layout.cropLines.length > 0
          ? `<svg class="print-crop-marks" viewBox="0 0 ${layout.pageW} ${layout.pageH}" width="${layout.pageW}mm" height="${layout.pageH}mm">${layout.cropLines
              .map(
                (l) =>
                  `<line x1="${l.x1.toFixed(3)}" y1="${l.y1.toFixed(3)}" x2="${l.x2.toFixed(3)}" y2="${l.y2.toFixed(3)}" stroke="#64748b" stroke-width="0.22"/>`
              )
              .join('')}</svg>`
          : '';
      pagesHtml.push(`<section class="print-sheet-page">${slots}${marksSvg}</section>`);
    }

    if (includeCallSheet && callSheet.length > 0) {
      const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const rows = callSheet
        .map((t, idx) => `<div class="pcs-item"><span class="pcs-box"></span><span class="pcs-num">${idx + 1}.</span><span>${esc(t)}</span></div>`)
        .join('');
      pagesHtml.push(`
        <section class="print-sheet-page pcs-page">
          <div class="pcs-head"><h1>Ziehungsliste (Call Sheet)</h1><p>${esc(title.replace(/\n/g, ' '))}</p></div>
          <div class="pcs-grid">${rows}</div>
        </section>
      `);
    }

    host.innerHTML = pagesHtml.join('');

    await new Promise((r) => setTimeout(r, 120));
    window.print();
    return { ok: true };
  }

  window.bingoApi = {
    listDesigns: () => getJson('/api/designs'),
    openDesignsFolder: () => postJson('/api/designs/open-folder'),
    pickDesignImage: () => postJson('/api/designs/pick-image'),
    saveDesign: (design, sourceImagePath) => postJson('/api/designs/save', { design, sourceImagePath }),
    deleteDesign: (designId) => postJson('/api/designs/delete', { designId }),
    getEmbeddedFontsCss,
    exportPdf,
    printCards,
    exportPngSingle: (payload) => postJson('/api/export/png-single', payload),
    exportPngBatch: (payload) => postJson('/api/export/png-batch', payload),
    openFile: (targetPath) => postJson('/api/open-file', { targetPath }),
    saveProject: (projectData) => postJson('/api/project/save', projectData),
    loadProject: () => postJson('/api/project/load'),
    importItemsTxt: () => postJson('/api/items/import-txt')
  };
})();

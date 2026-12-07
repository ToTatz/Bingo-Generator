/**
 * Main Renderer Application Controller
 * Manages state, live SVG preview, card navigation, design gallery,
 * Call Sheet interaction, 300-DPI PNG rendering, PDF/Print export, and project persistence.
 */
(function () {
  'use strict';

  const Engine = window.BingoEngine;
  const Renderer = window.BingoCardRenderer;

  // Fallback embedded design if launched outside Electron (e.g., standalone browser preview)
  const FALLBACK_UGLY_CHRISTMAS = {
    id: 'ugly-christmas',
    name: 'Ugly Christmas Sweater',
    description: 'Festliches Weihnachtsrot mit weißen Silhouetten und goldenem Band.',
    builtin: true,
    background: {
      color: '#c01525',
      pattern: 'christmas-silhouettes',
      patternColor: '#ffffff',
      patternOpacity: 0.94
    },
    banner: {
      style: 'ribbon-3d',
      fill: '#d49b46',
      fillEnd: '#bc802d',
      tailFill: '#a96e23',
      borderColor: '#7f4d14',
      decoration: 'holly-left'
    },
    title: {
      font: 'bree',
      fontWeight: '400',
      color: '#334b19',
      colorEnd: '#21330f',
      strokeColor: '#eed796',
      strokeWidth: 2.4,
      shadow: true,
      shadowColor: '#4a2c06',
      shadowOpacity: 0.24,
      letterSpacing: '0.3px'
    },
    grid: {
      borderColor: '#5a7a75',
      borderWidth: 3.5,
      innerBorderWidth: 2.4,
      borderRadius: 0,
      shadow: true,
      columnHeaderBg: '#d79e49',
      columnHeaderColor: '#334712'
    },
    cell: {
      background: '#ffffff',
      textColor: '#333333',
      font: 'rounded',
      fontWeight: '400'
    },
    freeSpace: {
      background: '#fdf6e3',
      textColor: '#334712',
      starColor: '#d79e49',
      showStar: true
    },
    footer: {
      color: '#ffffff',
      strokeColor: 'rgba(70, 8, 14, 0.72)'
    }
  };

  const state = {
    designs: [FALLBACK_UGLY_CHRISTMAS],
    designsDir: '',
    designId: 'ugly-christmas',
    title: Engine.DEFAULT_TITLE,
    titleFontOverride: 'theme',
    titleSize: 'auto',
    cellFontOverride: 'theme',
    showColumnHeaders: false,
    columnHeadersText: '',
    footerText: '',
    showCardNumber: false,
    rawItems: Engine.DEFAULT_UGLY_CHRISTMAS_ITEMS.join('\n'),
    gridSize: '4',
    cardCount: 16,
    includeFreeSpace: false,
    freeSpaceText: 'FREI',
    sameFontSize: false,
    allOnOneLine: false,
    humanBingo: true,
    humanBingoLine: false,
    dontRandomize: false,
    seed: Engine.createRandomSeed(),
    cardsPerPage: 1,
    paperSize: 'A4',
    showCutLines: true,
    includeCallSheet: false,
    viewMode: 'single', // 'single' | 'grid' | 'callsheet'
    currentCardIdx: 0,
    zoom: 100,
    calledItems: new Set(),
    generated: null,
    uniformFontSize: null
  };

  const dom = {
    designGrid: document.getElementById('designGrid'),
    designsDirHint: document.getElementById('designsDirHint'),
    btnReloadDesigns: document.getElementById('btnReloadDesigns'),
    btnOpenDesignsDir: document.getElementById('btnOpenDesignsDir'),
    btnNewDesign: document.getElementById('btnNewDesign'),

    titlePresetSelect: document.getElementById('titlePresetSelect'),
    inputTitle: document.getElementById('inputTitle'),
    selectTitleFont: document.getElementById('selectTitleFont'),
    selectTitleSize: document.getElementById('selectTitleSize'),
    chkColumnHeaders: document.getElementById('chkColumnHeaders'),
    columnHeadersBox: document.getElementById('columnHeadersBox'),
    inputColumnHeaders: document.getElementById('inputColumnHeaders'),
    inputFooter: document.getElementById('inputFooter'),
    chkCardNumber: document.getElementById('chkCardNumber'),

    inputItems: document.getElementById('inputItems'),
    itemsCountBadge: document.getElementById('itemsCountBadge'),
    itemsNeededText: document.getElementById('itemsNeededText'),
    itemsWarning: document.getElementById('itemsWarning'),
    btnImportTxt: document.getElementById('btnImportTxt'),
    btnLoadDefaultItems: document.getElementById('btnLoadDefaultItems'),
    btnClearItems: document.getElementById('btnClearItems'),

    gridSizeGroup: document.getElementById('gridSizeGroup'),
    inputCardCount: document.getElementById('inputCardCount'),
    chkFreeSpace: document.getElementById('chkFreeSpace'),
    freeSpaceBox: document.getElementById('freeSpaceBox'),
    inputFreeSpaceText: document.getElementById('inputFreeSpaceText'),
    evenFreeSpaceNote: document.getElementById('evenFreeSpaceNote'),
    chkSameFontSize: document.getElementById('chkSameFontSize'),
    chkAllOnOneLine: document.getElementById('chkAllOnOneLine'),
    chkHumanBingo: document.getElementById('chkHumanBingo'),
    humanBingoSub: document.getElementById('humanBingoSub'),
    chkHumanBingoLine: document.getElementById('chkHumanBingoLine'),
    chkDontRandomize: document.getElementById('chkDontRandomize'),
    selectCellFont: document.getElementById('selectCellFont'),
    uniqueBadge: document.getElementById('uniqueBadge'),

    selectCardsPerPage: document.getElementById('selectCardsPerPage'),
    selectPaperSize: document.getElementById('selectPaperSize'),
    chkCutLines: document.getElementById('chkCutLines'),
    chkIncludeCallSheet: document.getElementById('chkIncludeCallSheet'),

    btnShuffle: document.getElementById('btnShuffle'),
    btnExportPdf: document.getElementById('btnExportPdf'),
    btnPrint: document.getElementById('btnPrint'),
    btnExportPngSingle: document.getElementById('btnExportPngSingle'),
    btnExportPngAll: document.getElementById('btnExportPngAll'),
    btnSaveProject: document.getElementById('btnSaveProject'),
    btnLoadProject: document.getElementById('btnLoadProject'),

    tabCardCount: document.getElementById('tabCardCount'),
    singleControls: document.getElementById('singleControls'),
    btnPrevCard: document.getElementById('btnPrevCard'),
    btnNextCard: document.getElementById('btnNextCard'),
    pagerText: document.getElementById('pagerText'),
    zoomRange: document.getElementById('zoomRange'),
    zoomLabel: document.getElementById('zoomLabel'),

    viewSingle: document.getElementById('viewSingle'),
    singleCardFrame: document.getElementById('singleCardFrame'),
    viewGrid: document.getElementById('viewGrid'),
    cardsOverviewGrid: document.getElementById('cardsOverviewGrid'),
    viewCallSheet: document.getElementById('viewCallSheet'),
    callSheetList: document.getElementById('callSheetList'),
    btnResetCallSheet: document.getElementById('btnResetCallSheet'),

    toast: document.getElementById('toast')
  };

  let toastTimer = null;
  let embeddedFontsCssCache = null;

  function populateFontSelect(selectEl) {
    const groupsHtml = Renderer.FONT_GROUPS.map(
      (g) =>
        `<optgroup label="${g.group}">${g.fonts
          .map((f) => `<option value="${f.id}">${f.label}</option>`)
          .join('')}</optgroup>`
    ).join('');
    selectEl.innerHTML = `<option value="theme">Design-Standard</option>${groupsHtml}`;
  }

  async function ensureFontReady(fontKey) {
    if (!document.fonts || !document.fonts.load) return;
    const preset = Renderer.FONT_PRESETS[fontKey];
    if (!preset) return;
    const primary = preset.family.split(',')[0].trim();
    try {
      await Promise.all([
        document.fonts.load(`400 18px ${primary}`),
        document.fonts.load(`700 24px ${primary}`)
      ]);
      Renderer.clearMeasureCache();
    } catch (_) {}
  }

  function showToast(message, actionLabel, onAction) {
    if (toastTimer) clearTimeout(toastTimer);
    dom.toast.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = message;
    dom.toast.appendChild(span);
    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => {
        onAction();
        dom.toast.classList.add('hidden');
      });
      dom.toast.appendChild(btn);
    }
    dom.toast.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, actionLabel ? 7000 : 3200);
  }

  function getActiveDesign() {
    return state.designs.find((d) => d.id === state.designId) || state.designs[0] || FALLBACK_UGLY_CHRISTMAS;
  }

  function getRenderOptions() {
    return {
      title: state.title,
      titleFontOverride: state.titleFontOverride,
      titleSize: state.titleSize,
      cellFontOverride: state.cellFontOverride,
      showColumnHeaders: state.showColumnHeaders,
      columnHeadersText: state.columnHeadersText,
      footerText: state.footerText,
      showCardNumber: state.showCardNumber,
      sameFontSize: state.sameFontSize,
      allOnOneLine: state.allOnOneLine,
      humanBingo: state.humanBingo,
      humanBingoLine: state.humanBingoLine
    };
  }

  function syncControlsFromState() {
    dom.inputTitle.value = state.title;
    dom.selectTitleFont.value = state.titleFontOverride;
    dom.selectTitleSize.value = state.titleSize;
    dom.chkColumnHeaders.checked = state.showColumnHeaders;
    dom.columnHeadersBox.classList.toggle('hidden', !state.showColumnHeaders);
    dom.inputColumnHeaders.value = state.columnHeadersText;
    dom.inputFooter.value = state.footerText;
    dom.chkCardNumber.checked = state.showCardNumber;

    dom.inputItems.value = state.rawItems;
    dom.inputCardCount.value = state.cardCount;

    dom.gridSizeGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.grid === String(state.gridSize));
    });

    document.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.count) === Number(state.cardCount));
    });

    dom.chkFreeSpace.checked = state.includeFreeSpace;
    dom.freeSpaceBox.classList.toggle('hidden', !state.includeFreeSpace);
    dom.inputFreeSpaceText.value = state.freeSpaceText;

    dom.chkSameFontSize.checked = state.sameFontSize;
    dom.chkAllOnOneLine.checked = state.allOnOneLine;
    dom.chkHumanBingo.checked = state.humanBingo;
    dom.humanBingoSub.classList.toggle('hidden', !state.humanBingo);
    dom.chkHumanBingoLine.checked = state.humanBingoLine;
    dom.chkDontRandomize.checked = state.dontRandomize;
    dom.btnShuffle.disabled = state.dontRandomize;

    dom.selectCellFont.value = state.cellFontOverride;
    dom.selectCardsPerPage.value = String(state.cardsPerPage);
    dom.selectPaperSize.value = state.paperSize;
    dom.chkCutLines.checked = state.showCutLines;
    dom.chkIncludeCallSheet.checked = state.includeCallSheet;
  }

  function renderDesignGallery() {
    dom.designGrid.innerHTML = '';
    for (const d of state.designs) {
      const tile = document.createElement('div');
      tile.className = 'design-tile' + (d.id === state.designId ? ' active' : '');
      tile.setAttribute('role', 'radio');
      tile.setAttribute('aria-checked', String(d.id === state.designId));
      tile.title = d.description || d.name;

      const bgColor = (d.background && d.background.color) || '#c01525';
      const bgEnd = d.background && d.background.gradientEnd;
      const bgStyle = bgEnd ? `linear-gradient(180deg, ${bgColor}, ${bgEnd})` : bgColor;
      const bannerColor = (d.banner && d.banner.fill) || '#d79e49';
      const borderColor = (d.grid && d.grid.borderColor) || '#5a7a75';

      tile.innerHTML = `
        <div class="design-swatch" style="background: ${bgStyle};">
          <div class="swatch-banner" style="background: ${bannerColor};"></div>
          <div class="swatch-grid" style="border-color: ${borderColor};">
            <span></span><span></span><span></span><span></span>
          </div>
        </div>
        <div class="design-info">
          <span class="design-name"></span>
          <span class="design-tag">${d.builtin ? 'Vorlage' : 'Eigenes Design'}</span>
        </div>
        <div class="design-tile-actions">
          <button type="button" class="tile-act-btn act-edit" title="${d.builtin ? 'Als neues Design duplizieren & anpassen' : 'Design bearbeiten'}">&#9998;</button>
          ${!d.builtin ? '<button type="button" class="tile-act-btn act-del" title="Design löschen">&times;</button>' : ''}
        </div>
      `;
      tile.querySelector('.design-name').textContent = d.name;

      tile.addEventListener('click', async (e) => {
        if (e.target.closest('.design-tile-actions')) return;
        state.designId = d.id;
        renderDesignGallery();
        await Promise.all([
          ensureFontReady(d.title && d.title.font),
          ensureFontReady(d.cell && d.cell.font)
        ]);
        renderActiveViews();
      });

      tile.querySelector('.act-edit').addEventListener('click', (e) => {
        e.stopPropagation();
        designEditor.open(d, d.builtin ? 'duplicate' : 'edit');
      });

      const delBtn = tile.querySelector('.act-del');
      if (delBtn) {
        delBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (!window.bingoApi) return;
          if (!confirm(`Design „${d.name}“ wirklich löschen?`)) return;
          const res = await window.bingoApi.deleteDesign(d.id);
          if (res && res.ok) {
            state.designs = res.designs.length ? res.designs : [FALLBACK_UGLY_CHRISTMAS];
            if (state.designId === d.id) state.designId = state.designs[0].id;
            renderDesignGallery();
            renderActiveViews();
            showToast(`Design „${d.name}“ gelöscht.`);
          }
        });
      }

      dom.designGrid.appendChild(tile);
    }
  }

  function regenerate(resetCallSheetChecks) {
    const result = Engine.generateCards({
      rawText: state.rawItems,
      cardCount: state.cardCount,
      gridSize: state.gridSize,
      includeFreeSpace: state.includeFreeSpace,
      freeSpaceText: state.freeSpaceText,
      dontRandomize: state.dontRandomize,
      seed: state.seed
    });

    state.generated = result;
    if (state.currentCardIdx >= result.cards.length) {
      state.currentCardIdx = Math.max(0, result.cards.length - 1);
    }
    if (resetCallSheetChecks) {
      state.calledItems.clear();
    }

    // Update counters & warnings
    dom.itemsCountBadge.textContent = `${result.itemCount} ${result.itemCount === 1 ? 'Zeile' : 'Zeilen'}`;
    const insufficient = result.warnings.find((w) => w.type === 'insufficient-items');
    dom.itemsCountBadge.className = 'badge ' + (insufficient ? 'badge-warn' : 'badge-ok');
    dom.itemsNeededText.textContent = `Benötigt für ${result.size}×${result.size}: ${result.neededItems} Felder`;

    if (insufficient) {
      dom.itemsWarning.textContent = `Hinweis: Für ein vollständiges ${result.size}×${result.size}-Bingo fehlen noch ${insufficient.missing} ${insufficient.missing === 1 ? 'Begriff' : 'Begriffe'} (verbleibende Felder bleiben leer).`;
      dom.itemsWarning.classList.remove('hidden');
    } else {
      dom.itemsWarning.classList.add('hidden');
    }

    dom.evenFreeSpaceNote.classList.toggle(
      'hidden',
      !(state.includeFreeSpace && result.size % 2 === 0)
    );

    dom.uniqueBadge.textContent = state.dontRandomize
      ? 'Reihenfolge fixiert'
      : `${result.uniqueCount} eindeutige ${result.uniqueCount === 1 ? 'Karte' : 'Karten'}`;

    dom.tabCardCount.textContent = String(result.cards.length);
    renderActiveViews();
  }

  function renderActiveViews() {
    if (!state.generated) return;
    const design = getActiveDesign();
    const opts = getRenderOptions();
    const cards = state.generated.cards;

    // Precompute uniform font size once when Same Font Size is enabled
    state.uniformFontSize = state.sameFontSize
      ? Renderer.computeUniformFontSize(cards, design, opts)
      : null;

    // Update pager
    const total = cards.length;
    dom.pagerText.textContent = `Karte ${state.currentCardIdx + 1} von ${total}`;
    dom.btnPrevCard.disabled = state.currentCardIdx <= 0;
    dom.btnNextCard.disabled = state.currentCardIdx >= total - 1;

    if (state.viewMode === 'single') {
      const card = cards[state.currentCardIdx] || cards[0];
      dom.singleCardFrame.innerHTML = Renderer.renderCardSvg(card, design, opts, state.uniformFontSize);
      applyZoom();
    } else if (state.viewMode === 'grid') {
      renderOverviewGrid(cards, design, opts);
    } else if (state.viewMode === 'callsheet') {
      renderCallSheet();
    }
  }

  function applyZoom() {
    const baseWidth = 580;
    const px = Math.round((baseWidth * state.zoom) / 100);
    dom.singleCardFrame.style.width = `${px}px`;
    dom.zoomLabel.textContent = `${state.zoom}%`;
  }

  function renderOverviewGrid(cards, design, opts) {
    dom.cardsOverviewGrid.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const item = document.createElement('div');
      item.className = 'overview-item' + (i === state.currentCardIdx ? ' active' : '');
      item.innerHTML = `
        <div class="overview-card-box">${Renderer.renderCardSvg(card, design, opts, state.uniformFontSize)}</div>
        <div class="overview-caption">Karte #${card.index}</div>
      `;
      item.addEventListener('click', () => {
        state.currentCardIdx = i;
        setViewMode('single');
      });
      frag.appendChild(item);
    }
    dom.cardsOverviewGrid.appendChild(frag);
  }

  function renderCallSheet() {
    const list = (state.generated && state.generated.callSheet) || [];
    dom.callSheetList.innerHTML = '';
    if (list.length === 0) {
      dom.callSheetList.innerHTML = '<li class="muted">Keine Begriffe vorhanden.</li>';
      return;
    }
    const frag = document.createDocumentFragment();
    list.forEach((text, idx) => {
      const li = document.createElement('li');
      li.className = 'callsheet-item' + (state.calledItems.has(idx) ? ' called' : '');
      li.innerHTML = `<span class="callsheet-num">${idx + 1}</span><span class="callsheet-txt"></span>`;
      li.querySelector('.callsheet-txt').textContent = text;
      li.addEventListener('click', () => {
        if (state.calledItems.has(idx)) state.calledItems.delete(idx);
        else state.calledItems.add(idx);
        li.classList.toggle('called');
      });
      frag.appendChild(li);
    });
    dom.callSheetList.appendChild(frag);
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === mode);
    });
    dom.singleControls.classList.toggle('hidden', mode !== 'single');
    dom.viewSingle.classList.toggle('hidden', mode !== 'single');
    dom.viewGrid.classList.toggle('hidden', mode !== 'grid');
    dom.viewCallSheet.classList.toggle('hidden', mode !== 'callsheet');
    renderActiveViews();
  }

  function buildAllCardSvgs() {
    const design = getActiveDesign();
    const opts = getRenderOptions();
    const cards = state.generated.cards;
    const uniform = state.sameFontSize ? Renderer.computeUniformFontSize(cards, design, opts) : null;
    return cards.map((card) => Renderer.renderCardSvg(card, design, opts, uniform));
  }

  /**
   * Rasterize an SVG card to a crisp 300-DPI PNG Data URL (2400 x 2880 px)
   * with embedded @font-face rules so custom fonts render identically to the preview.
   */
  async function svgToHighResPngDataUrl(svgMarkup, widthPx, heightPx) {
    if (!embeddedFontsCssCache && window.bingoApi) {
      embeddedFontsCssCache = await window.bingoApi.getEmbeddedFontsCss();
    }
    const styleBlock = embeddedFontsCssCache
      ? `<style type="text/css"><![CDATA[\n${embeddedFontsCssCache}\n]]></style>`
      : '';
    const enrichedSvg = svgMarkup
      .replace(/width="100%"\s+height="100%"/, `width="${widthPx}" height="${heightPx}"`)
      .replace('<defs>', `<defs>${styleBlock}`);

    const blob = new Blob([enrichedSvg], { type: 'image/svg+xml;charset=utf-8' });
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
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, widthPx, heightPx);
      ctx.drawImage(img, 0, 0, widthPx, heightPx);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // --- Design Editor ---
  const designEditor = window.createDesignEditor({
    getSampleCard: () =>
      (state.generated && state.generated.cards[state.currentCardIdx]) || {
        index: 1,
        size: 4,
        cells: Engine.DEFAULT_UGLY_CHRISTMAS_ITEMS.slice(0, 16).map((t) => ({ text: t, isFree: false }))
      },
    getSampleOptions: () => getRenderOptions(),
    onSaved: (res) => {
      state.designs = res.designs;
      state.designId = res.id;
      if (res.designsDir) {
        state.designsDir = res.designsDir;
        dom.designsDirHint.innerHTML = '';
        dom.designsDirHint.appendChild(document.createTextNode('Eigene Designs werden gespeichert in: '));
        const code = document.createElement('code');
        code.textContent = state.designsDir;
        dom.designsDirHint.appendChild(code);
      }
      renderDesignGallery();
      renderActiveViews();
      showToast(
        'Design gespeichert und direkt aktiviert!',
        'Ordner öffnen',
        () => window.bingoApi && window.bingoApi.openDesignsFolder()
      );
    }
  });

  // --- Event Listeners ---
  let inputDebounce = null;
  function scheduleRegenerate(resetCalls) {
    if (inputDebounce) clearTimeout(inputDebounce);
    inputDebounce = setTimeout(() => regenerate(Boolean(resetCalls)), 60);
  }

  dom.titlePresetSelect.addEventListener('change', () => {
    if (dom.titlePresetSelect.value) {
      state.title = dom.titlePresetSelect.value;
      dom.inputTitle.value = state.title;
      dom.titlePresetSelect.value = '';
      renderActiveViews();
    }
  });

  dom.inputTitle.addEventListener('input', () => {
    state.title = dom.inputTitle.value;
    renderActiveViews();
  });

  dom.selectTitleFont.addEventListener('change', async () => {
    state.titleFontOverride = dom.selectTitleFont.value;
    await ensureFontReady(state.titleFontOverride);
    renderActiveViews();
  });

  dom.selectTitleSize.addEventListener('change', () => {
    state.titleSize = dom.selectTitleSize.value;
    renderActiveViews();
  });

  dom.chkColumnHeaders.addEventListener('change', () => {
    state.showColumnHeaders = dom.chkColumnHeaders.checked;
    dom.columnHeadersBox.classList.toggle('hidden', !state.showColumnHeaders);
    renderActiveViews();
  });

  dom.inputColumnHeaders.addEventListener('input', () => {
    state.columnHeadersText = dom.inputColumnHeaders.value;
    renderActiveViews();
  });

  dom.inputFooter.addEventListener('input', () => {
    state.footerText = dom.inputFooter.value;
    renderActiveViews();
  });

  dom.chkCardNumber.addEventListener('change', () => {
    state.showCardNumber = dom.chkCardNumber.checked;
    renderActiveViews();
  });

  dom.inputItems.addEventListener('input', () => {
    state.rawItems = dom.inputItems.value;
    scheduleRegenerate(true);
  });

  dom.btnClearItems.addEventListener('click', () => {
    state.rawItems = '';
    dom.inputItems.value = '';
    regenerate(true);
    dom.inputItems.focus();
  });

  dom.btnLoadDefaultItems.addEventListener('click', () => {
    state.rawItems = Engine.DEFAULT_UGLY_CHRISTMAS_ITEMS.join('\n');
    state.title = Engine.DEFAULT_TITLE;
    state.gridSize = '4';
    state.humanBingo = true;
    syncControlsFromState();
    regenerate(true);
    showToast('Ugly Christmas Sweater Beispielfragen geladen.');
  });

  dom.btnImportTxt.addEventListener('click', async () => {
    if (!window.bingoApi) return;
    const res = await window.bingoApi.importItemsTxt();
    if (res && res.ok) {
      state.rawItems = res.text;
      dom.inputItems.value = res.text;
      regenerate(true);
      showToast('Fragen erfolgreich importiert.');
    }
  });

  dom.gridSizeGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.gridSize = btn.dataset.grid;
    syncControlsFromState();
    regenerate(false);
  });

  dom.inputCardCount.addEventListener('input', () => {
    const val = Math.max(1, Math.min(200, parseInt(dom.inputCardCount.value, 10) || 1));
    state.cardCount = val;
    document.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.count) === val);
    });
    scheduleRegenerate(false);
  });

  document.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cardCount = Number(btn.dataset.count);
      syncControlsFromState();
      regenerate(false);
    });
  });

  dom.chkFreeSpace.addEventListener('change', () => {
    state.includeFreeSpace = dom.chkFreeSpace.checked;
    dom.freeSpaceBox.classList.toggle('hidden', !state.includeFreeSpace);
    regenerate(false);
  });

  dom.inputFreeSpaceText.addEventListener('input', () => {
    state.freeSpaceText = dom.inputFreeSpaceText.value;
    scheduleRegenerate(false);
  });

  dom.chkSameFontSize.addEventListener('change', () => {
    state.sameFontSize = dom.chkSameFontSize.checked;
    renderActiveViews();
  });

  dom.chkAllOnOneLine.addEventListener('change', () => {
    state.allOnOneLine = dom.chkAllOnOneLine.checked;
    renderActiveViews();
  });

  dom.chkHumanBingo.addEventListener('change', () => {
    state.humanBingo = dom.chkHumanBingo.checked;
    dom.humanBingoSub.classList.toggle('hidden', !state.humanBingo);
    renderActiveViews();
  });

  dom.chkHumanBingoLine.addEventListener('change', () => {
    state.humanBingoLine = dom.chkHumanBingoLine.checked;
    renderActiveViews();
  });

  dom.chkDontRandomize.addEventListener('change', () => {
    state.dontRandomize = dom.chkDontRandomize.checked;
    dom.btnShuffle.disabled = state.dontRandomize;
    regenerate(false);
  });

  dom.selectCellFont.addEventListener('change', async () => {
    state.cellFontOverride = dom.selectCellFont.value;
    await ensureFontReady(state.cellFontOverride);
    renderActiveViews();
  });

  dom.selectCardsPerPage.addEventListener('change', () => {
    state.cardsPerPage = Number(dom.selectCardsPerPage.value);
  });

  dom.selectPaperSize.addEventListener('change', () => {
    state.paperSize = dom.selectPaperSize.value;
  });

  dom.chkCutLines.addEventListener('change', () => {
    state.showCutLines = dom.chkCutLines.checked;
  });

  dom.chkIncludeCallSheet.addEventListener('change', () => {
    state.includeCallSheet = dom.chkIncludeCallSheet.checked;
  });

  // Shuffle button
  dom.btnShuffle.addEventListener('click', () => {
    if (state.dontRandomize) return;
    state.seed = Engine.createRandomSeed();
    regenerate(true);
    showToast('Karten neu gemischt!');
  });

  // View tabs & pager
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => setViewMode(btn.dataset.view));
  });

  dom.btnPrevCard.addEventListener('click', () => {
    if (state.currentCardIdx > 0) {
      state.currentCardIdx -= 1;
      renderActiveViews();
    }
  });

  dom.btnNextCard.addEventListener('click', () => {
    if (state.generated && state.currentCardIdx < state.generated.cards.length - 1) {
      state.currentCardIdx += 1;
      renderActiveViews();
    }
  });

  dom.zoomRange.addEventListener('input', () => {
    state.zoom = Number(dom.zoomRange.value);
    applyZoom();
  });

  dom.btnResetCallSheet.addEventListener('click', () => {
    state.calledItems.clear();
    renderCallSheet();
  });

  // Design actions
  async function loadDesignsFromDisk(notify) {
    if (!window.bingoApi) return;
    const res = await window.bingoApi.listDesigns();
    if (res && Array.isArray(res.designs) && res.designs.length > 0) {
      state.designs = res.designs;
      state.designsDir = res.designsDir || '';
      if (!state.designs.some((d) => d.id === state.designId)) {
        state.designId = state.designs[0].id;
      }
      if (state.designsDir) {
        dom.designsDirHint.innerHTML = '';
        dom.designsDirHint.appendChild(document.createTextNode('Eigene Designs werden gespeichert in: '));
        const code = document.createElement('code');
        code.textContent = state.designsDir;
        dom.designsDirHint.appendChild(code);
        dom.designsDirHint.title = state.designsDir;
      }
      renderDesignGallery();
      renderActiveViews();
      if (notify) showToast(`${state.designs.length} Designs geladen.`);
    }
  }

  dom.btnReloadDesigns.addEventListener('click', () => loadDesignsFromDisk(true));
  dom.btnOpenDesignsDir.addEventListener('click', async () => {
    if (window.bingoApi) await window.bingoApi.openDesignsFolder();
  });
  dom.btnNewDesign.addEventListener('click', () => {
    designEditor.open(getActiveDesign(), 'new');
  });

  // Export PDF
  dom.btnExportPdf.addEventListener('click', async () => {
    if (!window.bingoApi || !state.generated) return;
    dom.btnExportPdf.disabled = true;
    const prevText = dom.btnExportPdf.innerHTML;
    dom.btnExportPdf.textContent = 'PDF wird erstellt…';
    try {
      const cardSvgs = buildAllCardSvgs();
      const res = await window.bingoApi.exportPdf({
        cardSvgs,
        cardsPerPage: state.cardsPerPage,
        paperSize: state.paperSize,
        showCutLines: state.showCutLines,
        includeCallSheet: state.includeCallSheet,
        callSheet: state.generated.callSheet,
        title: state.title
      });
      if (res && res.ok) {
        showToast(
          `PDF mit ${cardSvgs.length} Karten gespeichert!`,
          'PDF öffnen',
          () => window.bingoApi.openFile(res.filePath)
        );
      } else if (res && res.error) {
        showToast('PDF-Fehler: ' + res.error);
      }
    } finally {
      dom.btnExportPdf.disabled = false;
      dom.btnExportPdf.innerHTML = prevText;
    }
  });

  // Direct Print
  dom.btnPrint.addEventListener('click', async () => {
    if (!window.bingoApi || !state.generated) return;
    dom.btnPrint.disabled = true;
    try {
      const cardSvgs = buildAllCardSvgs();
      const res = await window.bingoApi.printCards({
        cardSvgs,
        cardsPerPage: state.cardsPerPage,
        paperSize: state.paperSize,
        showCutLines: state.showCutLines,
        includeCallSheet: state.includeCallSheet,
        callSheet: state.generated.callSheet,
        title: state.title
      });
      if (res && res.ok) {
        showToast('Druckauftrag wurde gesendet.');
      }
    } finally {
      dom.btnPrint.disabled = false;
    }
  });

  // Export Single PNG (300 DPI: 2400 x 2880 px)
  dom.btnExportPngSingle.addEventListener('click', async () => {
    if (!window.bingoApi || !state.generated) return;
    dom.btnExportPngSingle.disabled = true;
    try {
      const design = getActiveDesign();
      const opts = getRenderOptions();
      const card = state.generated.cards[state.currentCardIdx] || state.generated.cards[0];
      const svg = Renderer.renderCardSvg(card, design, opts, state.uniformFontSize);
      const dataUrl = await svgToHighResPngDataUrl(svg, 2400, 2880);
      const res = await window.bingoApi.exportPngSingle({
        dataUrl,
        defaultName: `bingo-karte-${String(card.index).padStart(2, '0')}.png`
      });
      if (res && res.ok) {
        showToast('PNG (300 DPI) gespeichert!', 'Öffnen', () => window.bingoApi.openFile(res.filePath));
      }
    } catch (err) {
      showToast('PNG-Export fehlgeschlagen: ' + err.message);
    } finally {
      dom.btnExportPngSingle.disabled = false;
    }
  });

  // Export All PNGs
  dom.btnExportPngAll.addEventListener('click', async () => {
    if (!window.bingoApi || !state.generated) return;
    dom.btnExportPngAll.disabled = true;
    const prevText = dom.btnExportPngAll.textContent;
    dom.btnExportPngAll.textContent = 'Exportiere…';
    try {
      const svgs = buildAllCardSvgs();
      const files = [];
      for (let i = 0; i < svgs.length; i++) {
        dom.btnExportPngAll.textContent = `${i + 1}/${svgs.length}…`;
        const dataUrl = await svgToHighResPngDataUrl(svgs[i], 2000, 2400);
        files.push({
          name: `bingo-karte-${String(i + 1).padStart(2, '0')}.png`,
          dataUrl
        });
      }
      const res = await window.bingoApi.exportPngBatch({ files });
      if (res && res.ok) {
        showToast(
          `${res.count} PNG-Karten gespeichert!`,
          'Ordner öffnen',
          () => window.bingoApi.openFile(res.targetDir)
        );
      }
    } catch (err) {
      showToast('Batch-PNG-Export fehlgeschlagen: ' + err.message);
    } finally {
      dom.btnExportPngAll.disabled = false;
      dom.btnExportPngAll.textContent = prevText;
    }
  });

  // Save / Load Project
  dom.btnSaveProject.addEventListener('click', async () => {
    if (!window.bingoApi) return;
    const payload = {
      version: 1,
      designId: state.designId,
      title: state.title,
      titleFontOverride: state.titleFontOverride,
      titleSize: state.titleSize,
      cellFontOverride: state.cellFontOverride,
      showColumnHeaders: state.showColumnHeaders,
      columnHeadersText: state.columnHeadersText,
      footerText: state.footerText,
      showCardNumber: state.showCardNumber,
      rawItems: state.rawItems,
      gridSize: state.gridSize,
      cardCount: state.cardCount,
      includeFreeSpace: state.includeFreeSpace,
      freeSpaceText: state.freeSpaceText,
      sameFontSize: state.sameFontSize,
      allOnOneLine: state.allOnOneLine,
      humanBingo: state.humanBingo,
      humanBingoLine: state.humanBingoLine,
      dontRandomize: state.dontRandomize,
      seed: state.seed,
      cardsPerPage: state.cardsPerPage,
      paperSize: state.paperSize,
      showCutLines: state.showCutLines,
      includeCallSheet: state.includeCallSheet
    };
    const res = await window.bingoApi.saveProject(payload);
    if (res && res.ok) {
      showToast('Projekt gespeichert!');
    }
  });

  dom.btnLoadProject.addEventListener('click', async () => {
    if (!window.bingoApi) return;
    const res = await window.bingoApi.loadProject();
    if (res && res.ok && res.data) {
      const d = res.data;
      const keys = [
        'designId', 'title', 'titleFontOverride', 'titleSize', 'cellFontOverride',
        'showColumnHeaders', 'columnHeadersText', 'footerText', 'showCardNumber',
        'rawItems', 'gridSize', 'cardCount', 'includeFreeSpace', 'freeSpaceText',
        'sameFontSize', 'allOnOneLine', 'humanBingo', 'humanBingoLine',
        'dontRandomize', 'seed', 'cardsPerPage', 'paperSize', 'showCutLines', 'includeCallSheet'
      ];
      for (const k of keys) {
        if (d[k] !== undefined) state[k] = d[k];
      }
      if (!state.designs.some((x) => x.id === state.designId)) {
        state.designId = state.designs[0].id;
      }
      syncControlsFromState();
      renderDesignGallery();
      regenerate(true);
      showToast('Projekt geladen!');
    } else if (res && res.error) {
      showToast('Projekt konnte nicht geladen werden: ' + res.error);
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      dom.btnSaveProject.click();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      dom.btnPrint.click();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') {
      e.preventDefault();
      dom.btnShuffle.click();
    } else if (!isTyping && state.viewMode === 'single') {
      if (e.key === 'ArrowLeft') dom.btnPrevCard.click();
      if (e.key === 'ArrowRight') dom.btnNextCard.click();
    }
  });

  // Expose tiny debug hook for automated visual verification tests
  window.__bingoApp = {
    state,
    regenerate,
    renderActiveViews,
    buildAllCardSvgs,
    svgToHighResPngDataUrl,
    syncControlsFromState,
    setViewMode
  };

  // Boot!
  async function init() {
    populateFontSelect(dom.selectTitleFont);
    populateFontSelect(dom.selectCellFont);
    syncControlsFromState();
    await loadDesignsFromDisk(false);
    renderDesignGallery();
    regenerate(true);

    // Ensure active theme fonts are loaded and re-measure for pixel-exact wrapping
    const active = getActiveDesign();
    await Promise.all([
      ensureFontReady(active.title && active.title.font),
      ensureFontReady(active.cell && active.cell.font)
    ]);
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    Renderer.clearMeasureCache();
    renderActiveViews();
  }

  init();
})();

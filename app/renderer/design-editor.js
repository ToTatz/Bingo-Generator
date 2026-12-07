/**
 * Interactive In-App Design Editor Modal
 * Allows creating new themes or duplicating/editing existing themes with live SVG preview
 * and custom background image upload, saving straight into the external designs/ folder.
 */
(function (root) {
  'use strict';

  const Patterns = root.BingoPatterns;
  const Renderer = root.BingoCardRenderer;
  const Engine = root.BingoEngine;

  function createDesignEditor(opts) {
    const { onSaved, getSampleCard, getSampleOptions } = opts;

    const modal = document.getElementById('designModal');
    const modalTitle = document.getElementById('designModalTitle');
    const previewContainer = document.getElementById('edPreviewContainer');

    const el = {
      name: document.getElementById('edName'),
      desc: document.getElementById('edDesc'),
      bgColor: document.getElementById('edBgColor'),
      useGrad: document.getElementById('edUseGrad'),
      bgGrad: document.getElementById('edBgGrad'),
      patColor: document.getElementById('edPatColor'),
      pattern: document.getElementById('edPattern'),
      patOpacity: document.getElementById('edPatOpacity'),
      patOpacityVal: document.getElementById('edPatOpacityVal'),
      bgImageLabel: document.getElementById('edBgImageLabel'),
      btnPickBgImage: document.getElementById('btnPickBgImage'),
      btnClearBgImage: document.getElementById('btnClearBgImage'),
      bannerStyle: document.getElementById('edBannerStyle'),
      decoration: document.getElementById('edDecoration'),
      bannerFill: document.getElementById('edBannerFill'),
      titleColor: document.getElementById('edTitleColor'),
      titleStroke: document.getElementById('edTitleStroke'),
      titleFont: document.getElementById('edTitleFont'),
      gridBorder: document.getElementById('edGridBorder'),
      cellBg: document.getElementById('edCellBg'),
      cellText: document.getElementById('edCellText'),
      cellFont: document.getElementById('edCellFont'),
      gridRadius: document.getElementById('edGridRadius'),
      gridRadiusVal: document.getElementById('edGridRadiusVal'),
      freeBg: document.getElementById('edFreeBg'),
      btnSave: document.getElementById('btnSaveDesign'),
      btnCancel: document.getElementById('btnCancelDesign'),
      btnClose: document.getElementById('btnCloseDesignModal')
    };

    // Populate dropdowns from Patterns & Renderer modules
    el.pattern.innerHTML = Patterns.PATTERN_LIST.map(
      (p) => `<option value="${p.id}">${p.label}</option>`
    ).join('');
    el.bannerStyle.innerHTML = Patterns.BANNER_STYLES.map(
      (b) => `<option value="${b.id}">${b.label}</option>`
    ).join('');
    el.decoration.innerHTML = Patterns.DECORATION_LIST.map(
      (d) => `<option value="${d.id}">${d.label}</option>`
    ).join('');

    const fontOptionsHtml = Renderer.FONT_GROUPS.map(
      (g) =>
        `<optgroup label="${g.group}">${g.fonts
          .map((f) => `<option value="${f.id}">${f.label}</option>`)
          .join('')}</optgroup>`
    ).join('');
    el.titleFont.innerHTML = fontOptionsHtml;
    el.cellFont.innerHTML = fontOptionsHtml;

    let editingId = null;
    let pickedImagePath = null;
    let pickedImageDataUrl = null;
    let pickedImageName = null;

    function buildDraftDesign() {
      const bannerFill = el.bannerFill.value;
      const bg = {
        color: el.bgColor.value,
        pattern: el.pattern.value,
        patternColor: el.patColor.value,
        patternOpacity: Number(el.patOpacity.value) / 100
      };
      if (el.useGrad.checked) {
        bg.gradientEnd = el.bgGrad.value;
      }
      if (pickedImageDataUrl) {
        bg.image = pickedImageName || 'background.png';
        bg.imageDataUrl = pickedImageDataUrl;
        bg.imageOpacity = 1;
      }

      return {
        id: editingId || undefined,
        name: el.name.value.trim() || 'Mein Design',
        description: el.desc.value.trim() || 'Eigenes Bingo-Design',
        order: 50,
        builtin: false,
        background: bg,
        banner: {
          style: el.bannerStyle.value,
          fill: bannerFill,
          fillEnd: Patterns.shadeHex(bannerFill, -0.14),
          tailFill: Patterns.shadeHex(bannerFill, -0.24),
          borderColor: Patterns.shadeHex(bannerFill, -0.35),
          decoration: el.decoration.value,
          decorationColor: '#ffffff'
        },
        title: {
          font: el.titleFont.value,
          fontWeight: '700',
          color: el.titleColor.value,
          strokeColor: el.titleStroke.value,
          strokeWidth: 3.5,
          shadow: true,
          shadowOpacity: 0.25
        },
        grid: {
          borderColor: el.gridBorder.value,
          borderWidth: 3.5,
          innerBorderWidth: 2.2,
          borderRadius: Number(el.gridRadius.value),
          shadow: true,
          columnHeaderBg: bannerFill,
          columnHeaderColor: el.titleColor.value
        },
        cell: {
          background: el.cellBg.value,
          textColor: el.cellText.value,
          font: el.cellFont.value,
          fontWeight: '400'
        },
        freeSpace: {
          background: el.freeBg.value,
          textColor: el.titleColor.value === '#ffffff' ? el.gridBorder.value : el.titleColor.value,
          starColor: bannerFill,
          showStar: true
        },
        footer: {
          color: '#ffffff',
          strokeColor: 'rgba(0,0,0,0.5)'
        }
      };
    }

    async function updatePreview() {
      el.patOpacityVal.textContent = `${el.patOpacity.value}%`;
      el.gridRadiusVal.textContent = `${el.gridRadius.value}px`;
      if (document.fonts && document.fonts.load) {
        const tf = Renderer.FONT_PRESETS[el.titleFont.value];
        const cf = Renderer.FONT_PRESETS[el.cellFont.value];
        const loads = [];
        if (tf) loads.push(document.fonts.load(`700 24px ${tf.family.split(',')[0].trim()}`));
        if (cf) loads.push(document.fonts.load(`400 18px ${cf.family.split(',')[0].trim()}`));
        if (loads.length) {
          try {
            await Promise.all(loads);
            Renderer.clearMeasureCache();
          } catch (_) {}
        }
      }
      const draft = buildDraftDesign();
      const sampleCard = getSampleCard();
      const sampleOpts = Object.assign({}, getSampleOptions(), {
        titleFontOverride: 'theme',
        cellFontOverride: 'theme'
      });
      previewContainer.innerHTML = Renderer.renderCardSvg(sampleCard, draft, sampleOpts, null);
    }

    function toHexSafe(color, fallback) {
      return /^#[0-9a-fA-F]{6}$/.test(color || '') ? color : fallback;
    }

    function open(baseDesign, mode) {
      // mode: 'new' | 'edit' | 'duplicate'
      const d = baseDesign || {};
      const bg = d.background || {};
      const banner = d.banner || {};
      const title = d.title || {};
      const grid = d.grid || {};
      const cell = d.cell || {};
      const free = d.freeSpace || {};

      if (mode === 'edit' && !d.builtin) {
        editingId = d.id;
        modalTitle.textContent = `Design bearbeiten: ${d.name}`;
        el.name.value = d.name || '';
      } else if (mode === 'duplicate' && d.name) {
        editingId = null;
        modalTitle.textContent = `Kopie von „${d.name}“ erstellen`;
        el.name.value = `${d.name} (Eigene Version)`;
      } else {
        editingId = null;
        modalTitle.textContent = 'Neues Design erstellen';
        el.name.value = 'Mein eigenes Bingo';
      }

      el.desc.value = d.description || '';
      el.bgColor.value = toHexSafe(bg.color, '#1e4d3b');
      el.useGrad.checked = Boolean(bg.gradientEnd);
      el.bgGrad.value = toHexSafe(bg.gradientEnd, '#123327');
      el.patColor.value = toHexSafe(bg.patternColor, '#ffffff');
      el.pattern.value = bg.pattern || 'snowflakes';
      el.patOpacity.value = Math.round((typeof bg.patternOpacity === 'number' ? bg.patternOpacity : 0.45) * 100);

      pickedImagePath = null;
      pickedImageDataUrl = bg.imageDataUrl || null;
      pickedImageName = bg.image || null;
      updateImageLabel();

      el.bannerStyle.value = banner.style || 'ribbon-3d';
      el.decoration.value = banner.decoration || 'stars-corners';
      el.bannerFill.value = toHexSafe(banner.fill, '#d79e49');
      el.titleColor.value = toHexSafe(title.color, '#243612');
      el.titleStroke.value = toHexSafe(title.strokeColor, '#f6e7a6');
      el.titleFont.value = title.font || 'festive';

      el.gridBorder.value = toHexSafe(grid.borderColor, '#5a7a75');
      el.cellBg.value = toHexSafe(cell.background, '#ffffff');
      el.cellText.value = toHexSafe(cell.textColor, '#2e2e2e');
      el.cellFont.value = cell.font || 'rounded';
      el.gridRadius.value = typeof grid.borderRadius === 'number' ? grid.borderRadius : 4;
      el.freeBg.value = toHexSafe(free.background, '#fdf6e3');

      modal.classList.remove('hidden');
      updatePreview();
      el.name.focus();
    }

    function updateImageLabel() {
      if (pickedImageDataUrl) {
        el.bgImageLabel.textContent = pickedImageName || 'Hintergrundbild aktiv';
        el.btnClearBgImage.classList.remove('hidden');
      } else {
        el.bgImageLabel.textContent = 'Kein eigenes Bild gewählt';
        el.btnClearBgImage.classList.add('hidden');
      }
    }

    function close() {
      modal.classList.add('hidden');
    }

    // Bind live preview updates
    [
      el.name, el.desc, el.bgColor, el.useGrad, el.bgGrad, el.patColor,
      el.pattern, el.patOpacity, el.bannerStyle, el.decoration, el.bannerFill,
      el.titleColor, el.titleStroke, el.titleFont, el.gridBorder, el.cellBg,
      el.cellText, el.cellFont, el.gridRadius, el.freeBg
    ].forEach((input) => {
      input.addEventListener('input', updatePreview);
      input.addEventListener('change', updatePreview);
    });

    el.btnPickBgImage.addEventListener('click', async () => {
      if (!window.bingoApi) return;
      const res = await window.bingoApi.pickDesignImage();
      if (res && !res.canceled) {
        pickedImagePath = res.sourcePath;
        pickedImageDataUrl = res.dataUrl;
        pickedImageName = res.fileName;
        updateImageLabel();
        updatePreview();
      }
    });

    el.btnClearBgImage.addEventListener('click', () => {
      pickedImagePath = null;
      pickedImageDataUrl = null;
      pickedImageName = null;
      updateImageLabel();
      updatePreview();
    });

    el.btnCancel.addEventListener('click', close);
    el.btnClose.addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });

    el.btnSave.addEventListener('click', async () => {
      if (!window.bingoApi) return;
      const draft = buildDraftDesign();
      if (!draft.name.trim()) {
        el.name.focus();
        return;
      }
      el.btnSave.disabled = true;
      try {
        const res = await window.bingoApi.saveDesign(draft, pickedImagePath);
        if (res && res.ok) {
          close();
          onSaved(res);
        } else {
          alert('Fehler beim Speichern des Designs: ' + (res && res.error ? res.error : 'Unbekannt'));
        }
      } finally {
        el.btnSave.disabled = false;
      }
    });

    return { open, close };
  }

  root.createDesignEditor = createDesignEditor;
})(window);

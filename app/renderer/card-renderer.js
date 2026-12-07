/**
 * Pure-SVG Bingo Card Renderer
 * Renders high-precision vector Bingo cards (800 x 960 coordinate space) with:
 * - Exact Canvas-measured text wrapping & German hyphenation support
 * - Per-cell auto-scaling OR uniform Same Font Size across all cells/cards
 * - All On One Line mode
 * - Human Bingo mode (top-half text + bottom writing/signature space + optional line)
 * - Free Space styling with subtle emblem
 * - Optional B-I-N-G-O / custom column header row
 * - Full support for extensible external JSON designs & custom background images
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const patterns = require('./patterns');
    const engine = require('./bingo-engine');
    module.exports = factory(patterns, engine);
  } else {
    root.BingoCardRenderer = factory(root.BingoPatterns, root.BingoEngine);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Patterns, Engine) {
  'use strict';

  const CARD_W = 800;
  const CARD_H = 960;

  const FONT_GROUPS = [
    {
      group: 'Festlich & Display',
      fonts: [
        { id: 'bree', label: 'Bree Serif (Weihnachts-Klassiker)', family: "'Bree Serif', Georgia, serif", weight: '400' },
        { id: 'christmas', label: 'Mountains of Christmas (Weihnachtlich)', family: "'Mountains of Christmas', cursive", weight: '700' },
        { id: 'festive', label: 'Open Sans Condensed (Festlich Schmal)', family: "'Open Sans Condensed', 'Roboto Condensed', sans-serif", weight: '700' },
        { id: 'script', label: 'Lobster Two (Schwungvoll)', family: "'Lobster Two', Georgia, serif", weight: '700' },
        { id: 'fredoka', label: 'Fredoka (Rund & Verspielt)', family: "'Fredoka', 'Comfortaa', sans-serif", weight: '700' },
        { id: 'pacifico', label: 'Pacifico (Pinsel-Schrift)', family: "'Pacifico', cursive", weight: '400' },
        { id: 'amatic', label: 'Amatic SC (Handgezeichnet Schmal)', family: "'Amatic SC', cursive", weight: '700' },
        { id: 'oswald', label: 'Oswald (Plakativ & Modern)', family: "'Oswald', sans-serif", weight: '700' }
      ]
    },
    {
      group: 'Klassisch & Edel (Serif)',
      fonts: [
        { id: 'playfair', label: 'Playfair Display (Edel & Festlich)', family: "'Playfair Display', Georgia, serif", weight: '700' },
        { id: 'lora', label: 'Lora (Warm & Sehr gut lesbar)', family: "'Lora', Georgia, serif", weight: '400' },
        { id: 'merriweather', label: 'Merriweather (Kräftig & Klar)', family: "'Merriweather', Georgia, serif", weight: '400' },
        { id: 'serif', label: 'EB Garamond (Klassisch Antik)', family: "'EB Garamond', Georgia, serif", weight: '400' }
      ]
    },
    {
      group: 'Modern & Klar (Sans-Serif)',
      fonts: [
        { id: 'rounded', label: 'Comfortaa (Modern Rund)', family: "'Comfortaa', 'Lato', sans-serif", weight: '400' },
        { id: 'poppins', label: 'Poppins (Geometrisch Modern)', family: "'Poppins', sans-serif", weight: '400' },
        { id: 'quicksand', label: 'Quicksand (Weich & Freundlich)', family: "'Quicksand', sans-serif", weight: '400' },
        { id: 'modern', label: 'Lato (Zeitlos & Neutral)', family: "'Lato', 'Segoe UI', sans-serif", weight: '400' },
        { id: 'friendly', label: 'Cabin (Humanistisch)', family: "'Cabin', 'Lato', sans-serif", weight: '400' },
        { id: 'condensed', label: 'Roboto Condensed (Platzsparend)', family: "'Roboto Condensed', sans-serif", weight: '400' }
      ]
    },
    {
      group: 'Handschrift & Retro',
      fonts: [
        { id: 'patrick', label: 'Patrick Hand (Druck-Handschrift)', family: "'Patrick Hand', cursive", weight: '400' },
        { id: 'caveat', label: 'Caveat (Natürliche Handschrift)', family: "'Caveat', cursive", weight: '700' },
        { id: 'typewriter', label: 'Special Elite (Schreibmaschine)', family: "'Special Elite', monospace", weight: '400' }
      ]
    }
  ];

  const FONT_PRESETS = {};
  for (const grp of FONT_GROUPS) {
    for (const f of grp.fonts) {
      FONT_PRESETS[f.id] = f;
    }
  }

  let measureCtx = null;
  const widthCache = new Map();

  function getMeasureCtx() {
    if (measureCtx) return measureCtx;
    if (typeof document !== 'undefined' && document.createElement) {
      const canvas = document.createElement('canvas');
      measureCtx = canvas.getContext('2d');
      return measureCtx;
    }
    return null;
  }

  function clearMeasureCache() {
    widthCache.clear();
  }

  function measureText(text, fontFamily, fontSize, fontWeight) {
    if (!text) return 0;
    const key = `${fontWeight}|${fontFamily}|${fontSize.toFixed(1)}|${text}`;
    const cached = widthCache.get(key);
    if (cached !== undefined) return cached;

    const ctx = getMeasureCtx();
    let w;
    if (ctx) {
      ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      w = ctx.measureText(text).width * 1.03;
    } else {
      // Fallback width approximation for headless Node tests without DOM
      const isCondensed = /Condensed/i.test(fontFamily);
      const isRounded = /Comfortaa/i.test(fontFamily);
      const factor = isCondensed ? 0.48 : isRounded ? 0.62 : 0.56;
      w = text.length * fontSize * factor;
    }
    if (widthCache.size > 15000) widthCache.clear();
    widthCache.set(key, w);
    return w;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function resolveFont(fontKeyOrFamily, fallbackKey, defaultWeight) {
    if (fontKeyOrFamily && FONT_PRESETS[fontKeyOrFamily]) {
      return {
        family: FONT_PRESETS[fontKeyOrFamily].family,
        weight: defaultWeight || FONT_PRESETS[fontKeyOrFamily].weight
      };
    }
    if (fontKeyOrFamily && fontKeyOrFamily !== 'theme') {
      return {
        family: fontKeyOrFamily,
        weight: defaultWeight || '400'
      };
    }
    const preset = FONT_PRESETS[fallbackKey] || FONT_PRESETS.modern;
    return {
      family: preset.family,
      weight: defaultWeight || preset.weight
    };
  }

  /**
   * Tokenize a paragraph into wrappable pieces, allowing breaks after spaces AND after hyphens (-).
   */
  function tokenizeForWrap(paragraph) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    const tokens = [];
    for (const word of words) {
      if (word.includes('-') && word.length > 3) {
        const parts = word.split('-');
        for (let i = 0; i < parts.length; i++) {
          const isLast = i === parts.length - 1;
          const part = isLast ? parts[i] : parts[i] + '-';
          if (part.length > 0) {
            tokens.push({ text: part, joinNoSpaceAfter: !isLast });
          }
        }
      } else {
        tokens.push({ text: word, joinNoSpaceAfter: false });
      }
    }
    return tokens;
  }

  /**
   * Wrap a single paragraph at a given fontSize into lines fitting maxWidth.
   * Returns { lines, fitsWidth } where fitsWidth is false if an unbroken token exceeds maxWidth.
   */
  function wrapParagraph(paragraph, maxWidth, fontFamily, fontSize, fontWeight, allowHardBreak) {
    const tokens = tokenizeForWrap(paragraph);
    if (tokens.length === 0) return { lines: [], fitsWidth: true };

    const lines = [];
    let current = '';
    let prevJoinNoSpace = false;
    let fitsWidth = true;

    for (const tok of tokens) {
      const candidate = current
        ? prevJoinNoSpace
          ? current + tok.text
          : current + ' ' + tok.text
        : tok.text;
      const candW = measureText(candidate, fontFamily, fontSize, fontWeight);

      if (candW <= maxWidth) {
        current = candidate;
        prevJoinNoSpace = tok.joinNoSpaceAfter;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        // Check if single token itself fits
        const tokW = measureText(tok.text, fontFamily, fontSize, fontWeight);
        if (tokW <= maxWidth) {
          current = tok.text;
          prevJoinNoSpace = tok.joinNoSpaceAfter;
        } else if (allowHardBreak) {
          // Soft character-level split with hyphen as last resort
          let chunk = '';
          for (const ch of tok.text) {
            const test = chunk + ch;
            if (measureText(test + '-', fontFamily, fontSize, fontWeight) <= maxWidth || chunk.length === 0) {
              chunk = test;
            } else {
              lines.push(chunk + '-');
              chunk = ch;
            }
          }
          current = chunk;
          prevJoinNoSpace = tok.joinNoSpaceAfter;
        } else {
          fitsWidth = false;
          current = tok.text;
          prevJoinNoSpace = tok.joinNoSpaceAfter;
        }
      }
    }

    if (current) lines.push(current);

    // Gentle line balancing: if 2+ lines and last line is tiny, test slightly narrower target width
    // so text forms an aesthetically balanced block inside squares.
    if (fitsWidth && lines.length >= 2 && lines.length <= 6 && !allowHardBreak) {
      const targetLines = lines.length;
      let bestLines = lines;
      let lo = maxWidth * 0.62;
      let hi = maxWidth;
      for (let step = 0; step < 5; step++) {
        const mid = (lo + hi) / 2;
        const attempt = wrapParagraphGreedy(tokens, mid, fontFamily, fontSize, fontWeight);
        if (attempt.fitsWidth && attempt.lines.length <= targetLines) {
          bestLines = attempt.lines;
          hi = mid;
        } else {
          lo = mid;
        }
      }
      return { lines: bestLines, fitsWidth: true };
    }

    return { lines, fitsWidth };
  }

  function wrapParagraphGreedy(tokens, maxWidth, fontFamily, fontSize, fontWeight) {
    const lines = [];
    let current = '';
    let prevJoinNoSpace = false;
    for (const tok of tokens) {
      const candidate = current
        ? prevJoinNoSpace
          ? current + tok.text
          : current + ' ' + tok.text
        : tok.text;
      if (measureText(candidate, fontFamily, fontSize, fontWeight) <= maxWidth) {
        current = candidate;
        prevJoinNoSpace = tok.joinNoSpaceAfter;
      } else {
        if (current) lines.push(current);
        if (measureText(tok.text, fontFamily, fontSize, fontWeight) > maxWidth) {
          return { lines: [], fitsWidth: false };
        }
        current = tok.text;
        prevJoinNoSpace = tok.joinNoSpaceAfter;
      }
    }
    if (current) lines.push(current);
    return { lines, fitsWidth: true };
  }

  /**
   * Fit text into a bounding box (maxWidth x maxHeight), respecting allOnOneLine.
   * Returns { fontSize, lines, lineHeight }.
   */
  function fitTextToBox(text, box) {
    const clean = String(text || '').trim();
    if (!clean) {
      return { fontSize: box.maxFont, lines: [], lineHeight: box.maxFont * box.lineHeightRatio };
    }

    const {
      maxWidth,
      maxHeight,
      fontFamily,
      fontWeight,
      minFont,
      maxFont,
      lineHeightRatio = 1.24,
      allOnOneLine = false,
      respectNewlines = false
    } = box;

    if (allOnOneLine) {
      const singleLine = clean.replace(/\s+/g, ' ');
      let lo = minFont;
      let hi = maxFont;
      let best = minFont;
      for (let i = 0; i < 16; i++) {
        const mid = (lo + hi) / 2;
        const w = measureText(singleLine, fontFamily, mid, fontWeight);
        const h = mid * 1.15;
        if (w <= maxWidth && h <= maxHeight) {
          best = mid;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      return {
        fontSize: Math.floor(best * 2) / 2,
        lines: [singleLine],
        lineHeight: best * lineHeightRatio
      };
    }

    const paragraphs = respectNewlines
      ? clean.split(/\r?\n/).map((p) => p.trim()).filter(Boolean)
      : [clean.replace(/\s+/g, ' ')];

    function testSize(size, allowHardBreak) {
      const allLines = [];
      for (const p of paragraphs) {
        const res = wrapParagraph(p, maxWidth, fontFamily, size, fontWeight, allowHardBreak);
        if (!res.fitsWidth && !allowHardBreak) return null;
        for (const l of res.lines) allLines.push(l);
      }
      const lineH = size * lineHeightRatio;
      const totalH = allLines.length > 0 ? (allLines.length - 1) * lineH + size * 1.05 : 0;
      if (totalH <= maxHeight) {
        return { fontSize: size, lines: allLines, lineHeight: lineH };
      }
      return null;
    }

    let lo = minFont;
    let hi = maxFont;
    let bestResult = null;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      const res = testSize(mid, false);
      if (res) {
        bestResult = res;
        lo = mid;
      } else {
        hi = mid;
      }
    }

    if (bestResult) {
      const snapped = Math.max(minFont, Math.floor(bestResult.fontSize * 2) / 2);
      return testSize(snapped, false) || bestResult;
    }

    // Fallback with hard character breaking at minFont so nothing ever clips outside cell
    const fallback = testSize(minFont, true);
    if (fallback) return fallback;

    // Extreme overflow fallback: shrink even further
    for (let s = minFont - 1; s >= 5; s -= 1) {
      const res = testSize(s, true);
      if (res) return res;
    }
    const hardLines = [];
    for (const p of paragraphs) {
      const res = wrapParagraph(p, maxWidth, fontFamily, 6, fontWeight, true);
      hardLines.push(...res.lines);
    }
    return { fontSize: 6, lines: hardLines, lineHeight: 6 * lineHeightRatio };
  }

  /**
   * Compute layout geometry of the card (grid rect, header row, cell sizes).
   */
  function getCardGeometry(size, showColumnHeaders) {
    const marginX = 72;
    const gridW = CARD_W - marginX * 2; // 656
    if (showColumnHeaders) {
      const colHeaderH = 52;
      const colHeaderY = 216;
      const gridY = colHeaderY + colHeaderH;
      const gridH = 620;
      return {
        gridX: marginX,
        gridY,
        gridW,
        gridH,
        colHeaderY,
        colHeaderH,
        cellW: gridW / size,
        cellH: gridH / size
      };
    }
    // Matches the exact square proportions of the Ugly Christmas Sweater reference image!
    const gridY = 232;
    const gridH = 656;
    return {
      gridX: marginX,
      gridY,
      gridW,
      gridH,
      colHeaderY: 0,
      colHeaderH: 0,
      cellW: gridW / size,
      cellH: gridH / size
    };
  }

  /**
   * Compute cell text bounding parameters.
   */
  function getCellBoxParams(geom, size, design, options, isFree) {
    const padX = Math.max(8, Math.round(geom.cellW * 0.085));
    const padY = Math.max(8, Math.round(geom.cellH * 0.075));
    const availW = geom.cellW - padX * 2;
    const isHuman = Boolean(options.humanBingo) && !isFree;
    const availH = isHuman
      ? geom.cellH * 0.56 - padY
      : geom.cellH - padY * 2;

    const baseMaxFont = Math.min(28, Math.max(14, Math.round(geom.cellH * (isFree ? 0.24 : 0.165))));
    const minFont = options.allOnOneLine ? 6 : 8;

    const cellFont = resolveFont(
      options.cellFontOverride && options.cellFontOverride !== 'theme'
        ? options.cellFontOverride
        : design.cell && design.cell.font,
      'rounded',
      isFree ? '700' : (design.cell && design.cell.fontWeight) || '400'
    );

    return {
      padX,
      padY,
      maxWidth: availW,
      maxHeight: Math.max(20, availH),
      fontFamily: cellFont.family,
      fontWeight: cellFont.weight,
      minFont,
      maxFont: baseMaxFont,
      lineHeightRatio: 1.24,
      allOnOneLine: Boolean(options.allOnOneLine) && !isFree,
      respectNewlines: false,
      isHuman
    };
  }

  /**
   * Precompute a single uniform font size across all cards when "Same font size" is enabled.
   */
  function computeUniformFontSize(cards, design, options) {
    if (!cards || cards.length === 0) return null;
    const size = cards[0].size;
    const geom = getCardGeometry(size, Boolean(options.showColumnHeaders));
    const boxParams = getCellBoxParams(geom, size, design, options, false);

    // Measure every unique non-free text across all generated cards
    const uniqueTexts = new Set();
    for (const card of cards) {
      for (const cell of card.cells) {
        if (!cell.isFree && cell.text && cell.text.trim()) {
          uniqueTexts.add(cell.text.trim());
        }
      }
    }

    if (uniqueTexts.size === 0) return boxParams.maxFont;

    let minFitted = boxParams.maxFont;
    for (const text of uniqueTexts) {
      const fitted = fitTextToBox(text, boxParams);
      if (fitted.fontSize < minFitted) {
        minFitted = fitted.fontSize;
      }
    }
    return minFitted;
  }

  /**
   * Build the full standalone <svg> markup for one Bingo card.
   */
  function renderCardSvg(card, design, options, uniformFontSize) {
    const opts = options || {};
    const theme = design || {};
    const uid = `c${card.index || 1}_${Math.floor(Math.random() * 100000)}`;
    const size = card.size;
    const geom = getCardGeometry(size, Boolean(opts.showColumnHeaders));

    const bg = theme.background || {};
    const banner = theme.banner || {};
    const titleCfg = theme.title || {};
    const gridCfg = theme.grid || {};
    const cellCfg = theme.cell || {};
    const freeCfg = theme.freeSpace || {};

    const defs = [];
    const layers = [];

    // 1. Background fill (solid or gradient)
    const bgColor = bg.color || '#c01525';
    if (bg.gradientEnd) {
      const bgGradId = `bg-grad-${uid}`;
      defs.push(`
        <linearGradient id="${bgGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${esc(bgColor)}"/>
          <stop offset="100%" stop-color="${esc(bg.gradientEnd)}"/>
        </linearGradient>
      `);
      layers.push(`<rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="url(#${bgGradId})"/>`);
    } else {
      layers.push(`<rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="${esc(bgColor)}"/>`);
    }

    // 2. Optional custom background image (PNG/JPG/SVG loaded from design folder!)
    if (bg.imageDataUrl) {
      const imgOp = typeof bg.imageOpacity === 'number' ? bg.imageOpacity : 1;
      layers.push(
        `<image href="${esc(bg.imageDataUrl)}" x="0" y="0" width="${CARD_W}" height="${CARD_H}" preserveAspectRatio="xMidYMid slice" opacity="${imgOp}"/>`
      );
      if (bg.overlayColor && bg.overlayOpacity > 0) {
        layers.push(
          `<rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="${esc(bg.overlayColor)}" opacity="${bg.overlayOpacity}"/>`
        );
      }
    }

    // 3. Pure-vector tiled background pattern (zero <pattern> rasterization blur!)
    const gridTopY = opts.showColumnHeaders ? geom.colHeaderY : geom.gridY;
    const gridTotalH = opts.showColumnHeaders ? geom.gridH + geom.colHeaderH : geom.gridH;
    if (bg.pattern && bg.pattern !== 'none') {
      const patBuilt = Patterns.buildPatternLayer(
        uid,
        bg.pattern,
        bg.patternColor || '#ffffff',
        typeof bg.patternOpacity === 'number' ? bg.patternOpacity : 0.92,
        bgColor,
        CARD_W,
        CARD_H,
        { x: geom.gridX, y: gridTopY, w: geom.gridW, h: gridTotalH }
      );
      if (patBuilt.defs) defs.push(patBuilt.defs);
      if (patBuilt.markup) layers.push(patBuilt.markup);
    }

    // Optional outer print frame (e.g. for Ink Saver / Modern Minimal themes)
    if (bg.borderColor && bg.borderWidth > 0) {
      const bw = bg.borderWidth;
      layers.push(
        `<rect x="${bw / 2}" y="${bw / 2}" width="${CARD_W - bw}" height="${CARD_H - bw}" fill="none" stroke="${esc(bg.borderColor)}" stroke-width="${bw}"/>`
      );
    }

    // 4. Top Banner shape
    const bannerBuilt = Patterns.buildBannerSvg(banner, uid);
    if (bannerBuilt.defs) defs.push(bannerBuilt.defs);
    if (bannerBuilt.markup) layers.push(bannerBuilt.markup);

    // 5. Title Typography inside Banner
    const rawTitle = typeof opts.title === 'string' ? opts.title : Engine.DEFAULT_TITLE;
    const titleFont = resolveFont(
      opts.titleFontOverride && opts.titleFontOverride !== 'theme'
        ? opts.titleFontOverride
        : titleCfg.font,
      'festive',
      titleCfg.fontWeight || '700'
    );

    const hasExplicitLines = rawTitle.includes('\n');
    const deco = banner.decoration || 'none';
    const titleMaxW = deco === 'holly-both' || deco === 'snowflakes-corners' || deco === 'stars-corners'
      ? 520
      : deco === 'holly-left'
        ? 560
        : 620;

    let maxTitleFont = 56;
    if (opts.titleSize === 'compact') maxTitleFont = 42;
    if (opts.titleSize === 'large') maxTitleFont = 68;

    const titleBox = fitTextToBox(rawTitle, {
      maxWidth: titleMaxW,
      maxHeight: 112,
      fontFamily: titleFont.family,
      fontWeight: titleFont.weight,
      minFont: 18,
      maxFont: maxTitleFont,
      lineHeightRatio: 1.08,
      allOnOneLine: false,
      respectNewlines: hasExplicitLines
    });

    if (titleBox.lines.length > 0) {
      const hasShadow = titleCfg.shadow !== false;
      const titleCenterY = 116;
      const totalTextH = (titleBox.lines.length - 1) * titleBox.lineHeight;
      const firstLineY = titleCenterY - totalTextH / 2 + titleBox.fontSize * 0.34;
      const strokeAttr =
        titleCfg.strokeColor && (titleCfg.strokeWidth || 0) > 0
          ? ` stroke="${esc(titleCfg.strokeColor)}" stroke-width="${titleCfg.strokeWidth}" stroke-linejoin="round" paint-order="stroke fill"`
          : '';
      const letterSpacing = titleCfg.letterSpacing ? ` letter-spacing="${esc(titleCfg.letterSpacing)}"` : '';

      let titleFill = esc(titleCfg.color || '#374714');
      if (titleCfg.colorEnd) {
        const tgId = `title-grad-${uid}`;
        defs.push(`
          <linearGradient id="${tgId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${esc(titleCfg.color || '#374714')}"/>
            <stop offset="100%" stop-color="${esc(titleCfg.colorEnd)}"/>
          </linearGradient>
        `);
        titleFill = `url(#${tgId})`;
      }

      // Lightweight pure-vector offset shadow behind title (no feDropShadow blur filter)
      const shadowLinesSvg = hasShadow
        ? titleBox.lines
            .map((line, i) => {
              const y = firstLineY + i * titleBox.lineHeight + 2;
              return `<text x="${CARD_W / 2 + 1}" y="${y.toFixed(1)}" text-anchor="middle" text-rendering="geometricPrecision" font-family="${esc(titleFont.family)}" font-weight="${esc(titleFont.weight)}" font-size="${titleBox.fontSize.toFixed(1)}" fill="${esc(titleCfg.shadowColor || '#000000')}" opacity="${titleCfg.shadowOpacity ?? 0.22}"${letterSpacing}>${esc(line)}</text>`;
            })
            .join('\n')
        : '';

      const titleLinesSvg = titleBox.lines
        .map((line, i) => {
          const y = firstLineY + i * titleBox.lineHeight;
          return `<text x="${CARD_W / 2}" y="${y.toFixed(1)}" text-anchor="middle" text-rendering="geometricPrecision" font-family="${esc(titleFont.family)}" font-weight="${esc(titleFont.weight)}" font-size="${titleBox.fontSize.toFixed(1)}" fill="${titleFill}"${strokeAttr}${letterSpacing}>${esc(line)}</text>`;
        })
        .join('\n');

      layers.push(`<g class="bingo-title">${shadowLinesSvg}${titleLinesSvg}</g>`);
    }

    // 6. Banner Decorations (Holly, Snowflakes, Stars, Botanical) layered over banner corners
    if (deco && deco !== 'none') {
      layers.push(Patterns.buildDecorationSvg(deco, banner.decorationColor, uid));
    }

    // 7. Grid Container with lightweight pure-vector offset shadow (zero feDropShadow blur!)
    const gridRadius = gridCfg.borderRadius || 0;
    const gridBorderColor = gridCfg.borderColor || '#5a7a75';
    const gridBorderW = typeof gridCfg.borderWidth === 'number' ? gridCfg.borderWidth : 3;
    const innerLineW = typeof gridCfg.innerBorderWidth === 'number' ? gridCfg.innerBorderWidth : 2.5;
    const cellBg = cellCfg.background || '#ffffff';
    const cellTextColor = cellCfg.textColor || '#2f2f2f';

    const gridClipId = `grid-clip-${uid}`;
    if (gridRadius > 0) {
      defs.push(`
        <clipPath id="${gridClipId}">
          <rect x="${geom.gridX}" y="${gridTopY}" width="${geom.gridW}" height="${gridTotalH}" rx="${gridRadius}"/>
        </clipPath>
      `);
    }

    if (gridCfg.shadow !== false) {
      layers.push(
        `<rect x="${geom.gridX}" y="${gridTopY + 5}" width="${geom.gridW}" height="${gridTotalH}" rx="${gridRadius}" fill="#000000" fill-opacity="0.08"/>` +
          `<rect x="${geom.gridX}" y="${gridTopY + 2.5}" width="${geom.gridW}" height="${gridTotalH}" rx="${gridRadius}" fill="#000000" fill-opacity="0.12"/>`
      );
    }

    // Outer crisp white base
    layers.push(
      `<rect x="${geom.gridX}" y="${gridTopY}" width="${geom.gridW}" height="${gridTotalH}" rx="${gridRadius}" fill="${esc(cellBg)}"/>`
    );

    const gridInner = [];

    // 8. Optional Column Header Row (e.g. B I N G O / X M A S)
    if (opts.showColumnHeaders) {
      const headers = Engine.resolveColumnHeaders(opts.columnHeadersText, size);
      const colBg = gridCfg.columnHeaderBg || banner.fill || '#d59a4a';
      const colColor = gridCfg.columnHeaderColor || titleCfg.color || '#ffffff';
      gridInner.push(
        `<rect x="${geom.gridX}" y="${geom.colHeaderY}" width="${geom.gridW}" height="${geom.colHeaderH}" fill="${esc(colBg)}"/>`
      );
      for (let c = 0; c < size; c++) {
        const cx = geom.gridX + c * geom.cellW + geom.cellW / 2;
        const cy = geom.colHeaderY + geom.colHeaderH / 2;
        if (c > 0) {
          const lx = geom.gridX + c * geom.cellW;
          gridInner.push(
            `<line x1="${lx.toFixed(1)}" y1="${geom.colHeaderY}" x2="${lx.toFixed(1)}" y2="${geom.gridY}" stroke="${esc(gridBorderColor)}" stroke-width="${innerLineW}"/>`
          );
        }
        const label = headers[c] || '';
        const hFit = fitTextToBox(label, {
          maxWidth: geom.cellW - 14,
          maxHeight: geom.colHeaderH - 10,
          fontFamily: titleFont.family,
          fontWeight: titleFont.weight,
          minFont: 12,
          maxFont: 34,
          allOnOneLine: true
        });
        gridInner.push(
          `<text x="${cx.toFixed(1)}" y="${(cy + hFit.fontSize * 0.34).toFixed(1)}" text-anchor="middle" text-rendering="geometricPrecision" font-family="${esc(titleFont.family)}" font-weight="${esc(titleFont.weight)}" font-size="${hFit.fontSize.toFixed(1)}" fill="${esc(colColor)}">${esc(label)}</text>`
        );
      }
      gridInner.push(
        `<line x1="${geom.gridX}" y1="${geom.gridY}" x2="${geom.gridX + geom.gridW}" y2="${geom.gridY}" stroke="${esc(gridBorderColor)}" stroke-width="${gridBorderW}"/>`
      );
    }

    // 9. Cells (backgrounds, free-space badge, wrapped text, human bingo line)
    const normalBoxTemplate = getCellBoxParams(geom, size, theme, opts, false);
    const freeBoxTemplate = getCellBoxParams(geom, size, theme, opts, true);

    for (let idx = 0; idx < card.cells.length; idx++) {
      const cell = card.cells[idx];
      const row = Math.floor(idx / size);
      const col = idx % size;
      const x = geom.gridX + col * geom.cellW;
      const y = geom.gridY + row * geom.cellH;
      const cx = x + geom.cellW / 2;

      if (cell.isFree) {
        const freeBg = freeCfg.background || Patterns.shadeHex(banner.fill || '#d59a4a', 0.72);
        const freeTextCol = freeCfg.textColor || titleCfg.color || '#2f2f2f';
        const freeStarCol = freeCfg.starColor || banner.fill || '#d59a4a';
        gridInner.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${geom.cellW.toFixed(1)}" height="${geom.cellH.toFixed(1)}" fill="${esc(freeBg)}"/>`
        );
        // Subtle star watermark inside free space
        if (freeCfg.showStar !== false) {
          const sr = Math.min(geom.cellW, geom.cellH) * 0.34;
          const cyMid = y + geom.cellH / 2;
          const pts = [];
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            const rad = i % 2 === 0 ? sr : sr * 0.42;
            pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cyMid + rad * Math.sin(a)).toFixed(1)}`);
          }
          gridInner.push(`<polygon points="${pts.join(' ')}" fill="${esc(freeStarCol)}" opacity="0.22"/>`);
        }

        const fitted = fitTextToBox(cell.text, freeBoxTemplate);
        const cyMid = y + geom.cellH / 2;
        const totalH = (fitted.lines.length - 1) * fitted.lineHeight;
        const startY = cyMid - totalH / 2 + fitted.fontSize * 0.34;
        for (let i = 0; i < fitted.lines.length; i++) {
          const ly = startY + i * fitted.lineHeight;
          gridInner.push(
            `<text x="${cx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" text-rendering="geometricPrecision" font-family="${esc(freeBoxTemplate.fontFamily)}" font-weight="${esc(freeBoxTemplate.fontWeight)}" font-size="${fitted.fontSize.toFixed(1)}" fill="${esc(freeTextCol)}">${esc(fitted.lines[i])}</text>`
          );
        }
      } else {
        // Optional subtle alternating cell tint if configured by design
        if (cellCfg.altBackground && (row + col) % 2 === 1) {
          gridInner.push(
            `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${geom.cellW.toFixed(1)}" height="${geom.cellH.toFixed(1)}" fill="${esc(cellCfg.altBackground)}"/>`
          );
        }

        if (cell.text && cell.text.trim()) {
          let fitted;
          if (opts.sameFontSize && typeof uniformFontSize === 'number') {
            const fixedBox = Object.assign({}, normalBoxTemplate, {
              minFont: uniformFontSize,
              maxFont: uniformFontSize
            });
            fitted = fitTextToBox(cell.text, fixedBox);
          } else {
            fitted = fitTextToBox(cell.text, normalBoxTemplate);
          }

          // Vertical placement:
          // Human Bingo -> centered in upper ~56% of square (leaving lower ~44% blank for signatures!)
          // Standard -> centered vertically in full square
          const textCenterY = normalBoxTemplate.isHuman
            ? y + normalBoxTemplate.padY + normalBoxTemplate.maxHeight * 0.5
            : y + geom.cellH / 2;

          const totalH = (fitted.lines.length - 1) * fitted.lineHeight;
          const startY = textCenterY - totalH / 2 + fitted.fontSize * 0.34;

          for (let i = 0; i < fitted.lines.length; i++) {
            const ly = startY + i * fitted.lineHeight;
            gridInner.push(
              `<text x="${cx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" text-rendering="geometricPrecision" font-family="${esc(normalBoxTemplate.fontFamily)}" font-weight="${esc(normalBoxTemplate.fontWeight)}" font-size="${fitted.fontSize.toFixed(1)}" fill="${esc(cellTextColor)}">${esc(fitted.lines[i])}</text>`
            );
          }
        }

        // Optional subtle signature line in Human Bingo mode
        if (normalBoxTemplate.isHuman && opts.humanBingoLine) {
          const lineY = y + geom.cellH - Math.max(14, geom.cellH * 0.12);
          const linePad = Math.max(14, geom.cellW * 0.12);
          gridInner.push(
            `<line x1="${(x + linePad).toFixed(1)}" y1="${lineY.toFixed(1)}" x2="${(x + geom.cellW - linePad).toFixed(1)}" y2="${lineY.toFixed(1)}" stroke="${esc(gridBorderColor)}" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.55"/>`
          );
        }
      }
    }

    // 10. Crisp internal grid lines
    for (let i = 1; i < size; i++) {
      const vx = geom.gridX + i * geom.cellW;
      const hy = geom.gridY + i * geom.cellH;
      gridInner.push(
        `<line x1="${vx.toFixed(1)}" y1="${geom.gridY}" x2="${vx.toFixed(1)}" y2="${geom.gridY + geom.gridH}" stroke="${esc(gridBorderColor)}" stroke-width="${innerLineW}"/>`
      );
      gridInner.push(
        `<line x1="${geom.gridX}" y1="${hy.toFixed(1)}" x2="${geom.gridX + geom.gridW}" y2="${hy.toFixed(1)}" stroke="${esc(gridBorderColor)}" stroke-width="${innerLineW}"/>`
      );
    }

    layers.push(
      gridRadius > 0
        ? `<g clip-path="url(#${gridClipId})">${gridInner.join('\n')}</g>`
        : `<g class="bingo-grid-inner">${gridInner.join('\n')}</g>`
    );

    // Outer crisp grid border
    layers.push(
      `<rect x="${geom.gridX}" y="${gridTopY}" width="${geom.gridW}" height="${gridTotalH}" rx="${gridRadius}" fill="none" stroke="${esc(gridBorderColor)}" stroke-width="${gridBorderW}"/>`
    );

    // 11. Optional Footer / Card Number
    const footerText = (opts.footerText || '').trim();
    const showCardNumber = Boolean(opts.showCardNumber);
    if (footerText || showCardNumber) {
      const footerColor = (theme.footer && theme.footer.color) || '#ffffff';
      const footerStroke = (theme.footer && theme.footer.strokeColor) || 'rgba(0,0,0,0.45)';
      if (showCardNumber) {
        layers.push(
          `<text x="${geom.gridX}" y="934" text-anchor="start" font-family="'Lato', sans-serif" font-weight="700" font-size="16" fill="${esc(footerColor)}" stroke="${esc(footerStroke)}" stroke-width="3" paint-order="stroke fill">Karte #${card.index}</text>`
        );
      }
      if (footerText) {
        layers.push(
          `<text x="${geom.gridX + geom.gridW}" y="934" text-anchor="end" font-family="'Lato', sans-serif" font-weight="700" font-size="17" fill="${esc(footerColor)}" stroke="${esc(footerStroke)}" stroke-width="3" paint-order="stroke fill">${esc(footerText)}</text>`
        );
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${CARD_W} ${CARD_H}" width="100%" height="100%" class="bingo-card-svg" text-rendering="geometricPrecision" role="img" aria-label="Bingo Karte ${card.index}">
  <defs>${defs.join('\n')}</defs>
  ${layers.join('\n  ')}
</svg>`;
  }

  return {
    CARD_W,
    CARD_H,
    FONT_GROUPS,
    FONT_PRESETS,
    clearMeasureCache,
    measureText,
    fitTextToBox,
    getCardGeometry,
    computeUniformFontSize,
    renderCardSvg
  };
});

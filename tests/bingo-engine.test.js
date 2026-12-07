'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Engine = require('../app/renderer/bingo-engine');
const Renderer = require('../app/renderer/card-renderer');

test('parseItems splits lines, trims whitespace, ignores blanks', () => {
  const res = Engine.parseItems('  A \n\n  B\r\n\r\nC  \n  ');
  assert.deepEqual(res, ['A', 'B', 'C']);
});

test('resolveGridSize handles auto and explicit grid sizes', () => {
  assert.equal(Engine.resolveGridSize('auto', 8, false), 3);
  assert.equal(Engine.resolveGridSize('auto', 8, true), 3);
  assert.equal(Engine.resolveGridSize('auto', 9, true), 4);
  assert.equal(Engine.resolveGridSize('auto', 16, false), 4);
  assert.equal(Engine.resolveGridSize('auto', 17, false), 5);
  assert.equal(Engine.resolveGridSize('5', 4, false), 5);
  assert.equal(Engine.resolveGridSize('3', 20, false), 3);
});

test('generateCards with dontRandomize keeps exact input order across all cards', () => {
  const items = Array.from({ length: 16 }, (_, i) => `Frage ${i + 1}`);
  const res = Engine.generateCards({
    items,
    cardCount: 5,
    gridSize: 4,
    includeFreeSpace: false,
    dontRandomize: true,
    seed: 12345
  });

  assert.equal(res.cards.length, 5);
  assert.equal(res.uniqueCount, 1);
  for (const card of res.cards) {
    assert.deepEqual(
      card.cells.map((c) => c.text),
      items
    );
  }
});

test('generateCards randomizes uniquely when dontRandomize is false', () => {
  const items = Engine.DEFAULT_UGLY_CHRISTMAS_ITEMS;
  const res = Engine.generateCards({
    items,
    cardCount: 20,
    gridSize: 4,
    includeFreeSpace: false,
    dontRandomize: false,
    seed: 999
  });

  assert.equal(res.cards.length, 20);
  assert.equal(res.uniqueCount, 20);
  // Every card must contain all 16 distinct items
  for (const card of res.cards) {
    assert.equal(new Set(card.cells.map((c) => c.text)).size, 16);
  }
  // Card 1 and Card 2 should differ in ordering
  assert.notDeepEqual(
    res.cards[0].cells.map((c) => c.text),
    res.cards[1].cells.map((c) => c.text)
  );
});

test('includeFreeSpace places free space in exact center on odd grids (3x3, 5x5)', () => {
  const items = Array.from({ length: 30 }, (_, i) => `Item ${i + 1}`);
  const r3 = Engine.generateCards({
    items,
    cardCount: 4,
    gridSize: 3,
    includeFreeSpace: true,
    freeSpaceText: 'MITTE',
    seed: 42
  });
  for (const c of r3.cards) {
    assert.equal(c.cells[4].isFree, true);
    assert.equal(c.cells[4].text, 'MITTE');
    assert.equal(c.cells.filter((x) => x.isFree).length, 1);
  }

  const r5 = Engine.generateCards({
    items,
    cardCount: 4,
    gridSize: 5,
    includeFreeSpace: true,
    freeSpaceText: 'FREE SPACE',
    seed: 42
  });
  for (const c of r5.cards) {
    assert.equal(c.cells[12].isFree, true);
    assert.equal(c.cells[12].text, 'FREE SPACE');
    assert.equal(c.cells.filter((x) => x.isFree).length, 1);
  }
});

test('includeFreeSpace handles even grids (4x4) cleanly and reports warning', () => {
  const items = Array.from({ length: 16 }, (_, i) => `Item ${i + 1}`);
  const r4 = Engine.generateCards({
    items,
    cardCount: 4,
    gridSize: 4,
    includeFreeSpace: true,
    freeSpaceText: 'FREI',
    seed: 7
  });
  assert.ok(r4.warnings.some((w) => w.type === 'even-free-space'));
  for (const c of r4.cards) {
    const freeIdx = c.cells.findIndex((x) => x.isFree);
    assert.ok([5, 6, 9, 10].includes(freeIdx), `Expected inner center index, got ${freeIdx}`);
  }
});

test('insufficient items warning is reported accurately', () => {
  const res = Engine.generateCards({
    items: ['A', 'B', 'C'],
    cardCount: 2,
    gridSize: 3,
    includeFreeSpace: false,
    seed: 1
  });
  const warn = res.warnings.find((w) => w.type === 'insufficient-items');
  assert.ok(warn);
  assert.equal(warn.needed, 9);
  assert.equal(warn.provided, 3);
  assert.equal(warn.missing, 6);
});

test('resolveColumnHeaders supports spaces, commas, compact string, and fallbacks', () => {
  assert.deepEqual(Engine.resolveColumnHeaders('B I N G O', 5), ['B', 'I', 'N', 'G', 'O']);
  assert.deepEqual(Engine.resolveColumnHeaders('XMAS', 4), ['X', 'M', 'A', 'S']);
  assert.deepEqual(Engine.resolveColumnHeaders('Ho, Ho, Ho', 3), ['Ho', 'Ho', 'Ho']);
  assert.deepEqual(Engine.resolveColumnHeaders('', 5), ['B', 'I', 'N', 'G', 'O']);
});

test('all built-in designs in designs/ parse cleanly and render valid SVG', () => {
  const designsDir = path.join(__dirname, '..', 'designs');
  const folders = fs.readdirSync(designsDir, { withFileTypes: true }).filter((e) => e.isDirectory());
  assert.ok(folders.length >= 6, 'Expected at least 6 built-in designs');

  const gen = Engine.generateCards({
    items: Engine.DEFAULT_UGLY_CHRISTMAS_ITEMS,
    cardCount: 2,
    gridSize: 4,
    includeFreeSpace: false,
    dontRandomize: true
  });

  for (const folder of folders) {
    const jsonPath = path.join(designsDir, folder.name, 'design.json');
    assert.ok(fs.existsSync(jsonPath), `Missing design.json in ${folder.name}`);
    const design = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    assert.ok(design.id && design.name, `Invalid metadata in ${folder.name}`);

    // Render normal, humanBingo, sameFontSize, allOnOneLine, columnHeaders
    const opts = {
      title: Engine.DEFAULT_TITLE,
      humanBingo: true,
      humanBingoLine: true,
      sameFontSize: true,
      allOnOneLine: false,
      showColumnHeaders: true,
      columnHeadersText: 'X M A S',
      footerText: 'Test Footer',
      showCardNumber: true
    };
    const uniform = Renderer.computeUniformFontSize(gen.cards, design, opts);
    assert.ok(typeof uniform === 'number' && uniform >= 6);

    const svg = Renderer.renderCardSvg(gen.cards[0], design, opts, uniform);
    assert.ok(svg.startsWith('<svg '), `SVG start invalid for ${design.id}`);
    assert.ok(svg.endsWith('</svg>'), `SVG end invalid for ${design.id}`);
    assert.ok(!svg.includes('<pattern '), `Must not use <pattern> (causes low-DPI print blur) in ${design.id}`);
    assert.ok(!svg.includes('<filter '), `Must not use <filter> (causes Adobe Reader lag) in ${design.id}`);
    assert.ok(svg.includes('Kartoffelsalat'), `Expected cell text in SVG for ${design.id}`);
    assert.ok(svg.includes('Karte #1'), `Expected card number in SVG for ${design.id}`);
  }
});

test('allOnOneLine renders each non-empty cell as a single SVG text line', () => {
  const design = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'designs', 'ugly-christmas', 'design.json'), 'utf8')
  );
  const gen = Engine.generateCards({
    items: Engine.DEFAULT_UGLY_CHRISTMAS_ITEMS,
    cardCount: 1,
    gridSize: 4,
    dontRandomize: true
  });
  const opts = {
    title: 'Einzeilig Test',
    allOnOneLine: true,
    sameFontSize: false,
    humanBingo: false
  };
  const svg = Renderer.renderCardSvg(gen.cards[0], design, opts, null);
  // Every prompt should appear intact on a single line (not split across tspans/texts)
  assert.ok(
    svg.includes('>Trägt heute weihnachtliche Socken.</text>'),
    'Expected single-line intact prompt text'
  );
  assert.ok(
    svg.includes('>Schwitzt in seinem Pulli jetzt schon wie in einer Sauna.</text>'),
    'Expected longer prompt intact on single line'
  );
  assert.ok(
    svg.includes('text-rendering="geometricPrecision"'),
    'Expected geometricPrecision text rendering for consistent Windows font hinting'
  );
});

test('all 21 font presets are grouped and all bundled font files exist on disk', () => {
  assert.ok(Object.keys(Renderer.FONT_PRESETS).length >= 21);
  assert.ok(Array.isArray(Renderer.FONT_GROUPS) && Renderer.FONT_GROUPS.length === 4);

  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'main.js'), 'utf8');
  const fontsDir = path.join(__dirname, '..', 'app', 'assets', 'fonts');
  const matches = [...mainSrc.matchAll(/file:\s*'([^']+)'/g)];
  assert.ok(matches.length >= 30, 'Expected font specs in main.js');
  for (const m of matches) {
    const fp = path.join(fontsDir, m[1]);
    assert.ok(fs.existsSync(fp), `Missing bundled font file: ${m[1]}`);
  }
});

test('computePrintPageLayout generates extended outer-edge crop marks that never overlap cards', () => {
  for (const cardsPerPage of [1, 2, 4]) {
    const layout = Engine.computePrintPageLayout(cardsPerPage, cardsPerPage, 'A4', true);
    assert.equal(layout.rects.length, cardsPerPage);
    assert.ok(layout.cropLines.length > 0, `Expected crop lines for ${cardsPerPage}-up`);

    // Every line must align with a card's outer edge and never enter any card's interior
    for (const l of layout.cropLines) {
      const isVert = Math.abs(l.x1 - l.x2) < 1e-6;
      const isHoriz = Math.abs(l.y1 - l.y2) < 1e-6;
      assert.ok(isVert || isHoriz, 'Crop line must be axis-aligned');

      for (const r of layout.rects) {
        if (isVert && l.x1 > r.x + 0.5 && l.x1 < r.x + r.w - 0.5) {
          const overlapsY = l.y2 > r.y + 0.1 && l.y1 < r.y + r.h - 0.1;
          assert.equal(overlapsY, false, 'Vertical crop mark must never cross card interior');
        }
        if (isHoriz && l.y1 > r.y + 0.5 && l.y1 < r.y + r.h - 0.5) {
          const overlapsX = l.x2 > r.x + 0.1 && l.x1 < r.x + r.w - 0.1;
          assert.equal(overlapsX, false, 'Horizontal crop mark must never cross card interior');
        }
      }
    }

    const noMarks = Engine.computePrintPageLayout(cardsPerPage, cardsPerPage, 'A4', false);
    assert.equal(noMarks.cropLines.length, 0);
  }
});

/**
 * Pure Bingo Card Generation Engine
 * Supports: Auto/Custom Grid Size, Free Space, Fisher-Yates Randomization,
 * Unique Card Deduplication, Don't Randomize, and Call Sheet generation.
 * Works in both Electron Renderer (window.BingoEngine) and Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BingoEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_UGLY_CHRISTMAS_ITEMS = [
    'Hat den heutigen Ugly Sweater selbst gebastelt oder nur ausgeliehen.',
    'Hat einen Lieblings-Weihnachtsfilm, der objektiv gesehen kompletter Trash ist.',
    'Schwitzt in seinem Pulli jetzt schon wie in einer Sauna.',
    'Weiß nicht mal genau, was überhaupt auf dem eigenen Pulli abgebildet ist.',
    'Lässt Weihnachtsdeko regelmäßig bis mindestens Februar (oder das ganze Jahr) hängen.',
    'Trägt heute weihnachtliche Socken.',
    'Hat ein skurriles Familien-Weihnachtsritual, das Außenstehende extrem weird finden.',
    'Hat beim Schrottwichteln schon mal echten Müll verschenkt.',
    'Hat schon mal ein Geschenk heimlich weiterverschenkt.',
    'Kauft Weihnachtsgeschenke traditionell erst am 23. oder 24. Dezember.',
    'Findet Plastik-Weihnachtsbäume besser als echte.',
    'Schummelt beim Adventskalender und macht Türchen zu früh auf.',
    'Hält „Kartoffelsalat mit Würstchen“ an Heiligabend für ein Verbrechen (oder verteidigt es bis aufs Blut).',
    'Kennt bei einem deutschen Weihnachtslied mehr als nur die erste Strophe.',
    'Hat dieses Jahr schon vor dem 1. November Spekulatius oder Lebkuchen gegessen.',
    'Trägt heute einen Pulli, der blinkt, leuchtet, klimpert oder 3D-Elemente hat.'
  ];

  const DEFAULT_TITLE = 'Großes Ugly Christmas\nSweater Party Bingo';

  const DEFAULT_COLUMN_HEADERS = {
    2: ['H', 'O'],
    3: ['H', 'O', '!'],
    4: ['X', 'M', 'A', 'S'],
    5: ['B', 'I', 'N', 'G', 'O'],
    6: ['F', 'E', 'S', 'T', 'I', 'V']
  };

  /**
   * Parse multiline input where each non-empty line corresponds to one Bingo square.
   * @param {string} rawText
   * @returns {string[]}
   */
  function parseItems(rawText) {
    if (typeof rawText !== 'string') return [];
    return rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  /**
   * Resolve 'auto' or numeric grid size to an integer between 2 and 6.
   * @param {string|number} gridSizeSetting
   * @param {number} itemCount
   * @param {boolean} includeFreeSpace
   * @returns {number}
   */
  function resolveGridSize(gridSizeSetting, itemCount, includeFreeSpace) {
    if (gridSizeSetting !== 'auto' && gridSizeSetting !== undefined && gridSizeSetting !== null) {
      const parsed = parseInt(gridSizeSetting, 10);
      if (parsed >= 2 && parsed <= 6) return parsed;
    }
    const effective = itemCount + (includeFreeSpace ? 1 : 0);
    if (effective <= 9) return 3;
    if (effective <= 16) return 4;
    return 5;
  }

  /**
   * Fast, high-quality deterministic PRNG (Mulberry32).
   * @param {number} seed
   * @returns {function(): number}
   */
  function createRng(seed) {
    let a = (seed >>> 0) || 1;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Generate a fresh random seed.
   * @returns {number}
   */
  function createRandomSeed() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] || 1;
    }
    return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
  }

  /**
   * Fisher-Yates shuffle returning a new array.
   * @template T
   * @param {T[]} arr
   * @param {function(): number} rng
   * @returns {T[]}
   */
  function shuffle(arr, rng) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * Choose the free-space index for a given grid size.
   * Odd grids (3x3, 5x5): exact center square.
   * Even grids (2x2, 4x4, 6x6): fixed inner center when not randomizing,
   * or randomly chosen among the 4 inner center cells when randomizing.
   */
  function pickFreeSpaceIndex(size, dontRandomize, rng) {
    const total = size * size;
    if (size % 2 === 1) {
      return Math.floor(total / 2);
    }
    const r0 = size / 2 - 1;
    const c0 = size / 2 - 1;
    const centerCandidates = [
      r0 * size + c0,
      r0 * size + (c0 + 1),
      (r0 + 1) * size + c0,
      (r0 + 1) * size + (c0 + 1)
    ];
    if (dontRandomize) {
      return centerCandidates[0];
    }
    return centerCandidates[Math.floor(rng() * centerCandidates.length)];
  }

  /**
   * Build a single Bingo card cell array.
   */
  function buildSingleCard(items, size, includeFreeSpace, freeSpaceText, dontRandomize, rng) {
    const totalCells = size * size;
    const freeIndex = includeFreeSpace ? pickFreeSpaceIndex(size, dontRandomize, rng) : -1;
    const needed = totalCells - (includeFreeSpace ? 1 : 0);

    const pool = dontRandomize ? items.slice(0, needed) : shuffle(items, rng).slice(0, needed);
    const cells = [];
    let poolIdx = 0;

    for (let idx = 0; idx < totalCells; idx++) {
      if (idx === freeIndex) {
        cells.push({
          text: freeSpaceText || 'FREI',
          isFree: true
        });
      } else {
        cells.push({
          text: poolIdx < pool.length ? pool[poolIdx++] : '',
          isFree: false
        });
      }
    }

    return {
      size,
      cells,
      signature: cells.map((c) => (c.isFree ? '__FREE__' : c.text)).join('\x1f')
    };
  }

  /**
   * Generate a set of Bingo cards along with metadata and a shuffled call sheet.
   * @param {object} config
   */
  function generateCards(config) {
    const items = Array.isArray(config.items) ? config.items : parseItems(config.rawText || '');
    const includeFreeSpace = Boolean(config.includeFreeSpace);
    const freeSpaceText =
      typeof config.freeSpaceText === 'string' && config.freeSpaceText.trim().length > 0
        ? config.freeSpaceText.trim()
        : 'FREI';
    const dontRandomize = Boolean(config.dontRandomize);
    const size = resolveGridSize(config.gridSize, items.length, includeFreeSpace);
    const totalCells = size * size;
    const neededItems = totalCells - (includeFreeSpace ? 1 : 0);
    const cardCount = Math.max(1, Math.min(200, parseInt(config.cardCount, 10) || 1));
    const seed = typeof config.seed === 'number' ? config.seed : createRandomSeed();
    const rng = createRng(seed);

    const cards = [];
    const seenSignatures = new Set();

    for (let i = 0; i < cardCount; i++) {
      let card = null;
      const maxAttempts = dontRandomize ? 1 : 40;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const candidate = buildSingleCard(
          items,
          size,
          includeFreeSpace,
          freeSpaceText,
          dontRandomize,
          rng
        );
        card = candidate;
        if (dontRandomize || !seenSignatures.has(candidate.signature)) {
          seenSignatures.add(candidate.signature);
          break;
        }
      }
      cards.push({
        index: i + 1,
        size: card.size,
        cells: card.cells
      });
    }

    const callSheet = dontRandomize ? items.slice() : shuffle(items, createRng(seed ^ 0x9e3779b9));

    const warnings = [];
    if (items.length < neededItems) {
      warnings.push({
        type: 'insufficient-items',
        needed: neededItems,
        provided: items.length,
        missing: neededItems - items.length
      });
    }
    if (includeFreeSpace && size % 2 === 0) {
      warnings.push({
        type: 'even-free-space',
        size
      });
    }

    return {
      cards,
      callSheet,
      size,
      totalCells,
      neededItems,
      itemCount: items.length,
      uniqueCount: dontRandomize ? 1 : seenSignatures.size,
      seed,
      warnings
    };
  }

  /**
   * Parse custom column headers string (e.g. "B I N G O" or "B,I,N,G,O" or "BINGO") into `size` labels.
   */
  function resolveColumnHeaders(input, size) {
    const fallback = DEFAULT_COLUMN_HEADERS[size] || Array.from({ length: size }, (_, i) => String(i + 1));
    if (!input || typeof input !== 'string' || !input.trim()) {
      return fallback.slice(0, size);
    }
    const trimmed = input.trim();
    let parts;
    if (trimmed.includes(',')) {
      parts = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (trimmed.includes(' ')) {
      parts = trimmed.split(/\s+/).filter(Boolean);
    } else {
      parts = Array.from(trimmed);
    }
    const result = [];
    for (let i = 0; i < size; i++) {
      result.push(parts[i] || fallback[i] || '');
    }
    return result;
  }

  return {
    DEFAULT_UGLY_CHRISTMAS_ITEMS,
    DEFAULT_TITLE,
    DEFAULT_COLUMN_HEADERS,
    parseItems,
    resolveGridSize,
    createRng,
    createRandomSeed,
    shuffle,
    pickFreeSpaceIndex,
    generateCards,
    resolveColumnHeaders
  };
});

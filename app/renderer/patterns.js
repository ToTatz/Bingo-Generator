/**
 * Hand-crafted SVG Vector Patterns, Banner Shapes & Festive Decorations
 * Used by BingoCardRenderer and Design Editor.
 * Every visual element is 100% pure vector SVG for razor-sharp preview, PDF & 300-DPI PNG output.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BingoPatterns = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PATTERN_LIST = [
    { id: 'christmas-silhouettes', label: 'Weihnachts-Silhouetten (Ugly Sweater)' },
    { id: 'snowflakes', label: 'Schneeflocken' },
    { id: 'confetti', label: 'Party-Konfetti & Sterne' },
    { id: 'stars', label: 'Sterne & Funkeln' },
    { id: 'botanical', label: 'Zweige & Blätter' },
    { id: 'plaid', label: 'Winter-Karo (Plaid)' },
    { id: 'dots', label: 'Polka-Punkte' },
    { id: 'diagonal-stripes', label: 'Diagonale Streifen' },
    { id: 'none', label: 'Kein Muster (Vollfarbe / Verlauf)' }
  ];

  const BANNER_STYLES = [
    { id: 'ribbon-3d', label: '3D-Schleifenbanner (Ribbon)' },
    { id: 'rounded-pill', label: 'Abgerundetes Banner' },
    { id: 'classic-frame', label: 'Klassischer Doppelrahmen' },
    { id: 'flat-bar', label: 'Moderner Kopfbalken' },
    { id: 'minimal', label: 'Ohne Banner (Nur Text)' }
  ];

  const DECORATION_LIST = [
    { id: 'holly-left', label: 'Stechpalme oben links (Holly)' },
    { id: 'holly-both', label: 'Stechpalme links & rechts' },
    { id: 'snowflakes-corners', label: 'Schneeflocken am Banner' },
    { id: 'stars-corners', label: 'Goldene Sterne am Banner' },
    { id: 'botanical-corners', label: 'Botanische Zweige' },
    { id: 'none', label: 'Keine Dekoration' }
  ];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Darken or lighten a hex color by delta (-1..1).
   */
  function shadeHex(hex, percent) {
    if (!hex || typeof hex !== 'string') return '#888888';
    const clean = hex.replace('#', '').trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
    const num = parseInt(clean, 16);
    let r = (num >> 16) & 255;
    let g = (num >> 8) & 255;
    let b = num & 255;
    if (percent < 0) {
      const f = 1 + percent;
      r = Math.round(r * f);
      g = Math.round(g * f);
      b = Math.round(b * f);
    } else {
      r = Math.round(r + (255 - r) * percent);
      g = Math.round(g + (255 - g) * percent);
      b = Math.round(b + (255 - b) * percent);
    }
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Build an SVG <pattern> definition string for a given pattern type.
   */
  function buildPatternDef(patternId, patternType, color, opacity, bgColor) {
    const c = esc(color || '#ffffff');
    const bg = esc(bgColor || '#c01525');
    const op = typeof opacity === 'number' ? opacity : 0.92;

    switch (patternType) {
      case 'christmas-silhouettes': {
        // Dense festive holiday silhouette tile (196 x 196) matching the Ugly Christmas Sweater image:
        // Carefully distributed so reindeer, trees, gifts, sleighs, rocking horses, bells,
        // snowflakes, bows & leafy twigs all appear richly along all 4 visible red margins!
        return `
          <pattern id="${esc(patternId)}" width="196" height="196" patternUnits="userSpaceOnUse">
            <g fill="${c}" opacity="${op}">
              <!-- 1. Gift box with bow (left-top) -->
              <g transform="translate(24, 24) rotate(-14) scale(0.84)">
                <rect x="-15" y="-6" width="30" height="22" rx="2"/>
                <rect x="-17" y="-12" width="34" height="7" rx="1.5"/>
                <rect x="-2.5" y="-12" width="5" height="28" fill="${bg}"/>
                <rect x="-15" y="2" width="30" height="4" fill="${bg}"/>
                <path d="M0,-12 C-9,-22 -16,-14 -4,-11 M0,-12 C9,-22 16,-14 4,-11" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>
              </g>

              <!-- 2. Santa's sleigh (top-center) -->
              <g transform="translate(88, 22) rotate(-6) scale(0.82)">
                <path d="M-24,6 C-24,-6 -16,-11 -9,-8 C-4,-6 -3,0 6,0 C13,0 16,-8 14,-15 C19,-14 23,-8 22,2 C21,9 14,12 4,12 L-16,12 C-21,12 -24,9 -24,6 Z"/>
                <path d="M-27,17 L18,17 C24,17 28,12 26,6" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>
                <line x1="-14" y1="11" x2="-14" y2="17" stroke="${c}" stroke-width="2.6"/>
                <line x1="8" y1="11" x2="8" y2="17" stroke="${c}" stroke-width="2.6"/>
              </g>

              <!-- 3. Rocking horse (top-right, visible on right edge!) -->
              <g transform="translate(160, 26) rotate(7) scale(0.86)">
                <path d="M-14,2 C-10,-4 2,-5 8,-2 C11,-8 14,-14 19,-13 C23,-12 22,-7 18,-5 C15,-3 14,2 12,6 L-12,6 Z"/>
                <path d="M-14,2 C-19,0 -22,6 -18,9 C-16,7 -14,5 -13,4 Z"/>
                <line x1="-10" y1="5" x2="-13" y2="15" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
                <line x1="9" y1="5" x2="12" y2="15" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
                <path d="M-24,13 Q0,23 24,13" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>
              </g>

              <!-- 4. Prancing reindeer (mid-left, visible along left margin!) -->
              <g transform="translate(38, 78) rotate(-8) scale(0.84)">
                <path d="M-18,2 C-12,-4 2,-5 10,-2 C14,-8 16,-14 21,-16 C25,-17 27,-13 24,-10 C20,-7 18,-3 16,3 C14,8 4,9 -6,8 C-14,8 -20,6 -18,2 Z"/>
                <path d="M-18,2 L-23,-2 L-19,5 Z"/>
                <path d="M12,4 L21,15 L18,17 L9,6 M8,6 L11,20 L8,20 L5,7 M-10,6 L-16,20 L-19,19 L-13,5 M-14,5 L-24,14 L-26,12 L-17,3"/>
                <path d="M19,-15 L15,-25 M16,-21 L11,-23 M18,-19 L22,-24 M22,-15 L26,-23 M24,-20 L29,-20" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
              </g>

              <!-- 5. Pine tree (center) -->
              <g transform="translate(108, 76) rotate(4) scale(0.86)">
                <polygon points="0,-28 -11,-11 -5,-11 -16,5 -8,5 -21,21 21,21 8,5 16,5 5,-11 11,-11"/>
                <rect x="-4" y="20" width="8" height="7" rx="1"/>
              </g>

              <!-- 6. Christmas bell with bow (mid-right) -->
              <g transform="translate(170, 84) rotate(12) scale(0.82)">
                <path d="M0,-14 C-9,-14 -12,-5 -14,5 C-15,9 -18,12 -19,14 L19,14 C18,12 15,9 14,5 C12,-5 9,-14 0,-14 Z"/>
                <circle cx="0" cy="17" r="4"/>
                <path d="M0,-15 C-8,-23 -15,-17 -6,-13 M0,-15 C8,-23 15,-17 6,-13" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/>
                <circle cx="0" cy="-14" r="2.6"/>
              </g>

              <!-- 7. Pine tree (lower-left, prominent on left margin!) -->
              <g transform="translate(30, 140) rotate(-3) scale(0.92)">
                <polygon points="0,-26 -10,-10 -5,-10 -15,4 -7,4 -20,19 20,19 7,4 15,4 5,-10 10,-10"/>
                <rect x="-3.8" y="18" width="7.6" height="6.5" rx="1"/>
              </g>

              <!-- 8. Leafy berry sprig (lower-center) -->
              <g transform="translate(96, 134) rotate(-26) scale(0.86)">
                <path d="M-22,2 Q0,-4 24,2" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>
                <ellipse cx="-14" cy="-5" rx="6" ry="3" transform="rotate(-35 -14 -5)"/>
                <ellipse cx="-12" cy="7" rx="6" ry="3" transform="rotate(35 -12 7)"/>
                <ellipse cx="0" cy="-6" rx="6.5" ry="3.2" transform="rotate(-30 0 -6)"/>
                <ellipse cx="2" cy="7" rx="6.5" ry="3.2" transform="rotate(30 2 7)"/>
                <ellipse cx="14" cy="-4" rx="6" ry="3" transform="rotate(-25 14 -4)"/>
                <ellipse cx="15" cy="7" rx="6" ry="3" transform="rotate(25 15 7)"/>
                <circle cx="25" cy="2" r="3"/>
              </g>

              <!-- 9. Prancing reindeer 2 (lower-right, visible on right edge!) -->
              <g transform="translate(158, 142) rotate(6) scale(-0.84, 0.84)">
                <path d="M-18,2 C-12,-4 2,-5 10,-2 C14,-8 16,-14 21,-16 C25,-17 27,-13 24,-10 C20,-7 18,-3 16,3 C14,8 4,9 -6,8 C-14,8 -20,6 -18,2 Z"/>
                <path d="M-18,2 L-23,-2 L-19,5 Z"/>
                <path d="M12,4 L21,15 L18,17 L9,6 M8,6 L11,20 L8,20 L5,7 M-10,6 L-16,20 L-19,19 L-13,5 M-14,5 L-24,14 L-26,12 L-17,3"/>
                <path d="M19,-15 L15,-25 M16,-21 L11,-23 M18,-19 L22,-24 M22,-15 L26,-23 M24,-20 L29,-20" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
              </g>

              <!-- 10. Ribbon Bow (bottom-left) -->
              <g transform="translate(62, 178) rotate(-10) scale(0.78)">
                <path d="M0,0 C-12,-12 -22,-4 -16,5 C-11,10 -4,5 0,2 Z"/>
                <path d="M0,0 C12,-12 22,-4 16,5 C11,10 4,5 0,2 Z"/>
                <path d="M-3,3 L-13,18 L-6,16 L-1,5 Z"/>
                <path d="M3,3 L13,18 L6,16 L1,5 Z"/>
                <circle cx="0" cy="1" r="3.5"/>
              </g>

              <!-- 11. Delicate Snowflake (bottom-center & mid-top) -->
              <g transform="translate(124, 174) scale(0.84)" stroke="${c}" stroke-width="2.2" stroke-linecap="round">
                <line x1="0" y1="-15" x2="0" y2="15"/>
                <line x1="-13" y1="-7.5" x2="13" y2="7.5"/>
                <line x1="-13" y1="7.5" x2="13" y2="-7.5"/>
                <path d="M-3,-11 L0,-8 L3,-11 M-3,11 L0,8 L3,11" fill="none" stroke-width="1.6"/>
                <circle cx="0" cy="0" r="2.5" fill="${c}" stroke="none"/>
              </g>
              <g transform="translate(58, 44) scale(0.7)" stroke="${c}" stroke-width="2.2" stroke-linecap="round">
                <line x1="0" y1="-14" x2="0" y2="14"/>
                <line x1="-12" y1="-7" x2="12" y2="7"/>
                <line x1="-12" y1="7" x2="12" y2="-7"/>
                <circle cx="0" cy="0" r="2.4" fill="${c}" stroke="none"/>
              </g>

              <!-- 12. Gift box 2 (bottom-right) -->
              <g transform="translate(180, 178) rotate(12) scale(0.74)">
                <rect x="-15" y="-6" width="30" height="22" rx="2"/>
                <rect x="-17" y="-12" width="34" height="7" rx="1.5"/>
                <rect x="-2.5" y="-12" width="5" height="28" fill="${bg}"/>
                <rect x="-15" y="2" width="30" height="4" fill="${bg}"/>
                <path d="M0,-12 C-9,-22 -16,-14 -4,-11 M0,-12 C9,-22 16,-14 4,-11" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>
              </g>

              <!-- Subtle stars & snow dots filling gaps evenly -->
              <polygon points="130,36 132,41 137,41 133,44 135,49 130,46 125,49 127,44 123,41 128,41"/>
              <polygon points="14,174 16,179 21,179 17,182 19,187 14,184 9,187 11,182 7,179 12,179"/>
              <circle cx="72" cy="108" r="2.4"/>
              <circle cx="136" cy="106" r="2.2"/>
              <circle cx="12" cy="108" r="2.2"/>
              <circle cx="190" cy="54" r="2.1"/>
              <circle cx="96" cy="186" r="2.2"/>
            </g>
          </pattern>
        `;
      }

      case 'snowflakes':
        return `
          <pattern id="${esc(patternId)}" width="140" height="140" patternUnits="userSpaceOnUse">
            <g stroke="${c}" fill="${c}" opacity="${op}">
              <g transform="translate(34, 34)" stroke-width="2" stroke-linecap="round">
                <line x1="0" y1="-18" x2="0" y2="18"/>
                <line x1="-15.6" y1="-9" x2="15.6" y2="9"/>
                <line x1="-15.6" y1="9" x2="15.6" y2="-9"/>
                <path d="M-4,-13 L0,-9 L4,-13 M-4,13 L0,9 L4,13" fill="none" stroke-width="1.6"/>
                <path d="M-13,-3 L-8,-5 L-9,-10 M13,3 L8,5 L9,10" fill="none" stroke-width="1.6"/>
                <path d="M-13,3 L-8,5 L-9,10 M13,-3 L8,-5 L9,-10" fill="none" stroke-width="1.6"/>
                <circle cx="0" cy="0" r="2.6" stroke="none"/>
              </g>
              <g transform="translate(104, 98) scale(0.85) rotate(15)" stroke-width="2" stroke-linecap="round">
                <line x1="0" y1="-16" x2="0" y2="16"/>
                <line x1="-14" y1="-8" x2="14" y2="8"/>
                <line x1="-14" y1="8" x2="14" y2="-8"/>
                <circle cx="0" cy="0" r="2.4" stroke="none"/>
              </g>
              <g transform="translate(104, 28) scale(0.5)" stroke-width="2.2" stroke-linecap="round">
                <line x1="0" y1="-14" x2="0" y2="14"/>
                <line x1="-12" y1="-7" x2="12" y2="7"/>
                <line x1="-12" y1="7" x2="12" y2="-7"/>
              </g>
              <g transform="translate(30, 108) scale(0.55)" stroke-width="2.2" stroke-linecap="round">
                <line x1="0" y1="-14" x2="0" y2="14"/>
                <line x1="-12" y1="-7" x2="12" y2="7"/>
                <line x1="-12" y1="7" x2="12" y2="-7"/>
              </g>
              <circle cx="72" cy="64" r="3" stroke="none"/>
              <circle cx="12" cy="70" r="2.2" stroke="none"/>
              <circle cx="128" cy="58" r="2.4" stroke="none"/>
              <circle cx="68" cy="126" r="2.2" stroke="none"/>
              <circle cx="72" cy="14" r="2" stroke="none"/>
            </g>
          </pattern>
        `;

      case 'confetti':
        return `
          <pattern id="${esc(patternId)}" width="150" height="150" patternUnits="userSpaceOnUse">
            <g opacity="${op}">
              <rect x="18" y="20" width="12" height="5" rx="2" fill="${c}" transform="rotate(28 24 22)"/>
              <rect x="92" y="18" width="14" height="5" rx="2" fill="#f59e0b" transform="rotate(-35 99 20)"/>
              <rect x="54" y="68" width="12" height="5" rx="2" fill="#38bdf8" transform="rotate(52 60 70)"/>
              <rect x="122" y="88" width="13" height="5" rx="2" fill="#f43f5e" transform="rotate(-18 128 90)"/>
              <rect x="26" y="114" width="13" height="5" rx="2" fill="#a78bfa" transform="rotate(14 32 116)"/>
              <polygon points="75,26 77.5,33 85,33 79,37.5 81.5,45 75,40.5 68.5,45 71,37.5 65,33 72.5,33" fill="${c}"/>
              <polygon points="122,36 124,41 129,41 125,44 126.5,49 122,46 117.5,49 119,44 115,41 120,41" fill="#fde047"/>
              <polygon points="88,112 90.5,118 97,118 92,122 94,128 88,124 82,128 84,122 79,118 85.5,118" fill="${c}"/>
              <circle cx="38" cy="58" r="3.5" fill="#fde047"/>
              <circle cx="106" cy="64" r="3" fill="${c}"/>
              <circle cx="16" cy="90" r="3" fill="#34d399"/>
              <circle cx="62" cy="136" r="3.2" fill="#f43f5e"/>
              <circle cx="138" cy="132" r="2.8" fill="#38bdf8"/>
            </g>
          </pattern>
        `;

      case 'stars':
        return `
          <pattern id="${esc(patternId)}" width="120" height="120" patternUnits="userSpaceOnUse">
            <g fill="${c}" opacity="${op}">
              <polygon points="28,14 31,23 40,23 33,28 35,37 28,32 21,37 23,28 16,23 25,23"/>
              <polygon points="90,64 93,73 102,73 95,78 97,87 90,82 83,87 85,78 78,73 87,73"/>
              <path d="M88,16 L90,24 L98,26 L90,28 L88,36 L86,28 L78,26 L86,24 Z"/>
              <path d="M28,74 L30,82 L38,84 L30,86 L28,94 L26,86 L18,84 L26,82 Z"/>
              <circle cx="58" cy="48" r="2.5"/>
              <circle cx="12" cy="54" r="2"/>
              <circle cx="108" cy="108" r="2.4"/>
              <circle cx="56" cy="104" r="2"/>
            </g>
          </pattern>
        `;

      case 'botanical':
        return `
          <pattern id="${esc(patternId)}" width="160" height="160" patternUnits="userSpaceOnUse">
            <g fill="${c}" stroke="${c}" opacity="${op}">
              <g transform="translate(42, 46) rotate(-32)">
                <path d="M-28,0 Q0,-8 30,0" fill="none" stroke-width="2" stroke-linecap="round"/>
                <ellipse cx="-16" cy="-7" rx="8" ry="3.5" transform="rotate(-34 -16 -7)" stroke="none"/>
                <ellipse cx="-12" cy="8" rx="8" ry="3.5" transform="rotate(34 -12 8)" stroke="none"/>
                <ellipse cx="4" cy="-8" rx="8.5" ry="3.6" transform="rotate(-28 4 -8)" stroke="none"/>
                <ellipse cx="6" cy="8" rx="8.5" ry="3.6" transform="rotate(28 6 8)" stroke="none"/>
                <ellipse cx="22" cy="-5" rx="7" ry="3.2" transform="rotate(-20 22 -5)" stroke="none"/>
              </g>
              <g transform="translate(120, 118) rotate(142)">
                <path d="M-26,0 Q0,-7 28,0" fill="none" stroke-width="2" stroke-linecap="round"/>
                <ellipse cx="-14" cy="-6" rx="7.5" ry="3.2" transform="rotate(-32 -14 -6)" stroke="none"/>
                <ellipse cx="-10" cy="7" rx="7.5" ry="3.2" transform="rotate(32 -10 7)" stroke="none"/>
                <ellipse cx="6" cy="-7" rx="8" ry="3.4" transform="rotate(-25 6 -7)" stroke="none"/>
                <ellipse cx="8" cy="7" rx="8" ry="3.4" transform="rotate(25 8 7)" stroke="none"/>
              </g>
              <circle cx="118" cy="36" r="3" stroke="none"/>
              <circle cx="126" cy="42" r="2.2" stroke="none"/>
              <circle cx="34" cy="126" r="3" stroke="none"/>
              <circle cx="42" cy="120" r="2.2" stroke="none"/>
            </g>
          </pattern>
        `;

      case 'plaid':
        return `
          <pattern id="${esc(patternId)}" width="80" height="80" patternUnits="userSpaceOnUse">
            <g opacity="${op}">
              <rect x="0" y="0" width="80" height="22" fill="${c}" opacity="0.22"/>
              <rect x="0" y="0" width="22" height="80" fill="${c}" opacity="0.22"/>
              <line x1="0" y1="48" x2="80" y2="48" stroke="${c}" stroke-width="3" opacity="0.45"/>
              <line x1="48" y1="0" x2="48" y2="80" stroke="${c}" stroke-width="3" opacity="0.45"/>
              <line x1="0" y1="56" x2="80" y2="56" stroke="${c}" stroke-width="1.2" opacity="0.35"/>
              <line x1="56" y1="0" x2="56" y2="80" stroke="${c}" stroke-width="1.2" opacity="0.35"/>
            </g>
          </pattern>
        `;

      case 'dots':
        return `
          <pattern id="${esc(patternId)}" width="44" height="44" patternUnits="userSpaceOnUse">
            <g fill="${c}" opacity="${op}">
              <circle cx="11" cy="11" r="4"/>
              <circle cx="33" cy="33" r="4"/>
            </g>
          </pattern>
        `;

      case 'diagonal-stripes':
        return `
          <pattern id="${esc(patternId)}" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect x="0" y="0" width="14" height="36" fill="${c}" opacity="${op}"/>
          </pattern>
        `;

      case 'none':
      default:
        return '';
    }
  }

  /**
   * Build the top banner graphic (behind the title text).
   * Coordinates live inside the 800 x 960 card coordinate space.
   */
  function buildBannerSvg(bannerConfig, uid) {
    const style = (bannerConfig && bannerConfig.style) || 'ribbon-3d';
    const fill = (bannerConfig && bannerConfig.fill) || '#d59a4a';
    const fillEnd = (bannerConfig && bannerConfig.fillEnd) || shadeHex(fill, -0.14);
    const tailFill = (bannerConfig && bannerConfig.tailFill) || shadeHex(fill, -0.22);
    const borderColor = (bannerConfig && bannerConfig.borderColor) || shadeHex(fill, -0.32);
    const foldColor = shadeHex(fill, -0.45);
    const highlightColor = shadeHex(fill, 0.35);

    const gradId = `banner-grad-${uid}`;
    const tailGradId = `tail-grad-${uid}`;
    const shadowId = `banner-shadow-${uid}`;

    if (style === 'minimal') {
      return { defs: '', markup: '' };
    }

    const defs = `
      <linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${esc(shadeHex(fill, 0.1))}"/>
        <stop offset="50%" stop-color="${esc(fill)}"/>
        <stop offset="100%" stop-color="${esc(fillEnd)}"/>
      </linearGradient>
      <linearGradient id="${tailGradId}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${esc(tailFill)}"/>
        <stop offset="100%" stop-color="${esc(shadeHex(tailFill, -0.15))}"/>
      </linearGradient>
      <filter id="${shadowId}" x="-8%" y="-12%" width="116%" height="135%">
        <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000000" flood-opacity="0.34"/>
      </filter>
    `;

    if (style === 'ribbon-3d') {
      // Exact 3D notched ribbon matching the uploaded Ugly Christmas Sweater image
      const markup = `
        <g class="bingo-banner-ribbon" filter="url(#${shadowId})">
          <!-- Left notched ribbon tail -->
          <polygon points="8,58 76,58 76,178 8,178 28,118" fill="url(#${tailGradId})" stroke="${esc(borderColor)}" stroke-width="1.5"/>
          <!-- Right notched ribbon tail -->
          <polygon points="792,58 724,58 724,178 792,178 772,118" fill="url(#${tailGradId})" stroke="${esc(borderColor)}" stroke-width="1.5"/>
          <!-- Fold creases under main banner -->
          <polygon points="52,194 76,178 52,178" fill="${esc(foldColor)}"/>
          <polygon points="748,194 724,178 748,178" fill="${esc(foldColor)}"/>
          <!-- Main golden banner body -->
          <rect x="52" y="38" width="696" height="156" rx="4" fill="url(#${gradId})" stroke="${esc(borderColor)}" stroke-width="2"/>
          <!-- Soft metallic inner bevel highlight -->
          <line x1="56" y1="42" x2="744" y2="42" stroke="${esc(highlightColor)}" stroke-width="2.5" opacity="0.65"/>
          <line x1="56" y1="190" x2="744" y2="190" stroke="${esc(borderColor)}" stroke-width="1.5" opacity="0.5"/>
        </g>
      `;
      return { defs, markup };
    }

    if (style === 'rounded-pill') {
      const markup = `
        <g class="bingo-banner-pill" filter="url(#${shadowId})">
          <rect x="56" y="38" width="688" height="152" rx="28" fill="url(#${gradId})" stroke="${esc(borderColor)}" stroke-width="3"/>
          <rect x="64" y="46" width="672" height="136" rx="22" fill="none" stroke="${esc(highlightColor)}" stroke-width="1.5" opacity="0.55"/>
        </g>
      `;
      return { defs, markup };
    }

    if (style === 'classic-frame') {
      const markup = `
        <g class="bingo-banner-classic" filter="url(#${shadowId})">
          <rect x="62" y="36" width="676" height="154" rx="6" fill="url(#${gradId})" stroke="${esc(borderColor)}" stroke-width="3"/>
          <rect x="72" y="46" width="656" height="134" rx="3" fill="none" stroke="${esc(highlightColor)}" stroke-width="2" opacity="0.75"/>
          <!-- Corner diamonds -->
          <polygon points="72,46 80,46 72,54" fill="${esc(highlightColor)}" opacity="0.8"/>
          <polygon points="728,46 720,46 728,54" fill="${esc(highlightColor)}" opacity="0.8"/>
          <polygon points="72,180 80,180 72,172" fill="${esc(highlightColor)}" opacity="0.8"/>
          <polygon points="728,180 720,180 728,172" fill="${esc(highlightColor)}" opacity="0.8"/>
        </g>
      `;
      return { defs, markup };
    }

    // flat-bar
    const markup = `
      <g class="bingo-banner-flat">
        <rect x="0" y="0" width="800" height="202" fill="url(#${gradId})"/>
        <line x1="0" y1="202" x2="800" y2="202" stroke="${esc(borderColor)}" stroke-width="4"/>
      </g>
    `;
    return { defs, markup };
  }

  /**
   * Hand-crafted holly leaves + 3 glossy red berries sprig SVG group.
   * Uses a single clean transform so it renders identically across Chromium, PDF, Inkscape & ImageMagick.
   */
  function hollySprig(x, y, flipX) {
    const tf = flipX ? `translate(${x} ${y}) scale(-1 1)` : `translate(${x} ${y})`;
    return `
      <g transform="${tf}">
        <!-- Upper-right spiky holly leaf (pointing along banner top-left) -->
        <path d="M2,-2 C12,-20 26,-34 48,-40 C42,-26 48,-16 58,-8 C44,-2 38,8 34,20 C22,12 12,8 2,-2 Z"
              fill="#3d912f" stroke="#183c12" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M6,-3 Q26,-16 48,-24" fill="none" stroke="#83cc6a" stroke-width="1.8" stroke-linecap="round"/>
        <!-- Lower-left spiky holly leaf (overlapping left ribbon tail) -->
        <path d="M-2,2 C-20,6 -36,16 -52,30 C-38,28 -28,36 -24,48 C-14,36 -4,30 10,30 C4,20 2,12 -2,2 Z"
              fill="#47a136" stroke="#183c12" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M-4,5 Q-20,16 -40,26" fill="none" stroke="#8cd673" stroke-width="1.8" stroke-linecap="round"/>
        <!-- Small upper-left accent holly leaf -->
        <path d="M-4,-4 C-14,-20 -26,-28 -42,-26 C-34,-16 -36,-6 -44,2 C-30,4 -20,6 -4,-4 Z"
              fill="#2f7624" stroke="#183c12" stroke-width="2.4" stroke-linejoin="round"/>
        <!-- 3 glossy red berries -->
        <circle cx="-6" cy="4" r="9" fill="#d91c2b" stroke="#6c0d16" stroke-width="2.2"/>
        <circle cx="9" cy="1" r="9" fill="#e52434" stroke="#6c0d16" stroke-width="2.2"/>
        <circle cx="2" cy="14" r="9.2" fill="#cc1827" stroke="#6c0d16" stroke-width="2.2"/>
        <!-- Specular highlights on berries -->
        <circle cx="-9" cy="1" r="2.4" fill="#ffa3ab"/>
        <circle cx="6" cy="-2" r="2.4" fill="#ffa3ab"/>
        <circle cx="-1" cy="11" r="2.5" fill="#ffa3ab"/>
      </g>
    `;
  }

  function snowflakeOrnament(cx, cy, r, color) {
    const c = esc(color || '#ffffff');
    return `
      <g transform="translate(${cx}, ${cy})" stroke="${c}" stroke-width="2.4" stroke-linecap="round">
        <line x1="0" y1="${-r}" x2="0" y2="${r}"/>
        <line x1="${-r * 0.866}" y1="${-r * 0.5}" x2="${r * 0.866}" y2="${r * 0.5}"/>
        <line x1="${-r * 0.866}" y1="${r * 0.5}" x2="${r * 0.866}" y2="${-r * 0.5}"/>
        <circle cx="0" cy="0" r="${r * 0.18}" fill="${c}" stroke="none"/>
      </g>
    `;
  }

  function starOrnament(cx, cy, r, color) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.42;
      pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
    }
    return `<polygon points="${pts.join(' ')}" fill="${esc(color || '#fde047')}" stroke="#8c5a12" stroke-width="1.4"/>`;
  }

  /**
   * Build banner decorations (rendered above the banner so holly overlaps the corner cleanly).
   */
  function buildDecorationSvg(decorationType, accentColor) {
    switch (decorationType) {
      case 'holly-left':
        return `<g class="bingo-deco-holly">${hollySprig(68, 46, false)}</g>`;
      case 'holly-both':
        return `
          <g class="bingo-deco-holly">
            ${hollySprig(68, 46, false)}
            ${hollySprig(732, 46, true)}
          </g>
        `;
      case 'snowflakes-corners':
        return `
          <g class="bingo-deco-snow" opacity="0.92">
            ${snowflakeOrnament(82, 68, 22, accentColor || '#e0f2fe')}
            ${snowflakeOrnament(114, 48, 11, accentColor || '#bae6fd')}
            ${snowflakeOrnament(718, 68, 22, accentColor || '#e0f2fe')}
            ${snowflakeOrnament(686, 48, 11, accentColor || '#bae6fd')}
          </g>
        `;
      case 'stars-corners':
        return `
          <g class="bingo-deco-stars">
            ${starOrnament(84, 68, 20, accentColor || '#fde047')}
            ${starOrnament(114, 48, 10, accentColor || '#fef08a')}
            ${starOrnament(716, 68, 20, accentColor || '#fde047')}
            ${starOrnament(686, 48, 10, accentColor || '#fef08a')}
          </g>
        `;
      case 'botanical-corners':
        return `
          <g class="bingo-deco-botanical" fill="${esc(accentColor || '#5f7c58')}" stroke="${esc(accentColor || '#5f7c58')}">
            <g transform="translate(88, 66) rotate(-30) scale(1.2)">
              <path d="M-24,0 Q0,-8 28,2" fill="none" stroke-width="2.4" stroke-linecap="round"/>
              <ellipse cx="-14" cy="-7" rx="9" ry="4" transform="rotate(-34 -14 -7)" stroke="none"/>
              <ellipse cx="-10" cy="8" rx="9" ry="4" transform="rotate(34 -10 8)" stroke="none"/>
              <ellipse cx="6" cy="-7" rx="9" ry="4" transform="rotate(-25 6 -7)" stroke="none"/>
              <ellipse cx="8" cy="8" rx="9" ry="4" transform="rotate(25 8 8)" stroke="none"/>
            </g>
            <g transform="translate(712, 66) scale(-1.2, 1.2) rotate(-30)">
              <path d="M-24,0 Q0,-8 28,2" fill="none" stroke-width="2.4" stroke-linecap="round"/>
              <ellipse cx="-14" cy="-7" rx="9" ry="4" transform="rotate(-34 -14 -7)" stroke="none"/>
              <ellipse cx="-10" cy="8" rx="9" ry="4" transform="rotate(34 -10 8)" stroke="none"/>
              <ellipse cx="6" cy="-7" rx="9" ry="4" transform="rotate(-25 6 -7)" stroke="none"/>
              <ellipse cx="8" cy="8" rx="9" ry="4" transform="rotate(25 8 8)" stroke="none"/>
            </g>
          </g>
        `;
      case 'none':
      default:
        return '';
    }
  }

  return {
    PATTERN_LIST,
    BANNER_STYLES,
    DECORATION_LIST,
    shadeHex,
    buildPatternDef,
    buildBannerSvg,
    buildDecorationSvg
  };
});

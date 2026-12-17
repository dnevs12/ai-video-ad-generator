// Draws a simple branded product pack as SVG, used when there are no product photos.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FONT = `font-family="Bricolage" font-weight="800"`;

function label({ brand, descriptor, x, y, w, h, color, sub }) {
  const words = brand.split(/\s+/), lines = [];
  for (const word of words) {
    if (lines.length && (lines.at(-1) + ' ' + word).length <= 7) lines[lines.length - 1] += ' ' + word; else lines.push(word);
  }
  const longest = Math.max(...lines.map((l) => l.length));
  const size = Math.min(104, w / (longest * 0.58), (h * 0.7) / lines.length);
  const top = y + h / 2 - (lines.length - 1) * size * 0.46 - 10;
  const dsize = Math.min(27, w / (descriptor.length * 0.6));
  return lines.map((l, i) => `<text x="${x}" y="${top + i * size * 0.92}" font-size="${size}" fill="${color}" text-anchor="middle" dominant-baseline="middle" letter-spacing="-2" ${FONT}>${esc(l)}</text>`).join('') +
    `<text x="${x}" y="${top + (lines.length - 1) * size * 0.92 + size * 0.5 + 34}" font-size="${dsize}" fill="${sub}" text-anchor="middle" dominant-baseline="middle" font-family="Bricolage" font-weight="600">${esc(descriptor)}</text>`;
}

const waves = (y, color, w = 600) => [0, 1, 2].map((i) => {
  let d = `M-40 ${y + i * 38}`;
  for (let x = -40; x < w; x += 80) d += ` q20 -26 40 0 t40 0`;
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="13"/>`;
}).join('');

// Every pack uses a 480 x 800 drawing area.
const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Use the first colour that is readable on the label, else the most readable one.
const readable = (bg, options) => options.find((c) => ratio(bg, c) >= 3.5) ?? [...options].sort((a, b) => ratio(bg, b) - ratio(bg, a))[0];

export function packSvg(s) {
  const { main, pop, light, dark } = s.palette;
  const on = { bottle: dark, jar: dark }[s.package] ?? main;
  const L = (o) => label({ brand: s.brand, descriptor: s.descriptor, x: 240, color: readable(on, [light, dark]), sub: readable(on, [pop, light, dark]), ...o });
  const shade = `<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".16" stop-color="#fff" stop-opacity=".2"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
    <linearGradient id="mt" x1="0" x2="1"><stop offset="0" stop-color="#8d949c"/><stop offset=".25" stop-color="#f4f6f8"/><stop offset=".6" stop-color="#b9c0c7"/><stop offset="1" stop-color="#7a828b"/></linearGradient>`;
  const body = (d, inner) => `<clipPath id="b"><path d="${d}"/></clipPath><g clip-path="url(#b)"><rect width="480" height="800" fill="${main}"/>${inner}<rect width="480" height="800" fill="url(#sh)"/></g>`;
  const art = {
    can: () => `<path d="M98 70 Q98 42 130 40 H350 Q382 42 382 70 L402 112 H78Z" fill="url(#mt)"/><ellipse cx="240" cy="44" rx="112" ry="13" fill="#cfd5da"/><path d="M84 716 L112 764 H368 L396 716Z" fill="url(#mt)"/>` +
      body('M76 112 Q76 104 86 104 H394 Q404 104 404 112 V716 Q404 726 394 726 H86 Q76 726 76 716Z', waves(590, pop) + `<circle cx="338" cy="196" r="40" fill="${pop}"/>` + L({ y: 240, w: 270, h: 300 })),
    bottle: () => `<rect x="186" y="26" width="108" height="72" rx="12" fill="${dark}"/><rect x="196" y="94" width="88" height="26" fill="${pop}"/>` +
      body('M198 118 H282 V190 Q282 224 330 252 Q372 280 372 336 V736 Q372 772 336 772 H144 Q108 772 108 736 V336 Q108 280 150 252 Q198 224 198 190Z', `<rect y="330" width="480" height="330" fill="${dark}"/>` + waves(690, pop) + L({ y: 345, w: 226, h: 290 })),
    pouch: () => `<path d="M72 60 H408 V104 H72Z" fill="${dark}"/>` +
      body('M72 100 H408 Q398 300 412 470 Q424 640 408 760 H72 Q56 640 68 470 Q82 300 72 100Z', `<path d="M0 100H480V122H0Z" fill="#000" opacity=".2"/><circle cx="240" cy="660" r="150" fill="${pop}"/><path d="M0 660 H480 V800 H0Z" fill="${dark}" opacity=".85"/>` + L({ y: 170, w: 270, h: 300 })),
    box: () => `<path d="M64 130 L128 70 H440 L392 130Z" fill="${pop}"/><path d="M392 130 L440 70 V690 L392 754Z" fill="${dark}"/>` +
      body('M64 130 H392 V754 H64Z', waves(620, pop) + L({ x: 228, y: 220, w: 270, h: 300 })),
    jar: () => `<rect x="92" y="170" width="296" height="92" rx="16" fill="${dark}"/><rect x="92" y="230" width="296" height="12" fill="${pop}"/>` +
      body('M84 262 H396 Q420 270 420 310 V690 Q420 740 370 740 H110 Q60 740 60 690 V310 Q60 270 84 262Z', `<rect y="350" width="480" height="300" fill="${dark}"/>` + L({ y: 360, w: 290, h: 260 })),
    tube: () => `<rect x="150" y="690" width="180" height="82" rx="14" fill="${dark}"/>` +
      body('M92 44 H388 L352 694 H128Z', `<rect width="480" height="84" fill="${pop}"/>` + waves(570, pop) + L({ y: 190, w: 226, h: 290 })),
    phone: () => `<rect x="64" y="30" width="352" height="740" rx="58" fill="${dark}"/><clipPath id="b"><rect x="82" y="48" width="316" height="704" rx="42"/></clipPath><g clip-path="url(#b)"><rect width="480" height="800" fill="${light}"/><rect width="480" height="400" fill="${main}"/>` +
      L({ y: 110, w: 250, h: 220 }) + [0, 1, 2].map((i) => `<rect x="108" y="${432 + i * 88}" width="264" height="68" rx="18" fill="#fff"/><circle cx="144" cy="${466 + i * 88}" r="18" fill="${[pop, main, dark][i]}"/><rect x="178" y="${454 + i * 88}" width="${[150, 118, 136][i]}" height="10" rx="5" fill="${dark}" opacity=".75"/><rect x="178" y="${474 + i * 88}" width="${[90, 130, 80][i]}" height="8" rx="4" fill="${dark}" opacity=".3"/>`).join('') + '</g>',
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 800" class="pack"><defs>${shade}</defs>${art[s.package]()}</svg>`;
}

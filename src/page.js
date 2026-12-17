// Builds the animated page that HyperFrames turns into video frames.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './paths.js';
import { packSvg } from './pack.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const best = (bg, ...options) => options.sort((a, b) => contrast(bg, b) - contrast(bg, a))[0];

// Break a headline into lines that allow the largest type in the space given.
function setType(text, width, height, max) {
  const words = text.trim().split(/\s+/);
  let pick = null;
  for (let mask = 0; mask < 2 ** Math.min(words.length - 1, 9); mask++) {
    const lines = [[words[0]]];
    words.slice(1).forEach((w, i) => (mask >> i & 1 ? lines.push([w]) : lines.at(-1).push(w)));
    const chars = Math.max(...lines.map((l) => l.join(' ').length));
    const size = Math.min(max, width / (chars * 0.55), height / (lines.length * 0.92));
    if (!pick || size > pick.size + 0.5) pick = { size, lines };
  }
  return pick;
}
const headline = (text, { w, h, max, cls = '' }) => {
  const t = setType(text, w, h, max);
  return `<div class="head ${cls}" style="font-size:${t.size.toFixed(0)}px">${t.lines.map((l) => `<div class="ln">${l.map((x) => `<span class="w">${esc(x)}</span>`).join(' ')}</div>`).join('')}</div>`;
};

// Split at punctuation, then divide each phrase evenly so no word is left alone.
export function captionGroups(words, max = 19) {
  const phrases = [[]];
  for (const w of words) {
    phrases.at(-1).push(w);
    if (/[.!?,;:]$/.test(w.w) && !/^([a-z]\.)+$/i.test(w.w)) phrases.push([]);
  }
  const width = (g) => g.map((x) => x.w).join(' ').length;
  return phrases.filter((p) => p.length).flatMap((p) => {
    const n = p.length, cost = Array(n + 1).fill(Infinity), cut = Array(n + 1).fill(0), target = width(p) / Math.ceil(width(p) / max);
    cost[0] = 0;
    for (let i = 1; i <= n; i++) for (let j = 0; j < i; j++) {
      const len = width(p.slice(j, i));
      const c = cost[j] + (len - target) ** 2 + (len > max && i - j > 1 ? 1e6 : 0);
      if (c < cost[i]) { cost[i] = c; cut[i] = j; }
    }
    const out = [];
    for (let i = n; i > 0; i = cut[i]) out.unshift(p.slice(cut[i], i));
    return out;
  });
}

export function buildPage({ script: s, scenes, words, duration, photos, dir, concept }) {
  const { dark, light, main, pop } = s.palette;
  fs.copyFileSync(path.join(ROOT, 'node_modules/gsap/dist/gsap.min.js'), path.join(dir, 'gsap.min.js'));
  fs.copyFileSync(path.join(ROOT, 'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2'), path.join(dir, 'font.woff2'));
  const pics = photos.map((p, i) => {
    if (/\.heic$/i.test(p)) { const f = `photo${i}.jpg`; execFileSync('/usr/bin/sips', ['-s', 'format', 'jpeg', p, '--out', path.join(dir, f)], { stdio: 'ignore' }); return f; }
    const f = `photo${i}${path.extname(p).toLowerCase()}`; fs.copyFileSync(p, path.join(dir, f)); return f; });
  const svg = packSvg(s);
  const hero = (i, cls) => `<div class="hero ${cls}">${pics.length ? `<img src="${pics[i % pics.length]}" class="${pics[i % pics.length].endsWith('.png') ? 'cut' : 'photo'}">` : svg}</div>`;
  const icon = (n) => fs.readFileSync(path.join(ROOT, 'node_modules/lucide-static/icons', `${n}.svg`), 'utf8').replace(/<!--.*?-->/s, '');

  const bg = { hook: main, problem: light, product: pop, features: dark, cta: main };
  const ink = Object.fromEntries(Object.entries(bg).map(([k, c]) => [k, best(c, dark, light)]));
  const accent = Object.fromEntries(Object.entries(bg).map(([k, c]) => [k, best(c, ...[main, pop, dark, light].filter((x) => x !== c && x !== ink[k]))]));
  const inner = {
    hook: `<div class="disc"></div>${headline(s.hook.headline, { w: 880, h: 900, max: 290, cls: 'top' })}`,
    problem: `<div class="tags">${s.problem.items.map((x, i) => `<div class="tag t${i}" style="font-size:${Math.min(150, 760 / (x.length * 0.55)).toFixed(0)}px"><span>${esc(x)}</span><i></i></div>`).join('')}</div>`,
    product: `<div class="rays"></div>${headline(s.product.headline, { w: 880, h: 300, max: 150, cls: 'top' })}${hero(0, 'center')}`,
    features: `${hero(1, 'side')}<div class="rows">${s.features.items.map((x) => `<div class="row"><b>${icon(x.icon)}</b><span style="font-size:${Math.min(66, 450 / (Math.max(...x.text.split(/\s+/).map((q) => q.length), x.text.length / 2) * 0.56)).toFixed(0)}px">${esc(x.text)}</span></div>`).join('')}</div>`,
    cta: `${headline(s.cta.headline, { w: 880, h: 400, max: 190, cls: 'top' })}${hero(2, 'low')}<div class="btn">${esc(s.cta.button)}</div>`,
  };

  const groups = captionGroups(words);
  const data = {
    duration,
    scenes: scenes.map(({ type, start, end, cues }) => ({ type, start, end, cues })),
    caps: groups.map((g, i) => ({ a: g[0].start, b: Math.min(g.at(-1).end + 0.25, groups[i + 1]?.[0].start ?? duration), w: g.map((x) => x.start) })),
  };
  const capActive = [pop, main].find((c) => contrast(dark, c) >= 4.5) ?? light;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(s.brand)} ad</title>
<style>
@font-face{font-family:Bricolage;src:url(font.woff2) format("woff2");font-weight:200 800}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden;background:${dark}}
body{font-family:Bricolage,sans-serif;font-weight:800}
#stage{position:relative;width:1080px;height:1920px;overflow:hidden}
.scene{position:absolute;inset:0;overflow:hidden}
${Object.keys(bg).map((k) => `.${k}{background:${bg[k]};color:${ink[k]};--ac:${accent[k]};--bg:${bg[k]};--ink:${ink[k]}}`).join('\n')}
.head{position:absolute;left:80px;width:920px;line-height:.92;letter-spacing:-.035em}
.head.top{top:290px}.ln{white-space:nowrap}.w{display:inline-block}
.disc{position:absolute;width:1300px;height:1300px;border-radius:50%;left:260px;top:760px;background:var(--ac);opacity:.9}
.tags{position:absolute;left:80px;top:330px;width:920px;display:flex;flex-direction:column;gap:96px}
.tag{position:relative;align-self:flex-start;padding:54px 62px 66px;background:${dark};color:${light};border-radius:36px;line-height:1;letter-spacing:-.03em;white-space:nowrap}
.tag.t1{align-self:flex-end;background:${main};color:${best(main, dark, light)}}
.tag i{position:absolute;left:-18px;right:-18px;top:52%;height:20px;border-radius:10px;background:${pop};transform-origin:left center}
.rays{position:absolute;left:-560px;top:-50px;width:2200px;height:2200px;border-radius:50%;background:repeating-conic-gradient(${light} 0 9deg,transparent 9deg 24deg);opacity:.34}
.hero{position:absolute}.hero svg,.hero .cut{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 38px 34px rgba(0,0,0,.32))}
.hero .photo{display:block;width:100%;height:100%;object-fit:cover;border-radius:48px;box-shadow:0 38px 70px rgba(0,0,0,.35)}
.hero.center{left:${pics.length ? 210 : 290}px;top:${pics.length ? 640 : 570}px;width:${pics.length ? 660 : 500}px;height:${pics.length ? 690 : 790}px}
.hero.side{left:56px;top:${pics.length ? 400 : 370}px;width:${pics.length ? 400 : 430}px;height:${pics.length ? 780 : 820}px}
.hero.low{left:${pics.length ? 270 : 360}px;top:${pics.length ? 710 : 660}px;width:${pics.length ? 540 : 360}px;height:${pics.length ? 490 : 560}px}
.rows{position:absolute;left:510px;top:370px;width:470px;height:860px;display:flex;flex-direction:column;justify-content:space-around}
.row{display:flex;flex-direction:column;gap:18px;line-height:.98;letter-spacing:-.03em}
.row b{width:100px;height:100px;border-radius:28px;background:${pop};color:${best(pop, dark, light)};display:grid;place-items:center}
.row svg{width:60px;height:60px}
.btn{position:absolute;left:50%;top:1240px;margin-left:-320px;width:640px;text-align:center;padding:32px 20px 40px;border-radius:999px;background:${light};color:${dark};font-size:${Math.min(72, 560 / (s.cta.button.length * 0.56)).toFixed(0)}px;line-height:1;letter-spacing:-.02em}
.cap{position:absolute;left:0;width:1080px;top:1420px;text-align:center}
.cap>div{display:inline-block;padding:20px 34px 28px;border-radius:26px;background:${dark};color:${light};font-size:66px;line-height:1.05;letter-spacing:-.015em;white-space:nowrap}
.note{position:absolute;left:0;width:1080px;top:186px;text-align:center;font-size:28px;font-weight:600;color:${light}}
.note span{background:${dark};padding:8px 18px 11px;border-radius:12px}
</style></head><body>
<div id="stage" data-composition-id="ad" data-start="0" data-duration="${duration.toFixed(3)}" data-width="1080" data-height="1920" data-fps="30">
${scenes.map((x) => `<section class="scene ${x.type}" id="s-${x.type}">${inner[x.type]}</section>`).join('\n')}
${groups.map((g, i) => `<div class="cap" id="c${i}"><div>${g.map((x) => `<span>${esc(x.w)}</span>`).join(' ')}</div></div>`).join('\n')}
${concept ? '<div class="note"><span>Concept ad for a made-up brand</span></div>' : ''}
</div>
<script src="gsap.min.js"></script>
<script>
const D = ${JSON.stringify(data).replace(/</g, '\\u003c')};
const tl = gsap.timeline({ paused: true });
const q = (s) => '#s-' + s + ' ';
D.scenes.forEach((s, i) => {
  const r = '#s-' + s.type, len = s.end - s.start;
  if (i) tl.fromTo(r, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .34, ease: 'power3.inOut' }, s.start - .17);
  const words = document.querySelectorAll(r + ' .head .w');
  if (words.length) tl.from(words, { y: 150, scale: .6, opacity: 0, rotation: 5, duration: .42, ease: 'back.out(1.7)', stagger: .11 }, s.start + (i ? .1 : 0));
});
const at = Object.fromEntries(D.scenes.map((s) => [s.type, s]));
let s = at.hook;
tl.fromTo(q('hook') + '.disc', { scale: .25 }, { scale: 1.12, duration: s.end - s.start + .4, ease: 'power2.out' }, 0);
tl.to(q('hook') + '.head', { scale: 1.05, transformOrigin: 'left top', duration: s.end - s.start, ease: 'none' }, 0);
s = at.problem;
document.querySelectorAll(q('problem') + '.tag').forEach((el, i) => {
  tl.from(el, { x: i === 1 ? 1000 : -1000, rotation: i === 1 ? 14 : -14, duration: .5, ease: 'back.out(1.3)' }, s.cues[i]);
  tl.to(el, { rotation: [-3, 2.5, -1.5][i], duration: .5, ease: 'power2.out' }, s.cues[i] + .5);
  tl.from(el.querySelector('i'), { scaleX: 0, duration: .22, ease: 'power3.in' }, s.end - .62 + i * .1);
});
s = at.product;
tl.fromTo(q('product') + '.rays', { rotation: 0 }, { rotation: 26, duration: s.end - s.start + .5, ease: 'none' }, s.start - .2);
tl.from(q('product') + '.hero', { y: 1300, rotation: -22, duration: .75, ease: 'back.out(1.25)' }, s.start + .08);
tl.to(q('product') + '.hero', { rotation: 5, scale: 1.06, duration: Math.max(.6, s.end - s.start - .8), ease: 'sine.inOut' }, s.start + .85);
s = at.features;
tl.from(q('features') + '.hero', { x: -560, rotation: -18, duration: .6, ease: 'back.out(1.3)' }, s.start + .05);
tl.to(q('features') + '.hero', { rotation: 4, y: -22, duration: Math.max(.6, s.end - s.start - .7), ease: 'sine.inOut' }, s.start + .7);
document.querySelectorAll(q('features') + '.row').forEach((el, i) => {
  tl.from(el.querySelector('b'), { scale: 0, rotation: -80, duration: .45, ease: 'back.out(2)' }, s.cues[i]);
  tl.from(el.querySelector('span'), { x: 120, opacity: 0, duration: .36, ease: 'power3.out' }, s.cues[i] + .06);
});
s = at.cta;
tl.from(q('cta') + '.hero', { y: 900, duration: .65, ease: 'back.out(1.3)' }, s.start + .12);
tl.from(q('cta') + '.btn', { scale: 0, duration: .5, ease: 'back.out(1.9)' }, s.start + .5);
const beats = Math.max(1, Math.floor((D.duration - s.start - 1.1) / .6));
tl.to(q('cta') + '.btn', { scale: 1.06, duration: .3, yoyo: true, repeat: beats * 2 - 1, ease: 'sine.inOut' }, s.start + 1.05);
D.caps.forEach((c, i) => {
  const r = '#c' + i, spans = document.querySelectorAll(r + ' span');
  tl.set(r, { autoAlpha: 0 }, 0);
  tl.set(r, { autoAlpha: 1 }, Math.max(.001, c.a));
  tl.fromTo(r + '>div', { scale: .86 }, { scale: 1, duration: .14, ease: 'back.out(2)' }, Math.max(.001, c.a));
  c.w.forEach((t, k) => { tl.set(spans[k], { color: '${capActive}' }, Math.max(.001, t)); if (k < c.w.length - 1) tl.set(spans[k], { color: '${light}' }, c.w[k + 1]); });
  tl.set(r, { autoAlpha: 0 }, c.b);
});
tl.set({}, {}, D.duration);
window.__timelines = window.__timelines || {};
window.__timelines.ad = tl;
</script></body></html>`;
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

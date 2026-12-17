// One line about a product in, finished vertical video ad out.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { execFileSync, spawnSync } from 'node:child_process';
import { computeExecutablePath, Browser } from '@puppeteer/browsers';
import { ROOT, OUTPUT, FFMPEG, FFPROBE, VOICE_DIR, ALIGN_DIR, CHROME_DIR, CHROME_VERSION } from './paths.js';
import { writeScript, validate } from './script.js';

const HELP = `
Usage:  ./make-ad "what the product is, and who it is for"

Options
  --facts facts.txt     true details about the product (price, ingredients, offer)
  --photos folder       your product photos (jpg, png, webp, or iPhone heic); first three are used
  --script script.json  use an edited script instead of writing a new one
  --voice name          bella, sarah, nicole, sky, adam, michael, emma, isabella, george, lewis
  --concept             add an on-screen note that the brand is made up
  --offline             skip Claude and use the plain built-in template
  --keep-work           keep the temporary files (for troubleshooting)
  --model name          Claude model for the script (default: sonnet)
`;

function fail(msg) { console.error(`\n✗ ${msg}`); process.exit(1); }

let args;
try {
  args = parseArgs({ allowPositionals: true, options: {
    facts: { type: 'string' }, photos: { type: 'string' }, script: { type: 'string' }, voice: { type: 'string', default: 'bella' },
    concept: { type: 'boolean' }, offline: { type: 'boolean' }, 'keep-work': { type: 'boolean' }, model: { type: 'string', default: 'sonnet' }, help: { type: 'boolean', short: 'h' },
  } });
} catch (e) { fail(`${e.message}\n${HELP}`); }
const o = args.values, topic = args.positionals.join(' ').trim();
if (o.help || (!topic && !o.script)) { console.log(HELP); process.exit(o.help ? 0 : 1); }
const CHROME = computeExecutablePath({ browser: Browser.CHROMEHEADLESSSHELL, buildId: CHROME_VERSION, cacheDir: CHROME_DIR });
for (const f of [CHROME, FFMPEG, FFPROBE, path.join(VOICE_DIR, 'model.onnx'), path.join(ALIGN_DIR, 'model.int8.onnx')]) if (!fs.existsSync(f)) fail('Setup is not finished. Run this first:  npm run setup');
for (const k of ['facts', 'photos', 'script']) if (o[k] && !fs.existsSync(o[k])) fail(`Can't find ${k}: ${o[k]}`);

const { speak, alignWords, writeWav, VOICES } = await import('./voice.js');
const { buildMix } = await import('./sound.js');
const { buildPage } = await import('./page.js');
if (!(o.voice in VOICES)) fail(`Unknown voice "${o.voice}". Choose one of: ${Object.keys(VOICES).join(', ')}`);

const t0 = performance.now(), timings = {};
const timed = async (name, label, fn) => { process.stdout.write(`${label}... `); const a = performance.now(); const r = await fn(); timings[name] = +((performance.now() - a) / 1000).toFixed(1); console.log(`${timings[name]}s`); return r; };

// 1. Script
let result;
if (o.script) {
  let script; try { script = JSON.parse(fs.readFileSync(o.script, 'utf8')); } catch (e) { fail(`${o.script} is not valid JSON: ${e.message}`); }
  const bad = validate(script); if (bad.length) fail(`The script needs fixing:\n  - ${bad.join('\n  - ')}`);
  result = { script, writer: 'your script file' };
} else {
  result = await timed('script', 'Writing the script', () => writeScript(topic, { facts: o.facts ? fs.readFileSync(o.facts, 'utf8') : '', offline: o.offline, model: o.model }));
  if (result.reason) console.log(`\n! Claude could not write the script: ${result.reason}.\n  Using the plain template instead. To sign in, run:  claude auth login\n`);
}
const { script, writer } = result;
const photos = o.photos ? fs.readdirSync(o.photos).filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f)).sort().slice(0, 3).map((f) => path.resolve(o.photos, f)) : [];
if (o.photos && !photos.length) fail(`No jpg, png, webp or heic photos in ${o.photos}`);

const slug = script.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ad';
const stamp = new Date().toLocaleString('sv').replace(/[-:]/g, '').replace(' ', '-');
const dir = path.join(OUTPUT, `${stamp}-${slug}`), work = path.join(dir, 'work');
fs.mkdirSync(work, { recursive: true });
fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify(script, null, 2));

// 2. Voiceover and word timing
const ORDER = ['hook', 'problem', 'product', 'features', 'cta'], LEAD = 0.18, GAP = 0.28, TAIL = 1.1;
const { scenes, words, voices, duration, rate, match } = await timed('voice', 'Recording the voiceover', () => {
  const scenes = [], words = [], voices = []; let t = 0, rate, hits = 0, total = 0;
  for (const type of ORDER) {
    const say = script[type].say.trim(), audio = speak(say, { voice: o.voice }); rate = audio.sampleRate;
    const al = alignWords(say, audio), at = t + LEAD, n = say.replace(/[^a-z]/gi, '').length;
    hits += al.matchRate * n; total += n;
    const own = al.words.map((w) => ({ w: w.w, start: w.start + at, end: w.end + at }));
    const end = at + al.duration + (type === 'cta' ? TAIL : GAP - LEAD);
    words.push(...own); voices.push({ at, samples: audio.samples });
    scenes.push({ type, start: t, end, cues: cuesFor(type, own, t, end) }); t = end;
  }
  return { scenes, words, voices, duration: Math.ceil(t * 30) / 30, rate, match: hits / total };
});

// On-screen items appear when the voice says them; otherwise they are spaced evenly.
function cuesFor(type, own, start, end) {
  const items = (script[type].items ?? []).map((x) => x.text ?? x);
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  let from = 0;
  const cues = items.map((item, i) => {
    const first = item.split(/\s+/).map(norm).filter(Boolean);
    const k = own.findIndex((w, j) => j >= from && (norm(w.w) === first[0] || (norm(w.w).length > 3 && first.includes(norm(w.w)))));
    if (k >= 0) { from = k + 1; return Math.max(start + 0.2, own[k].start - 0.08); }
    return start + 0.3 + ((end - start - 0.8) * i) / items.length;
  });
  for (let i = 1; i < cues.length; i++) cues[i] = Math.max(cues[i], cues[i - 1] + 0.2);
  return cues;
}

// 3. Soundtrack
await timed('sound', 'Mixing music and sound effects', () => {
  const seed = [...script.brand].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);
  writeWav(path.join(work, 'mix.wav'), buildMix({ rate, duration, voices, seed, whooshes: scenes.slice(1).map((s) => s.start), pops: scenes.flatMap((s) => s.cues) }), rate);
});

// 4. Picture
buildPage({ script, scenes, words, duration, photos, dir: work, concept: o.concept });
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_NO_AUTO_INSTALL: '1', HYPERFRAMES_SKIP_SKILLS: '1', HYPERFRAMES_BROWSER_PATH: CHROME,
  HYPERFRAMES_FFMPEG_PATH: FFMPEG, HYPERFRAMES_FFPROBE_PATH: FFPROBE, PATH: `${path.dirname(FFMPEG)}:${process.env.PATH}` };
const log = path.join(work, 'render.log');
await timed('render', `Drawing ${Math.round(duration * 30)} frames (the slow part)`, () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/hyperframes/bin/hyperframes.mjs'), 'render', work, '-o', path.join(work, 'picture.mp4'), '--fps', '30'], { env, cwd: work, encoding: 'utf8', maxBuffer: 1e8 });
  fs.writeFileSync(log, `${r.stdout}\n${r.stderr}`);
  if (r.status !== 0 || !fs.existsSync(path.join(work, 'picture.mp4'))) fail(`Rendering failed. Details: ${log}`);
});

// 5. Join picture and sound, at the loudness Reels and TikTok expect
const video = path.join(dir, 'video.mp4');
await timed('finish', 'Finishing', () => {
  const ff = (...a) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...a], { stdio: ['ignore', 'ignore', 'inherit'] });
  ff('-i', path.join(work, 'picture.mp4'), '-i', path.join(work, 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', duration.toFixed(3), video);
  ff('-ss', Math.max(0.5, scenes[0].end - 0.5).toFixed(2), '-i', video, '-frames:v', '1', '-q:v', '2', path.join(dir, 'cover.jpg'));
});

// 6. Post text and an honest record of the run
const checks = script.claimsToCheck ?? [];
fs.writeFileSync(path.join(dir, 'post.txt'), `${script.postCaption}\n\n${script.hashtags.map((h) => `#${h.replace(/^#/, '').replace(/\s+/g, '')}`).join(' ')}\n`);
const info = JSON.parse(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate:format=duration,size', '-of', 'json', video], { encoding: 'utf8' }));
const totalSeconds = +((performance.now() - t0) / 1000).toFixed(1);
fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({ topic, writer, voice: o.voice, photos: photos.length, videoSeconds: +(+info.format.duration).toFixed(2), totalSeconds, stageSeconds: timings, captionLetterMatch: +match.toFixed(3), apiCostUsd: 0, file: info, claimsToCheck: checks }, null, 2));
const csv = path.join(OUTPUT, 'runs.csv');
if (!fs.existsSync(csv)) fs.writeFileSync(csv, 'date,brand,writer,video_seconds,total_seconds,api_cost_usd\n');
fs.appendFileSync(csv, `${new Date().toISOString()},"${script.brand.replace(/"/g, "'")}",${writer},${(+info.format.duration).toFixed(1)},${totalSeconds},0\n`);

if (!o['keep-work']) fs.rmSync(work, { recursive: true }); // frames and scratch audio, no longer needed

console.log(`\n✓ Finished in ${totalSeconds}s: ${path.relative(process.cwd(), video)}`);
if (match < 0.85) console.log(`! Only ${Math.round(match * 100)}% of the voice was recognised, so check the caption timing.`);
if (checks.length) console.log(`\nCheck before posting:\n  - ${checks.join('\n  - ')}`);

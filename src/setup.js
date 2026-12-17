// Downloads the free tools the generator needs into ./vendor. Nothing is
// installed system-wide. The tools and models are checked against
// a known SHA-256; the browser comes straight from Google's Chrome for Testing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { execFileSync } from 'node:child_process';
import { install, Browser } from '@puppeteer/browsers';
import { VENDOR, FFMPEG, FFPROBE, VOICE_DIR, ALIGN_DIR, CHROME_DIR, CHROME_VERSION } from './paths.js';

const FF = 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1';
const SHERPA = 'https://github.com/k2-fsa/sherpa-onnx/releases/download';
const FF_SHA = {
  'ffmpeg-darwin-x64': '929b375c1182d956c51f7ac25e0b2b0411fb01f6f407aa15c9758efeb4242106',
  'ffprobe-darwin-x64': 'd4da574d6e2e197bd259b47d69cf262df9e312af24ad960444f6d806d3d4c186',
  'ffmpeg-darwin-arm64': '8923876afa8db5585022d7860ec7e589af192f441c56793971276d450ed3bbfa',
  'ffprobe-darwin-arm64': 'd986a8ec7b030899fe66a8a288ed809a3543338705a3ce178cfb85869c5d80be',
};

async function download(url, dest, sha) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(dest));
  const got = crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex');
  if (got !== sha) {
    fs.rmSync(dest);
    throw new Error(`Checksum mismatch for ${url}\n expected ${sha}\n got      ${got}`);
  }
}

async function tool(name, dest) {
  if (fs.existsSync(dest)) return console.log(`✓ ${name} already here`);
  const key = `${name}-${process.platform}-${process.arch}`;
  if (!FF_SHA[key]) throw new Error(`No ${name} build listed for ${process.platform}-${process.arch}`);
  console.log(`Downloading ${name} (about 25 MB)...`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const gz = `${dest}.gz`;
  await download(`${FF}/${key}.gz`, gz, FF_SHA[key]);
  fs.writeFileSync(dest, zlib.gunzipSync(fs.readFileSync(gz)));
  fs.chmodSync(dest, 0o755);
  fs.rmSync(gz);
}

async function model(label, url, dir, sha) {
  if (fs.existsSync(path.join(dir, 'tokens.txt'))) return console.log(`✓ ${label} already here`);
  console.log(`Downloading ${label}...`);
  const tar = `${dir}.tar.bz2`;
  await download(url, tar, sha);
  execFileSync('/usr/bin/tar', ['xjf', tar, '-C', VENDOR]);
  fs.rmSync(tar);
}

fs.mkdirSync(VENDOR, { recursive: true });
await tool('ffmpeg', FFMPEG);
await tool('ffprobe', FFPROBE);
await model('voice model (about 320 MB)', `${SHERPA}/tts-models/kokoro-en-v0_19.tar.bz2`, VOICE_DIR,
  '912804855a04745fa77a30be545b3f9a5d15c4d66db00b88cbcd4921df605ac7');
await model('caption timing model (about 76 MB)', `${SHERPA}/asr-models/sherpa-onnx-nemo-ctc-en-conformer-small.tar.bz2`, ALIGN_DIR,
  '83dcb462aece5bef4e8072c267419389f0b8d1f91152d8851765f284ff664caa');
console.log('Checking the drawing browser (about 100 MB the first time)...');
await install({ browser: Browser.CHROMEHEADLESSSHELL, buildId: CHROME_VERSION, cacheDir: CHROME_DIR });
console.log('\nSetup finished. Try:  ./make-ad "iced matcha kit for busy students"');

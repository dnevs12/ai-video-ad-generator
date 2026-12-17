// Free, offline voiceover (Kokoro) and per-word timing (NeMo CTC speech model).
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { VOICE_DIR, ALIGN_DIR } from './paths.js';

const sherpa = createRequire(import.meta.url)('sherpa-onnx-node');

export const VOICES = { af: 0, bella: 1, nicole: 2, sarah: 3, sky: 4, adam: 5, michael: 6, emma: 7, isabella: 8, george: 9, lewis: 10 };

let tts, recognizer;

export function speak(text, { voice = 'bella', speed = 1.08 } = {}) {
  tts ??= new sherpa.OfflineTts({
    model: {
      kokoro: {
        model: path.join(VOICE_DIR, 'model.onnx'),
        voices: path.join(VOICE_DIR, 'voices.bin'),
        tokens: path.join(VOICE_DIR, 'tokens.txt'),
        dataDir: path.join(VOICE_DIR, 'espeak-ng-data'),
      },
      numThreads: 2, provider: 'cpu', debug: false,
    },
    maxNumSentences: 1,
  });
  const a = tts.generate({ text, sid: VOICES[voice] ?? 1, speed, enableExternalBuffer: false });
  return { samples: trimSilence(a.samples, a.sampleRate), sampleRate: a.sampleRate };
}

function trimSilence(s, rate) {
  const pad = Math.round(rate * 0.04);
  let i = 0, j = s.length - 1;
  while (i < j && Math.abs(s[i]) < 0.008) i++;
  while (j > i && Math.abs(s[j]) < 0.008) j--;
  return s.slice(Math.max(0, i - pad), Math.min(s.length, j + pad));
}

function to16k(s, rate) {
  const step = rate / 16000, out = new Float32Array(Math.floor(s.length / step) - 1);
  for (let i = 0; i < out.length; i++) { const x = i * step, k = Math.floor(x); out[i] = s[k] + (s[k + 1] - s[k]) * (x - k); }
  return out;
}

// Letters the speech model heard, each with a time in seconds.
function heardLetters({ samples, sampleRate }) {
  recognizer ??= new sherpa.OfflineRecognizer({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      nemoCtc: { model: path.join(ALIGN_DIR, 'model.int8.onnx') },
      tokens: path.join(ALIGN_DIR, 'tokens.txt'),
      numThreads: 2, provider: 'cpu', debug: 0,
    },
  });
  const st = recognizer.createStream();
  st.acceptWaveform({ samples: to16k(samples, sampleRate), sampleRate: 16000 });
  recognizer.decode(st);
  const r = recognizer.getResult(st);
  const out = [];
  r.tokens.forEach((tok, k) => {
    const letters = tok.toLowerCase().replace(/[^a-z]/g, '');
    const t0 = r.timestamps[k], t1 = Math.min(r.timestamps[k + 1] ?? t0 + 0.2, t0 + 0.2);
    [...letters].forEach((c, n) => out.push({ c, t: t0 + ((t1 - t0) * n) / letters.length }));
  });
  return { letters: out, text: r.text };
}

// Match the script's letters to the heard letters (edit distance), then read a
// start time for each script word. Words the model misheard are interpolated.
export function alignWords(text, audio) {
  const { letters: heard, text: heardText } = heardLetters(audio);
  const duration = audio.samples.length / audio.sampleRate;
  const words = text.split(/\s+/).filter(Boolean);
  const want = [];
  words.forEach((w, wi) => [...w.toLowerCase().replace(/[^a-z]/g, '')].forEach((c) => want.push({ c, wi })));
  const n = want.length, m = heard.length;
  const D = Array.from({ length: n + 1 }, (_, i) => Int32Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    D[i][j] = Math.min(D[i - 1][j - 1] + (want[i - 1].c === heard[j - 1].c ? 0 : 2), D[i - 1][j] + 1, D[i][j - 1] + 1);
  }
  const start = Array(words.length).fill(null);
  let matched = 0;
  for (let i = n, j = m; i > 0 && j > 0;) {
    const same = want[i - 1].c === heard[j - 1].c;
    if (same && D[i][j] === D[i - 1][j - 1]) { start[want[i - 1].wi] = heard[j - 1].t; matched++; i--; j--; }
    else if (D[i][j] === D[i - 1][j] + 1) i--;
    else if (D[i][j] === D[i][j - 1] + 1) j--;
    else { i--; j--; }
  }
  start[0] = 0;
  for (let i = 1; i < words.length; i++) if (start[i] === null) {
    let k = i; while (k < words.length && start[k] === null) k++;
    const a = start[i - 1], b = k < words.length ? start[k] : duration;
    for (let q = i; q < k; q++) start[q] = a + ((b - a) * (q - i + 1)) / (k - i + 1);
  }
  for (let i = 1; i < words.length; i++) start[i] = Math.min(duration, Math.max(start[i], start[i - 1] + 0.04));
  return {
    words: words.map((w, i) => ({ w, start: start[i], end: start[i + 1] ?? duration })),
    matchRate: n ? matched / n : 1, heardText, duration,
  };
}

export function writeWav(file, samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  fs.writeFileSync(file, b);
}

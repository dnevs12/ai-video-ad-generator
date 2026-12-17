// Builds the soundtrack in code (music bed, whooshes, pops), so there is
// nothing to license. Music is turned down while the voice is speaking.
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export function buildMix({ rate, duration, voices, whooshes, pops, seed = 1 }) {
  const N = Math.ceil(duration * rate);
  const voice = new Float32Array(N), music = new Float32Array(N), fx = new Float32Array(N);
  for (const v of voices) { const o = Math.round(v.at * rate); for (let i = 0; i < v.samples.length && o + i < N; i++) voice[o + i] += v.samples[i]; }

  let r = seed >>> 0 || 1;
  const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
  const add = (buf, at, len, f) => { const o = Math.round(at * rate), L = Math.round(len * rate); for (let i = 0; i < L && o + i < N; i++) if (o + i >= 0) buf[o + i] += f(i / rate, i / L); };

  const bpm = 104 + (seed % 3) * 6, beat = 60 / bpm, root = 57 + (seed % 5);
  const chords = [[0, 3, 7, 10], [-4, 0, 3, 7], [-9, -5, -2, 3], [-2, 2, 5, 9]];
  for (let b = 0; b * beat < duration; b++) {
    const t = b * beat, ch = chords[Math.floor(b / 4) % 4];
    add(music, t, 0.22, (s) => Math.sin(2 * Math.PI * (48 * s + 5 * (1 - Math.exp(-s * 34)))) * Math.exp(-s * 16) * 0.55);
    if (b % 2) { let lp = 0; add(music, t, 0.14, (s) => { const n = rnd(); const hp = n - lp; lp += 0.35 * (n - lp); return hp * Math.exp(-s * 32) * 0.2; }); }
    for (const h of [0.5]) { let p = 0; add(music, t + h * beat, 0.05, (s) => { const n = rnd(), x = n - p; p = n; return x * Math.exp(-s * 90) * 0.07; }); }
    if (b % 4 === 0) {
      const f0 = hz(root + ch[0] - 24);
      for (const q of [0, 1.5, 2.5]) add(music, t + q * beat, beat * 0.9, (s, k) => (Math.sin(2 * Math.PI * f0 * s) + 0.25 * Math.sin(4 * Math.PI * f0 * s)) * Math.min(1, s * 90) * (1 - k) * 0.32);
      for (const n of ch) { const f = hz(root + n); add(music, t, beat * 4, (s, k) => Math.sin(2 * Math.PI * f * s + 0.4 * Math.sin(2 * Math.PI * 4.5 * s)) * Math.min(1, s * 3) * Math.min(1, (1 - k) * 6) * 0.05); }
    }
    for (const h of [0, 0.5]) { const n = ch[(b * 2 + h * 2 + (seed % 2)) % 4] + 12, f = hz(root + n); add(music, t + h * beat, 0.4, (s) => (Math.sin(2 * Math.PI * f * s) + 0.3 * Math.sin(6 * Math.PI * f * s) * Math.exp(-s * 20)) * Math.min(1, s * 300) * Math.exp(-s * 9) * 0.1); }
  }
  for (const t of whooshes) { let lp = 0; add(fx, t - 0.18, 0.42, (s, k) => { const e = Math.sin(Math.PI * k); lp += (0.04 + 0.3 * e) * (rnd() - lp); return lp * e * 0.5; }); }
  for (const t of pops) add(fx, t, 0.09, (s) => Math.sin(2 * Math.PI * (620 * s - 1500 * s * s)) * Math.exp(-s * 45) * 0.35);

  const out = new Float32Array(N);
  let env = 0;
  const up = 1 - Math.exp(-1 / (0.02 * rate)), down = 1 - Math.exp(-1 / (0.35 * rate));
  for (let i = 0; i < N; i++) {
    const a = Math.abs(voice[i]); env += (a > env ? up : down) * (a - env);
    const duck = 1 - 0.62 * Math.min(1, env * 14);
    const fade = Math.min(1, (N - i) / (0.9 * rate));
    out[i] = voice[i] * 0.95 + (music[i] * 0.4 * duck + fx[i] * 0.55) * fade;
  }
  let peak = 0; for (const x of out) peak = Math.max(peak, Math.abs(x));
  if (peak > 0.95) for (let i = 0; i < N; i++) out[i] *= 0.95 / peak;
  return out;
}

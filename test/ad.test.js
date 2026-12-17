import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { templateScript, validate, writeScript } from '../src/script.js';
import { captionGroups, contrast } from '../src/page.js';

const sample = JSON.parse(fs.readFileSync(new URL('../examples/low-tide.json', import.meta.url)));
// Stands in for the real claude command so the hand-off can be tested without signing in.
function fakeClaude(body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ad-'));
  fs.writeFileSync(path.join(dir, 'claude'), `#!/bin/sh\ncat >/dev/null\n${body}\n`, { mode: 0o755 });
  return dir;
}
async function withPath(dir, fn) { const old = process.env.PATH; process.env.PATH = `${dir}:/bin:/usr/bin`; try { return await fn(); } finally { process.env.PATH = old; } }

test('sample script is valid', () => assert.deepEqual(validate(sample), []));
test('template is valid for ordinary and awkward topics', () => {
  for (const t of ['iced matcha kit for busy students', 'candle', "Mo's <b>hot</b> sauce & salsa for people who think everything on the menu is too mild", 'a budgeting app for freelancers', '12 oz. tumbler!!!', 'x'.repeat(200)]) assert.deepEqual(validate(templateScript(t)), [], t);
});
test('broken scripts are explained', () => {
  const bad = validate({ ...sample, package: 'rocket', problem: { say: 'x', items: ['one'] } });
  assert.equal(bad.length, 2);
  assert.ok(validate(null).length > 5);
});
test('captions keep every word and stay short', () => {
  const words = 'And a lecture you are already late for. Pack extraordinarily-long-words tonight, okay?'.split(' ').map((w, i) => ({ w, start: i, end: i + 1 }));
  const g = captionGroups(words);
  assert.deepEqual(g.flat(), words);
  for (const x of g) assert.ok(x.length === 1 || x.map((y) => y.w).join(' ').length <= 19);
});
test('contrast', () => assert.equal(Math.round(contrast('#000000', '#ffffff')), 21));
test('a Claude answer is used when it is valid', async () => {
  const f = path.join(os.tmpdir(), `ad-${process.pid}.json`);
  fs.writeFileSync(f, JSON.stringify({ is_error: false, structured_output: sample }));
  const r = await withPath(fakeClaude(`cat ${f}`), () => writeScript('x'));
  assert.equal(r.script.brand, 'Low Tide'); assert.match(r.writer, /^claude/);
});
test('a Claude sign-in error falls back to the template', async () => {
  const r = await withPath(fakeClaude(`echo '{"is_error":true,"result":"Failed to authenticate. More"}'; exit 1`), () => writeScript('candle for readers'));
  assert.equal(r.writer, 'template'); assert.equal(r.reason, 'Failed to authenticate');
});

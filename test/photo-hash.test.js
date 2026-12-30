import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { getImageHash, hammingDistance, similarity, compareImages, isDuplicate } from '../src/index.js';

const SIZE = 128;

async function makeGradientPng() {
  const raw = Buffer.alloc(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      raw[y * SIZE + x] = Math.floor(((x + y) / (SIZE * 2)) * 255);
    }
  }
  return sharp(raw, { raw: { width: SIZE, height: SIZE, channels: 1 } }).png().toBuffer();
}

async function makeCheckerboardPng() {
  const raw = Buffer.alloc(SIZE * SIZE);
  const squares = 8;
  const squareSize = SIZE / squares;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cx = Math.floor(x / squareSize);
      const cy = Math.floor(y / squareSize);
      raw[y * SIZE + x] = (cx + cy) % 2 === 0 ? 255 : 0;
    }
  }
  return sharp(raw, { raw: { width: SIZE, height: SIZE, channels: 1 } }).png().toBuffer();
}

test('identical images produce identical hashes', async () => {
  const buffer = await makeGradientPng();
  const hashA = await getImageHash(buffer);
  const hashB = await getImageHash(buffer);
  assert.equal(hashA, hashB);
  assert.equal(similarity(hashA, hashB), 1);
});

test('default hash is 16 hex chars (64 bits)', async () => {
  const hash = await getImageHash(await makeGradientPng());
  assert.equal(hash.length, 16);
});

test('hashSize option changes hash length', async () => {
  const hash = await getImageHash(await makeGradientPng(), { hashSize: 16 });
  assert.equal(hash.length, 64); // 16^2 bits / 4 bits-per-hex-char
});

test('resizing and recompressing the same image keeps high similarity', async () => {
  const original = await makeGradientPng();
  const recompressed = await sharp(original).resize(64).jpeg({ quality: 50 }).toBuffer();

  const result = await compareImages(original, recompressed);
  assert.ok(result.similarity > 0.85, `expected > 0.85, got ${result.similarity}`);
});

test('clearly different images have low similarity', async () => {
  const gradient = await makeGradientPng();
  const checkerboard = await makeCheckerboardPng();

  const result = await compareImages(gradient, checkerboard);
  assert.ok(result.similarity < 0.7, `expected < 0.7, got ${result.similarity}`);
});

test('isDuplicate respects the threshold', async () => {
  const original = await makeGradientPng();
  const recompressed = await sharp(original).resize(64).jpeg({ quality: 50 }).toBuffer();
  const checkerboard = await makeCheckerboardPng();

  assert.equal(await isDuplicate(original, recompressed), true);
  assert.equal(await isDuplicate(original, checkerboard), false);
});

test('hammingDistance throws on mismatched hash lengths', () => {
  assert.throws(() => hammingDistance('ab', 'abcd'));
});

test('accepts a file path', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'photo-hash-'));
  const filePath = join(dir, 'test.png');
  try {
    await writeFile(filePath, await makeGradientPng());
    const hash = await getImageHash(filePath);
    assert.equal(hash.length, 16);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('rejects unsupported input types', async () => {
  await assert.rejects(() => getImageHash(12345), TypeError);
});

const require = createRequire(import.meta.url);
const cjs = require('../src/index.cjs');

// Brightness falls or rises along the whole row, so every bit is 1 or every bit is 0.
function makeRampPng(falling) {
  const raw = Buffer.alloc(SIZE * SIZE);
  for (let i = 0; i < raw.length; i++) {
    const x = i % SIZE;
    raw[i] = 2 * (falling ? SIZE - 1 - x : x);
  }
  return sharp(raw, { raw: { width: SIZE, height: SIZE, channels: 1 } }).png().toBuffer();
}

test('opposite images score 0 for every hashSize, also when the last hex digit is padded', async () => {
  const [falling, rising] = await Promise.all([makeRampPng(true), makeRampPng(false)]);
  for (const hashSize of [1, 2, 3, 5, 7, 8, 9, 16]) {
    const result = await compareImages(falling, rising, { hashSize });
    assert.equal(result.hammingDistance, hashSize ** 2);
    assert.equal(result.similarity, 0, `hashSize ${hashSize}`);
    if (hashSize > 1) {
      assert.equal(similarity(result.hashA, result.hashB), 0);
      assert.equal(cjs.similarity(result.hashA, result.hashB), 0);
    }
  }
});

test('similarity counts every hex digit when the length is not that of a square hash', () => {
  assert.equal(similarity('ffffffffff', '0000000000'), 0);
  assert.equal(similarity('ffffffffff', 'fffffffff0'), 0.9);
});

test('hash helpers reject values that are not hex hashes', () => {
  for (const api of [{ hammingDistance, similarity }, cjs]) {
    for (const compare of [api.hammingDistance, api.similarity]) {
      for (const [a, b] of [[123, 456], [null, null], [undefined, 'ab'], [['a'], ['b']]]) {
        assert.throws(() => compare(a, b), { name: 'TypeError', message: 'Hashes must be hex strings' });
      }
      for (const [a, b] of [['zz', '00'], ['00', '0x'], ['', '']]) {
        assert.throws(() => compare(a, b), { message: 'Hashes must be hex strings' });
      }
      assert.throws(() => compare('ab', 'abcd'), { message: 'Hashes must be the same length to compare' });
    }
    assert.equal(api.hammingDistance('AB', 'ab'), 0);
  }
});

test('isDuplicate rejects a threshold that is not a number from 0 to 1', async () => {
  const [a, b] = await Promise.all([makeGradientPng(), makeCheckerboardPng()]);
  for (const threshold of [-0.1, 90, NaN, Infinity]) {
    await assert.rejects(() => isDuplicate(a, b, threshold), { name: 'RangeError', message: /threshold/ });
  }
  for (const threshold of ['0.9', null, { hashSize: 16 }]) {
    await assert.rejects(() => isDuplicate(a, b, threshold), { name: 'TypeError', message: /threshold/ });
  }
  assert.equal(await isDuplicate(a, b, 0), true);
  assert.equal(await isDuplicate(a, a, 1), true);
  assert.equal(await isDuplicate(a, a, undefined, { hashSize: undefined }), true);
});

test('rejects an invalid hashSize or options with a clear message', async () => {
  const png = await makeGradientPng();
  for (const hashSize of [0, -1, 8.5, NaN, Infinity]) {
    await assert.rejects(() => getImageHash(png, { hashSize }), { name: 'RangeError', message: /hashSize/ });
  }
  for (const hashSize of ['8', true]) {
    await assert.rejects(() => compareImages(png, png, { hashSize }), { name: 'TypeError', message: /hashSize/ });
  }
  for (const options of [null, 16]) {
    await assert.rejects(() => getImageHash(png, options), { name: 'TypeError', message: /options must be an object/ });
    await assert.rejects(() => compareImages(png, png, options), { name: 'TypeError', message: /options must be an object/ });
    await assert.rejects(() => isDuplicate(png, png, 0.9, options), { name: 'TypeError', message: /options must be an object/ });
  }
  assert.equal(await getImageHash(png, { hashSize: null }), await getImageHash(png));
});

test('a large hashSize does not run out of memory', () => {
  const script = `
    import sharp from 'sharp';
    import { getImageHash } from './src/index.js';
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } }).png().toBuffer();
    console.log((await getImageHash(png, { hashSize: 2500 })).length);`;
  const run = spawnSync(process.execPath, ['--max-old-space-size=64', '--input-type=module', '-e', script], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    encoding: 'utf8',
  });
  assert.equal(run.stdout.trim(), String(2500 ** 2 / 4));
});

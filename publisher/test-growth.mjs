// Run with node --test publisher/test-growth.mjs. No browser or network required.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decode, encode, experiment, reversals,
  readingCount, rankMessage, unrankMessage, readMessage,
} from '../static/chua-growth.js';

// Independent scalar check at a = -2. Write x_i = 2 cos(pi * theta_i).
// Starting with x_d = 0, inverse branches halve theta or take 1 - theta/2.
// Every dyadic angle fits exactly at this denominator. We only need the
// order of angles, since reversing all comparisons leaves D unchanged.
function direct(code) {
  const {word, lags} = code;
  const d = word.length;
  const scale = 1n << BigInt(d);
  const theta = [scale / 2n];
  let next = theta[0];
  for (let i = d - 1; i > 0; --i) {
    theta[i] = word[i] === 'L' ? next / 2n : scale - next / 2n;
    next = theta[i];
  }
  return lags.map(k => {
    const order = theta.map((x, i) => x > theta[(i + k) % d]);
    return order.filter((v, i) => v !== order[(i + 1) % d]).length;
  });
}

test('published five-bit example', () => {
  const code = experiment('10110', 2, 1);
  assert.equal(code.word.length, 688);
  assert.deepEqual(code.lags, [463, 469, 475, 481, 487, 493]);
  assert.deepEqual(code.D, [654, 654, 656, 654, 652, 652]);
  assert.deepEqual(code.w, [327, 327, 328, 327, 326, 326]);
  assert.deepEqual(code.sums, [1, 1, 2, 1, 0, 0]);
  assert.equal(code.recovered, '10110');
});

test('direct angle orders agree at short, long, even and odd lengths', () => {
  for (const bits of ['0', '1', '00100', '10110100', '10010111'.repeat(8)]) {
    for (const h of [2, 50]) for (const padding of [0, 71]) {
      const code = experiment(bits, h, padding);
      assert.deepEqual(code.D, direct(code));
      assert.deepEqual(code.D, code.lags.map(k => reversals(code.word, code.word.length - k)));
    }
  }
});

test('closed formula, moving sums, reflection and common framing shift', () => {
  for (const h of [2, 50]) for (let padding = 0; padding <= 71; ++padding) {
    const bits = padding < 64 ? padding.toString(2).padStart(6, '0') :
      (padding % 2 ? '1' : '0').repeat(64);
    const m = bits.length;
    const d = 72 * (m + h + 2) + 18 * h + 3 + padding;
    const ones = str => str.split('1').length - 1;
    const baseline = d - 12 * h + Number(!(padding % 2)) - 4 * ones(bits);
    const sums = Array.from({length: m + 1}, (_, b) => ones(bits.slice(b, b + h)));
    const code = experiment(bits, h, padding, -999999, true);
    assert.equal(code.word.length, d);
    assert.deepEqual(code.D, sums.map(s => baseline + 2 * s));
    assert.deepEqual(code.v, sums.map(s => -999999 - baseline / 2 - s));
    assert.deepEqual(code.sums, sums);
    assert.equal(code.recovered, bits);
    assert.equal(decode(code.w.map(w => w + 83), h).recovered, bits);
  }
});

test('rejects malformed entries and inconsistent readings', () => {
  for (const bits of ['', '00x', '1'.repeat(65)]) assert.throws(() => encode(bits, 2, 0), RangeError);
  for (const padding of [-1, 72, NaN, 1.5]) assert.throws(() => encode('0', 2, padding), RangeError);
  assert.throws(() => experiment('0', 2, 0, Infinity), RangeError);
  assert.throws(() => decode([10, 7], 2), RangeError);
});

test('marker ranks match the exact program in both run modes', () => {
  assert.deepEqual(unrankMessage(15, 500n, 2),
    {count:951n, message:'110000001010100', data:'LLRLRLRLRLRRLRL'});
  assert.deepEqual(unrankMessage(15, 500n, 0),
    {count:1388n, message:'101010000111100', data:'RRRRLRLRLRLLLRL'});
  assert.equal(readingCount(100, 2), 3035344927535786256792n);
  assert.equal(readingCount(100, 0), 57939996908753775979247n);
});

test('exhaustive cyclic reversals agree with every distinct reading and rank through length nine', () => {
  for (const cap of [2, 0]) for (let length = 1; length <= 9; ++length) {
    const readings = new Set();
    for (let i = 0; i < 2 ** length; ++i) {
      const data = i.toString(2).padStart(length, '0').replaceAll('0', 'R').replaceAll('1', 'L');
      if (!cap || !data.includes('LLL')) readings.add(readMessage(data).reading);
    }
    assert.equal(readingCount(length, cap), BigInt(readings.size));
    [...readings].sort().forEach((bits, i) => {
      const rank = BigInt(i);
      assert.equal(rankMessage(bits, cap), rank);
      const {message, data} = unrankMessage(length, rank, cap);
      assert.equal(message, bits);
      assert.equal(readMessage(data).reading, bits);
      if (cap) assert.ok(!data.includes('LLL'));
    });
  }
});

test('large ranks retain full precision and verify by direct reversals', () => {
  assert.ok(readingCount(1000, 0) > 2n ** 765n);
  for (const cap of [2, 0]) {
    const rank = readingCount(1000, cap) - 13n;
    const {message, data} = unrankMessage(1000, rank, cap);
    assert.equal(rankMessage(message, cap), rank);
    assert.equal(readMessage(data).reading, message);
  }
  for (const length of [-1, 0, 1001, 2.5]) assert.throws(() => readingCount(length), RangeError);
  for (const rank of [-1n, 951n, 10.1]) assert.throws(() => unrankMessage(15, rank), RangeError);
  assert.throws(() => readingCount(15, 3), RangeError);
  assert.throws(() => rankMessage('abc'), RangeError);
});

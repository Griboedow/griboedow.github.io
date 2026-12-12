import test from 'node:test';
import assert from 'node:assert/strict';
import { equilibria } from '../static/chua-equilibria.js';

const classic = {alpha: 9, beta: 100 / 7, gamma: 0, m0: -8/7, m1: -5/7};
const lossy = {alpha: 8.41, beta: 12.23, gamma: .0435, m0: -1.366, m1: -.12};

function check(params) {
  const {alpha, beta, gamma, m0, m1} = params;
  const result = equilibria(params);
  for (const {x, y, z} of result.points) {
    const h = m1 * x + (m0 - m1) * Math.max(-1, Math.min(1, x));
    assert.ok(Math.max(Math.abs(alpha * (y - x - h)),
      Math.abs(x - y + z), Math.abs(beta * y + gamma * z)) < 1e-12);
  }
  return result;
}

test('Classical section and coexisting hidden cycles at positive loss', () => {
  const base = check(classic);
  assert.deepEqual(base.points.map(p => p.stability), ['Unstable', 'Unstable', 'Unstable']);
  assert.ok(Math.abs(base.points[1].x - 1.5) < 1e-14);
  const three = check(lossy);
  assert.deepEqual(three.points.map(p => p.stability), ['Unstable', 'Attracting', 'Attracting']);
  assert.equal(three.points[1].x, -three.points[2].x);
  assert.equal(three.note, '');
});

test('Single root and reversed slope ordering', () => {
  const single = check({...classic, m0: 0});
  assert.equal(single.points.length, 1);
  assert.equal(single.points[0].stability, 'Attracting');
  const reversed = check({...classic, m0: -.5, m1: -1.5, beta: 26});
  assert.deepEqual(reversed.points.map(p => p.stability), ['Attracting', 'Unstable', 'Unstable']);
});

test('A continuum, a near contact, a vanishing outer coefficient and a neutral pair', () => {
  for (const params of [{...classic, m0: -1}, {...classic, m0: -1, m1: -1},
      {...classic, beta: 1, gamma: 1, m0: -.5}]) {
    const line = check(params);
    assert.equal(line.points.length, 1);
    assert.equal(line.points[0].stability, 'Non-isolated');
    assert.match(line.note, /line of equilibria/);
  }
  const corner = check({...classic, m0: -1 - 1e-14});
  assert.equal(corner.points[0].stability, 'Unresolved');
  assert.match(corner.note, /inner slope/);
  const parallel = check({...classic, m1: -1});
  assert.equal(parallel.points.length, 1);
  assert.match(parallel.note, /outer slope/);
  const neutral = check({...classic, beta: 25, m0: -5/9});
  assert.equal(neutral.points[0].stability, 'Unresolved');
  assert.ok(neutral.note);
});

test('Reject incompatible inputs and avoid nonfinite coordinates', () => {
  for (const changes of [{beta: 0}, {gamma: -1}, {m0: NaN}, {alpha: Infinity}]) {
    assert.throws(() => equilibria({...classic, ...changes}), RangeError);
  }
  const huge = equilibria({...classic, m0: -Number.MAX_VALUE});
  assert.equal(huge.points.length, 1);
  assert.ok(huge.note);
});

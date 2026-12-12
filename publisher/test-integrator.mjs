// Run from the site root with node --test publisher/test-integrator.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate} from '../static/chua-integrator.js';

const four = {
  alpha:9, beta:14.227785, m0:-8/7, m1:-5/7, gamma:0,
  x:1, y:0.044048, z:-0.153682, settle:200, duration:80
};
const lossy = {
  ...four, alpha:8.41, beta:12.23, m0:-1.366, m1:-0.12, gamma:0.0435,
  x:0.55, y:-0.36, z:0
};

function near(actual, expected, tolerance = 1e-10) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < tolerance,
    `Expected ${expected} within ${tolerance}, received ${actual}`);
}

test('linear sinusoid crosses and recrosses a threshold within one step', () => {
  // x = A cos(t - phase), y = (x + x')/2 and z = x' - x solve this system.
  // Both ends of the first step of length 1/8 lie below x = 1.
  const A = 1.0001, phase = 0.06;
  const x = A * Math.cos(phase), dx = A * Math.sin(phase);
  const p = {
    alpha:2, beta:2, gamma:0, m0:-0.5, m1:-0.5,
    x, y:(x + dx)/2, z:dx-x, settle:0, duration:25
  };
  const out = simulate(p);
  assert.equal(out.status, 'repeat');
  near(out.period, 2 * Math.PI);
  assert.equal(out.maxima, 4);
  assert.equal(out.peaks, 1);
  assert.equal(out.returns, 1);
  near(out.mean, A * (Math.sin(25-phase) + Math.sin(phase)) / 25);
  near(out.range[0], -A);
  near(out.range[1], A);
  assert.equal(out.samples.at(-1)[0], 25);
  for (const [t, x, y, z] of out.samples) {
    near(x, A * Math.cos(t - phase));
    near(y, (x - A * Math.sin(t - phase)) / 2);
    near(z, -x - A * Math.sin(t - phase));
  }
  // Fewer than three cycles cannot qualify as a repeated pattern.
  assert.equal(simulate({...p, duration:18}).status, 'trace');
});

test('outward section agrees with the four-peak interval example and its inverse', () => {
  for (const s of [1, -1]) {
    const out = simulate({...four, x:s, y:s*four.y, z:s*four.z});
    assert.equal(out.status, 'repeat');
    assert.equal(out.peaks, 4);
    assert.equal(out.returns, 1);
    near(out.period, 9.5654438443501);
    assert.equal(out.section.side, s);
    near(out.section.y, s*0.044048538986016476);
    near(out.section.z, -s*0.1536815731209558);
    assert.ok(out.residual < 1e-10);
    assert.equal(out.samples[0][0], 200);
    assert.equal(out.samples.at(-1)[0], 280);
  }
});

test('nonlinear flights at positive loss agree with independent ODE integrations', () => {
  // SciPy solve_ivp on the clipped field, Radau and DOP853,
  // rtol = 3e-14 and atol = 2e-15, start (0.55, -0.36, 0), t = 4.
  const out = simulate({...lossy, settle:0, duration:4});
  const [t, x, y, z] = out.samples.at(-1);
  assert.equal(t, 4);
  near(x, 0.813835187259);
  near(y, -0.475590020415);
  near(z, -0.919533808965);
  assert.equal(out.maxima, 2);
  assert.equal(out.period, null);
});

test('different starts at identical settings give two positive-loss periods', () => {
  // chua-gpu-atlas/docs/chua-explicit-hidden.md
  const right = simulate(lossy);
  const outer = simulate({...lossy, x:-10.65, y:-10.05, settle:400});
  near(right.period, 2.084306483842);
  near(outer.period, 1.943738298387);
  assert.ok(right.range[0] > 0);
  assert.ok(outer.range[0] < -11 && outer.range[1] > 11);
  assert.equal(right.returns, 0);
  assert.equal(outer.returns, 1);
});

test('quiet and irregular traces carry no periodicity claim', () => {
  const quiet = simulate({...four, x:0, y:0, z:0, duration:17.3});
  assert.equal(quiet.status, 'stationary');
  assert.equal(quiet.samples.at(-1)[0], 217.3);
  assert.deepEqual(quiet.range, [0, 0]);
  const irregular = simulate({...four, beta:100/7, x:0.7, y:0, z:0});
  assert.equal(irregular.status, 'trace');
  for (const out of [quiet, irregular]) {
    for (const key of ['period','peaks','returns','section','residual']) assert.equal(out[key], null);
  }
});

test('non-finite inputs, escape and step exhaustion cannot produce misleading plots', () => {
  for (const patch of [{alpha:NaN}, {gamma:Infinity}, {beta:'1'}, {settle:-1}, {duration:1001}]) {
    assert.throws(() => simulate({...four, ...patch}), RangeError);
  }
  const escaped = simulate({...four, m1:-5, beta:2, x:0, y:1, z:0});
  assert.equal(escaped.status, 'escaped');
  const stiff = simulate({...four, alpha:1e6, m0:0, m1:0});
  assert.equal(stiff.status, 'limit');
  for (const out of [escaped, stiff]) {
    assert.deepEqual(out.samples, []);
    assert.equal(out.period, null);
    assert.equal(out.mean, null);
  }
});

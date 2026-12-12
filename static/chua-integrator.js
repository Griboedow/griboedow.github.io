// Finite-time integration for the dimensionless, three-segment Chua circuit.
// All calculations use binary64. A repeated trace is a candidate for the
// interval solver, not a proof of periodicity, stability or knot type.

const ORDER = 18;
const MAX_STEPS = 750000;
const ESCAPE = 1e6;

function evaluate(a, u, target = 0) {
  let v = a[a.length - 1];
  for (let j = a.length - 2; j > 0; j--) v = a[j] + u * v;
  return (a[0] - target) + u * v;
}

// On a monotone interval with the target bracketed.
function bisect(a, lo, hi, target) {
  const below = evaluate(a, lo, target) < 0;
  for (let i = 0; i < 52; i++) {
    const mid = (lo + hi) / 2;
    const value = evaluate(a, mid, target);
    if (value === 0) return mid;
    if ((value < 0) === below) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// Split at extrema before looking for a diode switch, so even a short
// excursion across a threshold and back in the same step can be detected.
// Coefficients use local time u in [0,1]. Constant sign is the common case.
function roots(a) {
  if (a.length < 2) return [];
  let bound = 0;
  for (let j = 1; j < a.length; j++) bound += Math.abs(a[j]);
  if (Math.abs(a[0]) >= bound) return [];
  const derivative = new Float64Array(a.length - 1);
  for (let j = 1; j < a.length; j++) derivative[j - 1] = j * a[j];
  const cuts = roots(derivative);
  cuts.push(1);
  const hits = [];
  let lo = 0, left = a[0];
  for (const hi of cuts) {
    const right = evaluate(a, hi);
    if (left !== 0 && right !== 0 && (left < 0) !== (right < 0)) {
      hits.push(bisect(a, lo, hi, 0));
    } else if (right === 0 && hi < 1) {
      hits.push(hi);
    }
    left = right;
    lo = hi;
  }
  return hits;
}

function integral(a, u) {
  let value = 0;
  for (let j = a.length - 1; j >= 0; j--) value = value * u + a[j] / (j + 1);
  return value * u;
}

// Test the shortest matching block of outward section hits. Require equal
// event counts, both section coordinates and timing across three periods.
// No claim of a least period can follow from a finite trace.
function repetition(hits, stop) {
  const n = hits.length - 1;
  for (let lag = 1; lag * 3 <= n; lag++) {
    const period = (hits[n].t - hits[n - 3 * lag].t) / 3;
    const peaks = hits[n].maxima - hits[n - lag].maxima;
    const returns = hits[n].up - hits[n - lag].up;
    if (peaks < 1 || !(period > 0)) continue;
    // A long tail without the expected next crossing invalidates an old match.
    const gap = hits[n - lag + 1].t - hits[n - lag].t;
    if (stop - hits[n].t > gap + 1e-8 * period) continue;
    let residual = 0;
    for (let j = n; j >= n - 2 * lag; j--) {
      const a = hits[j], b = hits[j - lag];
      residual = Math.max(residual, Math.abs(a.y - b.y), Math.abs(a.z - b.z));
      if (a.side !== b.side || Math.min(a.speed, b.speed) < 1e-6 || residual > 1e-8 ||
          Math.abs(a.t - b.t - period) > 1e-8 * period ||
          a.maxima - b.maxima !== peaks || a.up - b.up !== returns) break;
      if (j === n - 2 * lag) {
        const {side, y, z} = hits[n];
        return {status:'repeat', period, peaks, returns, residual, section:{side, y, z}};
      }
    }
  }
  return {};
}

export function simulate(p) {
  const {alpha, beta, m0, m1, gamma, settle, duration} = p;
  let {x, y, z} = p;
  if (![alpha, beta, m0, m1, gamma, settle, duration, x, y, z].every(Number.isFinite) ||
      settle < 0 || settle > 5000 || duration < 1 || duration > 1000) {
    throw new RangeError('Use finite numbers, settling time 0–5000 and duration 1–1000.');
  }

  const samples = [], hits = [];
  const count = Math.min(24000, Math.max(1024, Math.ceil(duration * 120)));
  const stop = settle + duration;
  const X = new Float64Array(ORDER + 1), Y = X.slice(), Z = X.slice();
  const derivative = new Float64Array(ORDER);
  const commonNorm = Math.max(3, Math.abs(beta) + Math.abs(gamma));
  let t = 0, steps = 0, maxima = 0, up = 0, trend = 0, lastSign = 0;
  let xmin = Infinity, xmax = -Infinity, area = 0, stationary = true;

  const empty = {period:null, peaks:null, returns:null, residual:null, section:null};
  const failed = status => ({status, samples:[], steps, maxima:null, range:[null,null], mean:null, ...empty});
  while (t < stop) {
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) >= ESCAPE) return failed('escaped');
    if (steps >= MAX_STEPS) return failed('limit');
    steps++;
    const visible = t >= settle;
    const boundary = visible ? stop : settle;
    const side = Math.sign(x);
    const dy = x - y + z, dz = -beta * y - gamma * z;
    // At a threshold use the first nonzero derivative to select the next side.
    const outward = side * alpha * ((y - (1 + m0) * side) || dy || dz) > 0;
    const outer = Math.abs(x) > 1 || (Math.abs(x) === 1 && outward);
    const slope = 1 + (outer ? m1 : m0);
    const dx = outer ? alpha * (y - (1 + m0) * side - slope * (x - side))
                     : alpha * (y - slope * x);
    const norm = Math.max(commonNorm, Math.abs(alpha) * (1 + Math.abs(slope)));
    const fixed = dx === 0 && dy === 0 && dz === 0;
    const h = Math.min(boundary - t, 0.125, fixed ? 0.125 : 1 / norm);
    if (!(t + h > t) || !Number.isFinite(dx + dy + dz)) return failed('limit');

    // In a fixed region the field is A U + c. The scaled Taylor coefficients
    // obey U[j+1] = h A U[j]/(j+1) for j >= 1. Limit ||h A||∞ to one.
    X[0] = x; Y[0] = y; Z[0] = z;
    X[1] = h * dx; Y[1] = h * dy; Z[1] = h * dz;
    for (let j = 1; j < ORDER; j++) {
      const f = h / (j + 1);
      X[j + 1] = (f * alpha) * (Y[j] - slope * X[j]);
      Y[j + 1] = f * (X[j] - Y[j] + Z[j]);
      Z[j + 1] = -(f * beta) * Y[j] - (f * gamma) * Z[j];
    }
    for (let j = 0; j < ORDER; j++) derivative[j] = (j + 1) * X[j + 1];
    const cuts = roots(derivative);
    cuts.push(1);
    let u = 0, switchAt = 0, prev = x;
    if (visible && !lastSign) lastSign = Math.sign(x);
    for (const v of cuts) {
      let next = evaluate(X, v);
      const outwardHit = Math.abs(next) > 1 ||
        (Math.abs(next) === 1 && next * evaluate(derivative, v) > 0);
      if (outer ? side * next < 1 : outwardHit) {
        switchAt = outer ? side : Math.sign(next);
        u = bisect(X, u, v, switchAt);
        next = switchAt;
      } else {
        u = v;
      }
      if (visible) {
        xmin = Math.min(xmin, prev, next);
        xmax = Math.max(xmax, prev, next);
        if (trend > 0 && next < prev) maxima++;
        if (next !== prev) trend = Math.sign(next - prev);
        if (lastSign < 0 && next > 0) up++;
        if (next !== 0) lastSign = Math.sign(next);
      }
      prev = next;
      if (switchAt) break;
    }

    const end = u === 1 && h === boundary - t ? boundary : t + h * u;
    if (!(end > t)) return failed('limit');
    if (visible) {
      area += h * integral(X, u);
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) > 1e-10) stationary = false;
      while (samples.length <= count) {
        const time = samples.length === count ? stop : settle + duration * samples.length / count;
        if (time > end) break;
        const s = Math.min(u, (time - t) / h);
        samples.push([time, evaluate(X, s), evaluate(Y, s), evaluate(Z, s)]);
      }
    }
    t = end;
    x = prev; y = evaluate(Y, u); z = evaluate(Z, u);
    if (!Number.isFinite(x + y + z)) return failed('limit');
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) >= ESCAPE) return failed('escaped');
    if (visible && switchAt && !outer) {
      if (hits.length >= 8192) hits.splice(0, 4096);
      const speed = switchAt * alpha * (y - (1 + m0) * switchAt);
      hits.push({t, side:switchAt, y, z, maxima, up, speed});
    }
  }
  return {
    samples, status:stationary ? 'stationary' : 'trace', steps, maxima:stationary ? 0 : maxima,
    range:[xmin, xmax], mean:area / duration, ...empty,
    ...(stationary ? {} : repetition(hits, stop))
  };
}

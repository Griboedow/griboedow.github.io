// Stationary states of the dimensionless three-segment Chua circuit.
// This is a floating-point diagnostic. The guard keeps ambiguous signs out
// of the classification, including cancellation in the Hurwitz determinant.
const nearZero = (value, scale) =>
  !Number.isFinite(value) || Math.abs(value) <= 1e-12 * Math.max(1, scale);

function stability(alpha, beta, gamma, slope) {
  // det(sI - J) = (s + h)(s² + a s + b) - alpha (s + gamma).
  const a = 1 + gamma;
  const b = beta + gamma;
  const h = alpha * (1 + slope);
  const A = h + a;
  const B = b + a * h - alpha;
  const C = h * b - alpha * gamma;
  const H = A * B - C;
  const hScale = alpha * (1 + Math.abs(slope));
  const aScale = hScale + a;
  const bScale = b + a * hScale + alpha;
  const cScale = hScale * b + alpha * gamma;
  if (nearZero(A, aScale) || nearZero(B, bScale) || nearZero(C, cScale) ||
      nearZero(H, aScale * bScale + cScale)) return 'Unresolved';
  return A > 0 && B > 0 && C > 0 && H > 0 ? 'Attracting' : 'Unstable';
}

export function equilibria({alpha, beta, m0, m1, gamma}) {
  if (![alpha, beta, m0, m1, gamma].every(Number.isFinite) ||
      alpha <= 0 || beta <= 0 || gamma < 0) {
    throw new RangeError('Use positive α and β, nonnegative γ and finite diode slopes.');
  }
  // y = gamma x / (beta + gamma), z = -beta x / (beta + gamma).
  // Scale by the larger parameter so the sum cannot overflow.
  const scale = Math.max(beta, gamma);
  const sum = beta / scale + gamma / scale;
  const c = (beta / scale) / sum;
  const d = (gamma / scale) / sum;
  const inner = m0 + c;
  const outer = m1 + c;
  const points = [{x: 0, y: 0, z: 0, stability: stability(alpha, beta, gamma, m0)}];

  // These two ratios and their corresponding slopes are exactly representable.
  if ((gamma === 0 && m0 === -1) || (gamma === beta && m0 === -0.5)) {
    points[0].stability = 'Non-isolated';
    const extent = m0 === m1 ? 'every real x' : 'every x from −1 to 1';
    return {points, note: 'There is a line of equilibria for ' + extent + '. Only the origin is listed.'};
  }
  if (nearZero(inner, Math.abs(m0) + c)) {
    points[0].stability = 'Unresolved';
    return {points, note: 'The inner slope is at or near −β/(β + γ). At equality all |x| ≤ 1 give equilibria. The outer roots are unresolved.'};
  }
  // For x ≥ 1 solve inner + outer (x − 1) = 0. Odd symmetry gives the other side.
  if (nearZero(outer, Math.abs(m1) + c)) {
    return {points, note: 'The outer slope is at or near −β/(β + γ). Only the origin is shown. At exact equality there are no outer roots for this inner slope.'};
  }
  if (Math.sign(inner) !== Math.sign(outer)) {
    const x = 1 - inner / outer;
    if (!Number.isFinite(x) || nearZero(x - 1, x)) {
      return {points, note: 'The outer pair lies too close to the diode corners or beyond numerical range. Only the origin is shown.'};
    }
    const label = stability(alpha, beta, gamma, m1);
    for (const sign of [1, -1]) {
      points.push({x: sign * x, y: sign * x * d || 0, z: -sign * x * c, stability: label});
    }
  }
  const note = points.some(p => p.stability === 'Unresolved')
    ? 'One or more linear stability tests are too close to a boundary or exceed numerical range.' : '';
  return {points, note};
}

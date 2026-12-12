// Folded paths P from docs/frontier-combs.md. The period lists the
// branch orders from right to left. Each 3 consumes one dyadic tile,
// each 4 consumes two. All cases share exactly the same x + y signal.
export const combs = [
  ['All trivalent', '3'],
  ['All four-way', '4'],
  ['Alternating 3, 4', '34'],
  ['Alternating 4, 3', '43'],
  ['Pair then cross', '334'],
  ['Cross then pair', '433'],
  ['Three then cross', '3334'],
  ['Twin crosses', '344']
].map(([name, orders], i) => ({
  id: i + 1, name, orders, entropy: Math.log(4),
  tiles: Array.from(orders, d => d === '3' ? 'U' : 'UD').join('')
}));

// Deterministic quadrature of the invariant law P_*Lebesgue. Direct
// phase sampling avoids collapse of iterated binary floating-point orbits.
export function comb(caseNumber, count) {
  const design = combs[caseNumber - 1];
  if (!design || design.id !== caseNumber) throw new RangeError('Unknown comb case');
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Invalid sample count');
  const points = new Float64Array(3 * count);
  const step = (Math.sqrt(5) - 1) / 2;
  for (let k = 0; k < count; ++k) {
    const s = ((k + 1) * step) % 1;
    const i = 3 * k;
    if (s >= 0.5) {
      points[i] = 2 - 2 * s;
    } else if (s > 0) {
      const n = -Math.ceil(Math.log2(s)) - 1;
      const a = 2 ** (-n - 1);
      const v = 6 * s - 3 * a;
      const shift = design.tiles[n % design.tiles.length] === 'D'
        ? Math.min(v, a, 3 * a - v) : 0;
      points[i] = a + Math.max(0, v - 2 * a) + shift;
      points[i + 1] = Math.max(0, Math.min(v, 2 * a - v)) - shift;
    }
  }
  return points;
}

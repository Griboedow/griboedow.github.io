// The v=0 sections of the six-branch torus maps in product_cables.py.
// The count refers to the section. The full attractor is connected.
const depth = 12;
const batch = 65536;
const tau = 2 * Math.PI;

export const cables = [
  [5, 'Knotted cable'],
  [27, 'Rosette'],
  [1, 'Single winding'],
  [3, 'Three coils'],
  [7, 'Seven turns'],
  [9, 'Trefoil cores'],
  [11, 'Eleven turns'],
  [15, 'Three five-turn knots'],
  [45, 'Ninefold split'],
  [81, 'Fine rosette']
].map(([id, name]) => {
  let components = 1;
  const stages = [1];
  while (id % (3 * components) === 0) stages.push(components *= 3);
  return {id, name, components, stages, firstLayer: 'T(6, −' + id + ')', depth};
});

// NumPy PCG64 seeded with 20261212. Reproduce the uint8 six-way choices
// in the Python section sampler, including its partially consumed words.
function histories() {
  let state = 288581714894277682817600683182647434277n;
  let high = -1;
  function next32() {
    if (high !== -1) {
      const v = high;
      high = -1;
      return v;
    }
    state = BigInt.asUintN(128, state * 47026247687942121848144207491837523525n +
      87018563653376752891072167752626294075n);
    const x = BigInt.asUintN(64, state ^ (state >> 64n));
    const r = state >> 122n;
    const y = BigInt.asUintN(64, (x >> r) | (x << (64n - r)));
    high = Number(y >> 32n);
    return Number(y & 0xffffffffn);
  }
  return size => {
    const digits = new Uint8Array(size);
    for (let i = 0; i < size;) {
      const v = next32();
      for (let shift = 0; shift < 32 && i < size; shift += 8) {
        const product = 6 * ((v >>> shift) & 255);
        if ((product & 255) >= 4) digits[i++] = product >>> 8;
      }
    }
    return digits;
  };
}

export function cable(a, count) {
  if (!Number.isSafeInteger(a) || a % 2 === 0) throw new RangeError('Expected an odd winding');
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Invalid sample count');
  const out = new Float64Array(3 * count);
  const generate = histories();
  for (let start = 0; start < count; start += batch) {
    const size = Math.min(batch, count - start);
    const digits = generate(size * depth);
    for (let j = 0; j < size; j++) {
      const i = start + j;
      const angle = (i + 0.5) / count;
      let u = angle, v = 0, x = 0, y = 0, re = 1, im = 0;
      for (let k = 0; k < depth; k++) {
        const d = digits[k * size + j];
        u = (u + d % 2) / 2;
        v = ((v - a * u + (d >> 1)) / 3) % 1;
        if (v < 0) v++;
        const c = Math.cos(tau * v), s = Math.sin(tau * v);
        x += 0.875 * (re * c - im * s);
        y += 0.875 * (im * c + re * s);
        const t = tau * (u - v);
        const cr = 0.1 * Math.cos(t), ci = 0.1 * Math.sin(t);
        const next = re * cr - im * ci;
        im = im * cr + re * ci;
        re = next;
      }
      out[3 * i] = (1.375 + x) * Math.cos(tau * angle);
      out[3 * i + 1] = (1.375 + x) * Math.sin(tau * angle);
      out[3 * i + 2] = y;
    }
  }
  return out;
}

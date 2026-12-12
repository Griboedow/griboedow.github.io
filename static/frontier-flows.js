// Clock phase zero of the autonomous fields in research/frontier/flow_knots.py.
// Each row gives the companion winding, frame, disk frequencies and modulation.
const designs = [
  ['Twin trefoils', 2, 3, -1, [3, -2], [1, -3], [0, 0, 0], [0, 0, 0]],
  ['Three cinquefoils', 2, 5, 1, [1, 4, -3], [2, -1, 5], [0, 0, 0], [0, 0, 0]],
  ['Crimped rings', 3, -4, 2, [-3, 2], [-2, -1], [47, -38, 77], [4, 3, 5]],
  ['Braided handles', 2, 3, 4, [5, 1], [2, -4], [-45, 50, -94], [3, 2, 3]],
  ['Six-loop fan', 3, 2, 0, [1, 4], [0, 1], [50, 30, 65], [6, 6, 6]],
  ['Interlaced crescents', 2, -3, -2, [3, 2, 1], [2, -3, 4], [44, -39, 93], [2, 5, 2]],
  ['Fourfold collar', 2, 3, 2, [1, -2, 2, -1], [-1, 2, 5, -2], [-38, 44, -67], [4, 4, 4]],
  ['Opposed loops', 2, 5, -3, [-1, 5], [1, 3], [50, 50, 100], [2, 1, 2]],
];
const degrees = [2, 3, 5, 7];
const tau = 2*Math.PI;
const {sin, cos} = Math;

export const flows = designs.map(([name, p, q, , offsets], index) => {
  const n = offsets.length;
  return {id:index+1, name, degrees:degrees.slice(0,n), winding:'T('+(n*p)+','+(n*q)+')'};
});

// Contiguous basin blocks. Each of the first count % n blocks gets one extra point.
export function flow(caseNumber, count) {
  if (!Number.isInteger(caseNumber) || !designs[caseNumber-1]) throw new RangeError('Unknown flow case');
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Invalid sample count');
  const [, p, q, j, offsets, twists, drift, [h,k,l]] = designs[caseNumber-1];
  const [A,B,C] = drift.map(value => value/100);
  const n = offsets.length, width = 1.5/(n*p);
  // Both moduli are primes with all four degrees as primitive roots.
  const modulus = count <= n*150066 ? 150067 : 50002853;
  const angle = tau/modulus, out = new Float64Array(3*count);
  let index = 0;
  for (let i=0; i<n; i++) {
    const d = degrees[i], m = offsets[i], twist = twists[i], phase = tau*i/(n*p);
    const length = Math.floor(count/n) + (i < count%n ? 1 : 0);
    let numerator = 1, x = 0, y = 0;
    for (let step=-64; step<length; step++) {
      const t = angle*numerator, c = cos(twist*t), s = sin(twist*t);
      const next = .65*cos(m*t)+(c*x-s*y)/(2*d);
      y = .65*sin(m*t)+(s*x+c*y)/(2*d);
      x = next;
      numerator = numerator*d % modulus;
      if (step < 0) continue;
      const theta = angle*numerator, phi = p*theta;
      const a = q*theta+phase+C*sin(l*phi), u = cos(j*theta), v = sin(j*theta);
      const radius = 2.4+A*cos(h*phi)+cos(a)+width*(u*x-v*y);
      out[index++] = radius*cos(phi);
      out[index++] = radius*sin(phi);
      out[index++] = B*sin(k*phi)+sin(a)+width*(v*x+u*y);
    }
  }
  return out;
}

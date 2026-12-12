// The covering orbit in research/frontier/projection_shells.py.
// A design row gives the six aperture masks followed by aperture radius,
// thickness, petal and wave orders, amplitude, ripples, fourth, twist, curl,
// and shear. All parameters except the orders are in hundredths.
const special = {
  1: ['One mouth', ['', '', '', '', '4', ''], 182, 23, 6, 2, 45, -19, 10, 95, 14, 17],
  2: ['Double iris', ['', '', '', '', '4', '4'], 193, 24, 5, 1, 41, 28, -24, 95, 25, -13],
  6: ['Six windows', Array(6).fill('4'), 190, 31, 4, 2, 8, 2, -64, 10, 0, 0],
  21: ['Loaded die', ['4', '023568', '08', '02468', '048', '0268'], 169, 20, 3, 2, 3, 4, -59, 0, 0, 0],
  30: ['Crosslight', Array(6).fill('13457'), 164, 23, 4, 3, 28, -12, -24, 29, 17, 7],
  36: ['Reeds', Array(3).fill(['023568', '012678']).flat(), 172, 16, 5, 3, 22, -15, 20, 140, -14, 3],
  48: ['Eightfold vents', Array(6).fill('01235678'), 167, 14, 3, 2, 14, -12, 34, 41, 8, -15],
  54: ['Whorl', Array(6).fill('012345678'), 176, 12, 5, 2, 25, 16, -24, 145, 22, 12]
};

function design(k) {
  if (special[k]) return special[k];
  const masks = Array(6).fill('');
  for (let i = 0; i < k; i++) {
    const index = (17*i + 7) % 54;
    masks[Math.floor(index / 9)] += String(index % 9);
  }
  return ['Shell ' + k, masks, 167, 16, 3 + k%5, 1 + k%3, 11 + k%17, 8 - k%19,
    3*(k%25) - 36, 17*(k%13) - 102, 3*(k%11) - 15, 8 - k%17];
}

export const shells = Array.from({length: 54}, (_, i) => {
  const id = i + 1;
  return {id, name: design(id)[0], genus: i, fixed: 165892 - 2*id};
});

const faces = 3456, degree = 81, period = faces * degree;
const {floor, max, min, abs, sqrt, cos, sin, tan, exp, PI} = Math;

// The 81 small triangles in one face chart. Each inverse uses the current
// vertex order or its reversal when a shared edge flips the chart.
function subdivision() {
  const pins = [[4, 2], [7, 2], [7, 5]];
  const colour = ([i, j]) => (i&1) + (j&1);
  const inverse = new Int8Array(degree * 2 * 6);
  const redirect = new Int8Array(degree);
  let index = 0;
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j <= i; j++) {
      const square = [[i,j], [i+1,j], [i+1,j+1], [i,j+1]];
      if ((i+j)%2) square.push(square.shift());
      for (const k of i === j ? [1] : [1,3]) {
        const tri = [square[0], square[k], square[2]].sort((a,b) => colour(a) - colour(b));
        redirect[index] = pins.findIndex(([u,v], a) => tri[a][0] === u && tri[a][1] === v);
        for (let flip = 0; flip < 2; flip++) {
          const [a,b,c] = flip ? tri.slice().reverse() : tri;
          inverse.set([a[0], a[1], b[0]-a[0], b[1]-a[1], c[0]-b[0], c[1]-b[1]],
            6*(index + flip*degree));
        }
        index++;
      }
    }
  }
  return {inverse, redirect};
}
const {inverse, redirect} = subdivision();

function mesh(masks) {
  const triangles = new Int8Array(faces*12);
  const neighbours = new Uint16Array(faces*3), swaps = new Uint8Array(faces*3);
  const edges = new Map();
  let n = 0;

  // Encode the four integer material coordinates into [0, 4394).
  const key = ([x,y,z,t]) => (((x+6)*13 + (y+6))*13 + (z+6))*2 + t;
  function triangle(a,b,c) {
    const vertices = [a,b,c], codes = vertices.map(key);
    for (let i = 0; i < 3; i++) {
      triangles.set(vertices[i], n*12 + i*4);
      const u = codes[(i+1)%3], v = codes[(i+2)%3];
      const edge = min(u,v)*4394 + max(u,v);
      const side = n*3 + i, match = edges.get(edge);
      if (match === undefined) {
        edges.set(edge, [side, codes[0]]);
      } else {
        const [other, first] = match;
        neighbours[side] = floor(other/3);
        neighbours[other] = n;
        swaps[side] = swaps[other] = i === 1 ? first !== codes[0] : i !== other%3;
        edges.delete(edge);
      }
    }
    n++;
  }
  function square(a,b,c,d) {
    if ((a[0]+a[1]+a[2]+a[3]) % 2 === 0) [a,b,c,d] = [b,c,d,a];
    triangle(a,b,c);
    triangle(a,d,c);
  }

  for (let face = 0; face < 6; face++) {
    const axis = floor(face/2), mask = masks[face];
    const vertex = (i,j,t) => {
      const v = [0,0,0,t];
      v[axis] = face%2 === 0 ? 6 : -6;
      v[(axis+1)%3] = i-6;
      v[(axis+2)%3] = j-6;
      return v;
    };
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 12; j++) {
        const patch = floor(i/4) + 3*floor(j/4);
        if (mask.includes(patch) && i%4 > 0 && i%4 < 3 && j%4 > 0 && j%4 < 3) continue;
        for (let t = 0; t < 2; t++) {
          square(vertex(i,j,t), vertex(i+1,j,t), vertex(i+1,j+1,t), vertex(i,j+1,t));
        }
      }
    }
    for (let patch = 0; patch < 9; patch++) {
      if (!mask.includes(patch)) continue;
      const x = 4*(patch%3) + 1, y = 4*floor(patch/3) + 1;
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          const a = x+i, b = y+2*j, c = x+2*j, d = y+i;
          square(vertex(a,b,0), vertex(a+1,b,0), vertex(a+1,b,1), vertex(a,b,1));
          square(vertex(c,d,0), vertex(c,d+1,0), vertex(c,d+1,1), vertex(c,d,1));
        }
      }
    }
  }
  if (n !== faces || edges.size) throw new Error('Invalid shell mesh');
  return {triangles, neighbours, swaps};
}

// Hierholzer's algorithm. An edge is numbered 81*face + subdivision index.
function circuit(neighbours, swaps) {
  const counts = new Uint8Array(faces), stack = new Int32Array(period+1);
  const tour = new Int32Array(period), charts = new Uint16Array(period);
  let top = 0, remaining = period;
  stack[0] = -1;
  while (top >= 0) {
    const last = stack[top];
    let face = last < 0 ? 0 : floor(last/degree);
    const side = redirect[last%degree];
    if (side >= 0) face = neighbours[3*face+side];
    const k = counts[face];
    if (k === degree) {
      top--;
      if (last >= 0) {
        const flip = side >= 0 ? swaps[3*floor(last/degree)+side] : 0;
        tour[--remaining] = floor(last/degree);
        charts[remaining] = 6*(last%degree + degree*flip);
      }
    } else {
      counts[face]++;
      stack[++top] = degree*face + (8*k + 13*face + 17)%degree;
    }
  }
  if (remaining !== 0) throw new Error('Incomplete shell circuit');
  return {tour, charts};
}

export function shell(caseNumber, count = period) {
  if (!Number.isInteger(caseNumber) || caseNumber < 1 || caseNumber > 54) {
    throw new RangeError('Expected a shell case from 1 to 54');
  }
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Invalid sample count');
  const out = new Float64Array(3*count);
  if (!count) return out;
  const [, masks, aperture, thickness, petals, waves, amplitude, ripples, fourth,
    twist, curl, shear] = design(caseNumber);
  const {triangles, neighbours, swaps} = mesh(masks);
  const {tour, charts} = circuit(neighbours, swaps);
  const q = new Float64Array(4), radius = aperture/100;
  let seed = 12803 + caseNumber;
  for (let i = 0; i < count; i++) {
    // Stratified sampling without replacement for shorter displays. The
    // full orbit is in time order, and longer requests repeat it periodically.
    let phase = i%period;
    if (count < period) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const lo = floor(i*period/count), hi = floor((i+1)*period/count);
      phase = lo + floor((hi-lo)*seed/4294967296);
    }
    // Sixteen inverse contractions, with exact integer numerators (< 2^53).
    let u = 0, v = 0, den = 1;
    for (let j = 15; j >= 0; j--) {
      const k = charts[(phase+j)%period];
      const a = den*inverse[k] + inverse[k+2]*u + inverse[k+4]*v;
      v = den*inverse[k+1] + inverse[k+3]*u + inverse[k+5]*v;
      u = a;
      den *= 9;
    }
    u /= den;
    v /= den;
    for (let j = 0; j < 4; j++) {
      const k = 12*tour[phase] + j;
      const a = triangles[k], b = triangles[k+4], c = triangles[k+8];
      q[j] = a + (b-a)*u + (c-b)*v;
    }

    // Round the aperture before applying the angular and radial charts.
    let axis = abs(q[0]) >= abs(q[1]) ? 0 : 1;
    if (abs(q[2]) > abs(q[axis])) axis = 2;
    const h = (axis+1)%3, l = (axis+2)%3;
    const col = min(2, floor((q[h]+6)/4)), row = min(2, floor((q[l]+6)/4));
    if (masks[2*axis + (q[axis] < 0 ? 1 : 0)].includes(col + 3*row)) {
      const x0 = col*4-4, y0 = row*4-4, dx = q[h]-x0, dy = q[l]-y0;
      const r = max(abs(dx),abs(dy)), length = sqrt(dx*dx+dy*dy);
      const scale = (r <= 1 ? radius*r : radius + (r-1)*(2*length/r-radius))/length;
      q[h] = x0 + dx*scale;
      q[l] = y0 + dy*scale;
    }
    let x = tan(q[0]*(PI/24)), y = tan(q[1]*(PI/24)), z = tan(q[2]*(PI/24));
    const norm = sqrt(x*x+y*y+z*z);
    x /= norm;
    y /= norm;
    z /= norm;
    let re = x, im = y;
    for (let j = 1; j < petals; j++) {
      const a = re*x-im*y;
      im = im*x+re*y;
      re = a;
    }
    const b = waves*PI*z, phi = (twist*z + curl*sin(b))/100;
    const shape = amplitude*re + ripples*cos(b) + fourth*(x**4 + y**4 + z**4 - 0.6);
    const r = exp(shape/100)*(1 + thickness*(2*q[3]-1)/100);
    const X = r*(x*cos(phi)-y*sin(phi)), Y = r*(y*cos(phi)+x*sin(phi));
    out[3*i] = X;
    out[3*i+1] = Y;
    out[3*i+2] = r*z + shear*(X*X-Y*Y)/100;
  }
  return out;
}

// The forward recurrences mirror research/atlas/*.py. Angles on the rational
// grids advance by integer arithmetic, never by iterating floating point turns.
const period = 1000000007;
const angle = 2*Math.PI/period;
const {sin, cos} = Math;

export function decode(row) {
  const b = row.bounds, p = row.params;
  if (row.family === 'lace' && p.hex) {
    if (!/^(?:[0-9a-e]{3})+$/.test(p.hex)) throw new Error('Bad mesh code');
    const digits = p.hex.match(/.../g).map(s => Array.from(s, x => parseInt(x, 16)));
    return {...row, params:{m:p.m, digits}, rate:b.rate_upper, entropy:'log '+b.branches,
      name:'Mesh '+p.m+' · trial '+row.trial, theorem:'Mixing suspension with Hausdorff dimension '+b.dimension+
        (b.cycles ? '. Its second homology has infinite rank.' : '. The whole attractor is contractible.')};
  }
  if (row.name) return row;
  if (row.family === 'graph') {
    const rate = p.r+'/100';
    return {...row, name:'Trace '+p.t+' · trial '+row.trial, rate,
      entropy:'log L, L = ('+p.t+' + √'+(p.t*p.t-4)+')/2',
      theorem:'Mixing attracting torus with '+b.fixed+' fixed '+(b.fixed===1?'point':'points')+
        ' and box dimension 3 + log('+rate+')/log L.'};
  }
  if (row.family !== 'solenoid') throw new Error('Unknown family');
  return {...row, name:'Degree '+p.d+' · trial '+row.trial, rate:b.radius,
    entropy:'log '+p.d, theorem:'A mixing solenoid of Hausdorff dimension 5/3. Almost every orbit in the tube accumulates on the entire set.'};
}

export function sample(row, n) {
  const p = row.params, out = new Float64Array(3*n);
  let u = 161803399, v = 141421357, x = 0, y = 0, z = 0;
  if (row.family === 'solenoid') {
    for (let i=-64;i<n;i++) {
      const a = angle*u;
      u = u*p.d % period;
      const b = angle*u, phi = p.h*b;
      const amp = (p.a+p.u*((1+cos(phi))/2)**p.l)/100;
      const arg = p.m*a+p.v/10*sin(phi)+p.f/10;
      const r = ((1+p.b/100*cos(a))/p.d)**(p.p/p.q);
      const c = cos(p.j*a), s = sin(p.j*a);
      const next = amp*cos(arg)+p.c/100*cos(p.k*b)+r*(c*x-s*y);
      y = amp*sin(arg)+p.c/100*sin(p.k*b)+r*(s*x+c*y);
      x = next;
      if (i<0) continue;
      out[3*i] = (1.05+x)*cos(b);
      out[3*i+1] = (1.05+x)*sin(b);
      out[3*i+2] = y;
    }
  } else if (row.family === 'graph') {
    const r = p.r/100, e = p.e/100;
    for (let i=-64;i<n;i++) {
      const next = (p.t*v-u+period)%period;
      u=v; v=next;
      const a = angle*u, b = angle*v;
      z = r*z+(1-r)*sin(a);
      if (i<0) continue;
      const ridge = ((1+cos(p.a*a+p.b*b))/2)**p.p;
      const beat = (10+p.c*cos(p.d*a+p.h*b+p.f*Math.PI/6))/(10+p.c);
      const tube = 1+.9*((1-e)*(2*ridge*beat-1)+e*z);
      const radius = 2.1+tube*cos(b);
      out[3*i] = radius*cos(a);
      out[3*i+1] = radius*sin(a);
      out[3*i+2] = tube*sin(b);
    }
  } else if (row.family === 'lace') {
    let seed = 0x9e3779b9;
    for (let i=-32;i<n;i++) {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      const d = p.digits[Math.floor(seed*p.digits.length/4294967296)];
      x=(x+d[0])/p.m; y=(y+d[1])/p.m; z=(z+d[2])/p.m;
      if (i<0) continue;
      out[3*i]=x; out[3*i+1]=y; out[3*i+2]=z;
    }
  } else throw new Error('Unknown map');
  return out;
}

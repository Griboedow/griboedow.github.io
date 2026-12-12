// Bits 0,1,2 index the three entries of a nonzero binary column.
// The first entry in each array fixes the zero vector.
const id = [0,1,2,3,4,5,6,7];
export const labels = id.slice(1);
const generators = {
  A: [0,1,2,3,6,7,4,5],
  B: [0,1,2,3,7,6,5,4],
  C: [0,4,3,7,1,5,2,6],
  D: [0,4,6,2,5,1,3,7],
};
const product = (g,h) => h.map(i => g[i]);
const key = g => g.join('');
const dot = (i,j) => [0,1,1,0,1,0,0,1][i & j];
const dual = g => id.map(x => id.find(y => [1,2,4].every(i => dot(x,i) === dot(y,g[i]))));

function closure(steps) {
  const elements = new Map([[key(id), {name:'I', points:id, lines:id}]]);
  for (const {name,points} of elements.values()) {
    for (const [letter, step] of Object.entries(steps)) {
      const g = product(points, step);
      if (elements.has(key(g))) continue;
      elements.set(key(g), {name:(name === 'I' ? '' : name)+letter, points:g, lines:dual(g)});
    }
  }
  return [...elements.values()];
}
export const loops = closure(generators);

function permutations(prefix, rest, out) {
  if (!rest.length) out.push(prefix);
  for (const n of rest) permutations([...prefix,n],rest.filter(x=>x!==n),out);
  return out;
}
const names = permutations([0],labels,[]);
const matched = new Map();
function matches(g) {
  if (!matched.has(g)) {
    matched.set(g,new Set(names.filter(perm => labels.every(i=>perm[g.points[i]]===g.lines[perm[i]]))));
  }
  return matched.get(g);
}
export function compare(first,second) {
  const b = matches(second);
  const common = [...matches(first)].filter(a=>b.has(a));
  const fixed = side => labels.filter(i => first[side][i]===i && second[side][i]===i);
  return {count:common.length, firstCount:matches(first).size, secondCount:b.size, map:common[0],
          points:fixed('points'), lines:fixed('lines')};
}

// Find a Klein four witness using only words in the selected two probes.
export function witness(first,second) {
  const involutions=closure({1:first.points,2:second.points}).filter(g =>
    g.name!=='I' && labels.every(i=>g.points[g.points[i]]===i));
  for (const a of involutions) {
    for (const b of involutions) {
      if (a!==b && labels.every(i=>a.points[b.points[i]]===b.points[a.points[i]])) return [a,b];
    }
  }
  return null;
}

export function schedule(ticks) {
  const sums = new Map();
  for (const a of ticks) for (const b of ticks) {
    if (b<a) continue;
    if (!sums.has(a+b)) sums.set(a+b,[]);
    sums.get(a+b).push([a,b]);
  }
  const [sum,pairs] = [...sums].sort((a,b)=>b[1].length-a[1].length || a[0]-b[0])[0] || [null,[]];
  const length=ticks.length, rank=length-pairs.length;
  return {sum,pairs,rank, fixed:length>10 && rank>5,
    interval:length>11 && rank>6, unknown:length>12 && rank>6};
}

// The first n standard columns have n(n+1)/2 entries. With a spare
// diagonal entry the fixed trace always removes exactly one choice.
export function familyTest(p,k,n) {
  const size=k*(k+3)/2-1;
  const power=e=>(BigInt(p)**BigInt(e)).toLocaleString('en-US');
  const types=Array.from({length:p},(_,i)=>i);
  const blocks=n<k?[types]:n===k?[[0],types.slice(1)]:types.map(i=>[i]);
  const survivors=power(n<k?size-n*(n+1)/2:k);
  return {blocks,survivors,degree:power(size)};
}

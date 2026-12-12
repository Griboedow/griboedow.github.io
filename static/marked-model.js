// Bit zero is the first coordinate in the article. All operations are over F₂.
export const binary = (x,k) => x.toString(2).padStart(k,'0').split('').reverse().join('');
export const basis = k => Array.from({length:k},(_,i)=>1<<i);
export const directions = k => Array.from({length:(1<<k)-1},(_,i)=>i+1)
  .sort((a,b)=>weight(a)-weight(b)||a-b);

function weight(v) {
  let total=0;
  while (v) { v &= v-1; total++; }
  return total;
}

function apply(rows,v) {
  return rows.reduce((w,r,i)=>w|((weight(r&v)%2)<<i),0);
}

// A tile is one upper triangular matrix C with its entire vector fiber.
export function testLoops(k, selected, target) {
  const size=1<<k;
  const tiles=[[],[]], matrices=[[],[]];
  const survivors=[0,0];
  const probes=[...selected];
  const annihilators=directions(k).filter(r=>probes.every(v=>weight(r&v)%2===0));
  const rank=k-Math.log2(1+annihilators.length);
  const witness=annihilators[0];
  const mask=target ? size/2 : 0;
  for(let id=0;id<2**(k*(k+1)/2);id++){
    let bits=id, trace=0;
    const rows=[];
    for (let i=0;i<k;i++){
      rows.push(((bits<<i)&(size-1)));
      trace^=bits&1;
      bits>>=k-i;
    }
    const kept=probes.every(v=>apply(rows,v)===(mask&v));
    tiles[trace].push(kept);
    matrices[trace].push(id);
    if(kept) survivors[trace]+=size;
  }
  let aligned;
  if(witness) {
    // Change the first nonzero row of the witness. Our packed matrix omits its leading zeros.
    const i=Math.log2(witness&-witness);
    const delta=(witness>>i)<<(i*k-i*(i-1)/2);
    const positions=new Map(matrices[1].map((id,j)=>[id,j]));
    aligned=matrices[0].map(id=>tiles[1][positions.get(id^delta)]);
  }
  return {tiles, aligned, survivors, rank, witness, sheets:tiles[0].length*size};
}

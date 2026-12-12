// The crossing example fixes y=2 and chooses 14 distinct illustrative heights.
// Round only the second decoded base increment, in units of 1/10000.
export function crossing(tick, index, resolution=0) {
  const tau=tick/2000;
  const round=n=>resolution ? Math.round(n/resolution)*resolution : n;
  const states=Array.from({length:14},(_,i)=>({
    name:(i%2?'L':'P')+(1+Math.floor(i/2)),
    height:(2*i-13)/5,
    code:round(tick*(2*i-13))
  }));
  const code=states[index].code;
  return {tau, displacement:tick/1000, increment:code/10000,
    height:tick ? code/(5*tick) : null,
    states, matches:states.filter(s=>s.code===code).map(s=>s.name)};
}

export function responses(k, type, word) {
  // Any k independent bits, then the bit forced by the prescribed parity.
  const bits=Array.from({length:k},(_,i)=>(word>>i)&1);
  return bits.concat(bits.reduce((a,b)=>a^b,type));
}

export function compatible(k, prefix) {
  const parity=prefix.reduce((a,b)=>a^b,0);
  return [0,1].map(t=>prefix.length<=k ? 2**(k-prefix.length) : Number(parity===t));
}

export function cubicResponse(tick) {
  const kick=tick/1000;
  return [45,15,135,255].map((angle,i)=>({
    label:i?'Lift '+i:'Base',angle,
    value:1+kick*kick+2*kick*Math.cos(angle*Math.PI/180)
  }));
}

export function variation(angle, radius, sigma) {
  return Math.sin(angle*Math.PI/180)**2*(sigma/radius)**2;
}

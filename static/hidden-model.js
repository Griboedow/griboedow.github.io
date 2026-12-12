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

// Angular frequencies π/2 and 5π/2, sharing all integer-time readings.
export function waves(t) {
  const slow=Math.sin(Math.PI*t/2-Math.PI/4),fast=Math.sin(5*Math.PI*t/2-Math.PI/4);
  return {slow,fast,gap:Math.abs(fast-slow)};
}

export function informationCost(duration,depth,k,flip) {
  const bits=k*(k+3)/2, m=k+1, rho=1-2*flip;
  const terms=[duration,2.5*depth,bits];
  const parity=rho**m;
  const trials=[k,m,m+1,m+2].map(q=>({
    q, type:q<m ? .5 : (1+parity*(q===m+2 ? (3-rho*rho)/2 : 1))/2,
    label:2**(q-bits)*(1-flip)**q
  }));
  return {terms,total:terms.reduce((x,y)=>x+y),trials};
}

// This inverse has access only to the reported cosines and the signed step.
export function recoverPoint(h,a) {
  if (!a || h.some(v=>!v)) return null;
  const [r0,r1,r2]=h.map(v=>1/(v*v)-1);
  const curvature=r2-2*r1+r0;
  if (!(curvature>0)) return null;
  const x=Math.sign(h[0])*Math.sqrt(2*a*a/curvature);
  return {x,y:(x*x*(r1-r0)-a*a)/(2*a),curvature};
}

export function angleReadings(x,y,a) {
  return [0,1,2].map(j=>{
    // Both slider coordinates are tenths. Keep encounters with the origin exact.
    const height=(Math.round(10*y)+j*Math.round(10*a))/10,radius=Math.hypot(x,height);
    return {height,h:radius ? x/radius : null};
  });
}

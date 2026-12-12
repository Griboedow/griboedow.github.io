import { crossing, responses, compatible, cubicResponse, variation } from './hidden-model.js';
const root=document.querySelector('[data-study].hx');
const by=id=>root.querySelector('#hx-'+id);
const num=id=>Number(by(id).value);
const on=(id,fn)=>by(id).addEventListener('click',fn);
const rand=n=>Math.floor(Math.random()*n);
const put=(id,t)=>{by(id).textContent=t;};
const out=(id,t)=>{put(id+'-val',t);by(id).setAttribute('aria-valuetext',t);};
const plot=html=>{by('plot').innerHTML=html;};
const bar=(label,value,fraction,dot=false)=>`<div class="hx-row"><span>${label}</span><div class="hx-track"><i class="${dot?'hx-dot':'hx-bar'}" style="${dot?'left':'width'}:${fraction*100}%"></i></div><b>${value}</b></div>`;

function kick(){
  let index=11;
  const draw=()=>{
    const r=crossing(num('push'),index,num('step'));
    out('push',r.displacement.toFixed(3));
    const cells=r.states.map(s=>`<div class="${r.matches.includes(s.name)?'on':''}">${s.name}<small>${s.height.toFixed(1)}</small></div>`);
    plot(`<div class="hx-metrics"><span>τ′ &nbsp;${r.tau.toFixed(4)}</span><span>Δu₁ &nbsp;${r.displacement.toFixed(4)}</span><span>Δu₂ &nbsp;${r.increment.toFixed(4)}</span></div>
      <div class="hx-cells">${[0,1].map(t=>cells.filter((_,i)=>i%2===t).join('')).join('')}</div>
      <div class="hx-caption">State and height z at the crossing</div>`);
    put('summary',!r.tau?'All 14 states match. A zero push gives no height.':
      (r.matches.length===1?'Only '+r.matches[0]+' matches.':r.matches.length+' states still match.')+
      ' '+(num('step')?'Estimated':'Recovered')+' z = Δu₂ / τ′ = '+r.height.toFixed(3)+'.');
  };
  on('new',()=>{index=(index+1+rand(13))%14;draw();});
  on('reset',()=>{index=11;by('push').value=12;by('step').value=0;draw();});
  on('zero',()=>{by('push').value=0;draw();});
  root.addEventListener('input',draw);
  draw();
}

function pulses(){
  let k,bits,n;
  const draw=()=>{
    const counts=compatible(k,bits.slice(0,n)),done=n===bits.length;
    plot(`<div class="hx-bits">${bits.map((x,i)=>`<span class="${i<n?'on':''}">${i<n?x:'?'}</span>`).join('')}</div>
      <div class="hx-caption">Compatible complete sequences</div>${counts.map((c,t)=>bar('Type '+t,c,c/2**k)).join('')}`);
    put('summary',done?`Parity ${counts[1]}. Only type ${counts[1]} remains.`:
      `${n} of ${k+1} pulses. Both types give this prefix with probability ${n?'1/'+2**n:'1'}.`);
    by('next').disabled=done;
    by('back').disabled=!n;
  };
  const reset=()=>{k=num('k')-1;n=0;bits=responses(k,rand(2),rand(2**k));draw();};
  on('next',()=>{n++;draw();});
  on('back',()=>{n--;draw();});
  on('new',reset);
  by('k').addEventListener('change',reset);
  reset();
}

function cubic(){
  const draw=()=>{
    const v=cubicResponse(num('push'));
    out('push',(num('push')/1000).toFixed(3));
    plot(v.map(({label,angle,value})=>bar(label+' · '+angle+'°',value.toFixed(5),value-.5,true)).join('')+
      '<div class="hx-caption">Squared radius ratio · 0.5 to 1.5</div>');
    const sorted=v.map(r=>r.value).sort((a,b)=>a-b);
    const gap=Math.min(...sorted.slice(1).map((x,i)=>x-sorted[i]));
    put('summary',gap?'Four distinct readings. Smallest gap '+gap.toFixed(5)+'.':'All four readings coincide.');
  };
  on('zero',()=>{by('push').value=0;draw();});
  on('reset',()=>{by('push').value=75;draw();});
  root.addEventListener('input',draw);
  draw();
}

function noise(){
  const draw=()=>{
    const a=num('angle'), s=num('sigma')/10, r=num('radius')/10;
    out('angle',a+'°');out('sigma',s.toFixed(1));out('radius',r.toFixed(1));
    const rates=[1,r].map(x=>a===180?0:variation(a,x,s));
    const max=Math.max(...rates,1e-10);
    plot('<div class="hx-caption">Local rate of quadratic variation</div>'+
      rates.map((v,i)=>bar('r = '+(i?r:1).toFixed(1),v.toPrecision(4),v/max)).join(''));
    put('summary',!rates[0]?'Both rates vanish at an extremum of the sensor.':
      r===1?'Both rates agree. The radii are equal.':'The first rate is '+(r*r).toFixed(2)+' times the second at the same angle.');
  };
  on('same',()=>{by('radius').value=10;draw();});
  on('reset',()=>{by('angle').value=60;by('sigma').value=10;by('radius').value=20;draw();});
  root.addEventListener('input',draw);
  draw();
}
({kick,pulses,cubic,noise})[root.dataset.study]();
root.hidden=false;

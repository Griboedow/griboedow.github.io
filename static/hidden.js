import { crossing, responses, compatible, cubicResponse, variation, waves, informationCost, recoverPoint, angleReadings } from './hidden-model.js';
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
const fmt=(n,d=3)=>Math.abs(n)<.5*10**(-d) ? (0).toFixed(d) : n.toFixed(d);
function alias(){
  let visible=true;
  const x=t=>20+135*t,y=v=>103-82*v;
  const times=[0,1,2,3,4];
  const points=Array.from({length:401},(_,i)=>waves(i/100));
  const path=key=>points.map((r,i)=>(i?'L':'M')+x(i/100).toFixed(2)+' '+y(r[key]).toFixed(2)).join('');
  const curves=`<path d="${path('slow')}" stroke="var(--cold)"/><path d="${path('fast')}" stroke="var(--warm)" stroke-dasharray="7 4"/>`;
  const dot=(t,v,color,size)=>`<circle cx="${x(t)}" cy="${y(v)}" r="${size}" fill="${color}" stroke="var(--ink)" stroke-width="1.5"/>`;
  const draw=()=>{
    const t=num('time'),{slow,fast,gap}=waves(t);
    out('time',t.toFixed(2));
    plot(`<div class="hx-metrics hx-key"><span>Slow · π/2 &nbsp; ${fmt(slow)}</span><span>Fast · 5π/2 &nbsp; ${fmt(fast)}</span></div>
      <svg class="hx-chart" viewBox="0 0 580 234" role="img" aria-label="Two sine waves share the five grid samples. Extra reading at ${t}, difference ${fmt(gap)}.">
        <g stroke="#385666">${times.map(i=>`<path d="M${x(i)} 7V201"/>`).join('')}<path d="M20 103H560"/><path d="M20 21H560M20 185H560" stroke-dasharray="3 5"/></g>
        <g fill="none" stroke-width="2.7">${visible?curves:''}</g>
        <path d="M${x(t)} 4V202" stroke="#b8d3df" stroke-dasharray="4 4"/>
        <path d="M${x(t)} ${y(slow)}V${y(fast)}" stroke="white" stroke-width="2"/>
        ${times.map(i=>dot(i,waves(i).slow,'white',5.5)+`<text x="${x(i)}" y="225">${i}</text>`).join('')}
        ${dot(t,slow,'var(--cold)',8)}${dot(t,fast,'var(--warm)',gap<.1?4:8)}
      </svg><div class="hx-caption">Time · white dots mark regular samples</div>`);
    put('summary',gap<1e-10?(Number.isInteger(t)?'The readings agree. Both waves still fit.':
      'Even off the grid, both waves fit here. Try a different time.'):
      `The readings differ by ${fmt(gap)}. One exact sample here separates the waves.`);
    put('waves',visible?'Hide waves':'Show waves');
  };
  on('grid',()=>{by('time').value=Math.round(num('time'));draw();});
  on('mid',()=>{by('time').value=1.5;draw();});
  on('tie',()=>{by('time').value=.5;draw();});
  on('waves',()=>{visible=!visible;draw();});
  root.addEventListener('input',draw);
  draw();
}

function information(){
  const percent=p=>p<.0001 ? (100*p).toExponential(1)+'%' : (100*p).toFixed(2)+'%';
  const draw=()=>{
    const k=num('order'),t=num('duration'),depth=num('depth'),flip=num('flip');
    const {terms,total,trials}=informationCost(t,depth,k,flip/100);
    out('duration',t);out('depth','ε = 1/'+(2**depth).toLocaleString('en-US'));
    out('order',k);out('flip',flip+'%');
    const names=['Time','Precision','Hidden label'];
    plot(`<div class="hx-total"><span>History budget</span><strong>≈ ${total} bits</strong></div>
      <div class="hx-stack" aria-hidden="true">${terms.map(n=>`<i style="width:${100*n/total}%"></i>`).join('')}</div>
      <div class="hx-metrics hx-stack-key">${terms.map((n,i)=>`<span>${names[i]} · ${n}</span>`).join('')}</div>
      <div class="hx-probs" role="table" aria-label="Chance of identifying the type or the full label">
        <div role="row"><span role="columnheader">Pulses</span><span role="columnheader">Type</span><span role="columnheader">Full label</span></div>
        ${trials.map(({q,type,label},i)=>`<div role="row"><span role="rowheader">${q}</span>
          <b role="cell" style="--pct:${100*type}%">${percent(type)}${i===3?'*':''}</b>
          <b role="cell" style="--pct:${100*label}%">${percent(label)}</b></div>`).join('')}
      </div>
      <div class="hx-caption">Chance of success · * one share read three times</div>`);
    const effect=flip===50?'Random replies leave every guess at chance.':
      flip===0?`After ${k+1} pulses the type is certain. The full label needs ${terms[2]} perfect replies.`:
      `Pulse ${k+2} cannot improve the type estimate, even with feedback. Pulse ${k+3} can.`;
    const rho=1-flip/50, gain=25*rho**(k+1)*(1-rho*rho);
    put('summary',effect+(gain>0 && gain<.01 ? ` The gain here is ${gain.toExponential(2)} percentage points before rounding.` : ''));
  };
  on('clean',()=>{by('flip').value=0;draw();});
  on('coin',()=>{by('flip').value=50;draw();});
  on('reset',()=>{for(const id of ['order','duration','depth','flip']) by(id).value=by(id).defaultValue;draw();});
  root.addEventListener('input',draw);
  draw();
}

function actuator(){
  const colors=['var(--cold)','#a8ccff','var(--warm)'];
  const draw=()=>{
    const x=num('x'),y=num('y'),a=num('step'),readings=angleReadings(x,y,a);
    const answer=recoverPoint(readings.map(r=>r.h),a);
    out('x',fmt(x,1));out('y',fmt(y,1));out('step',fmt(a,1));
    const scale=109/Math.max(2,Math.abs(x),...readings.map(r=>Math.abs(r.height)));
    const px=140+scale*x,py=v=>140-scale*v;
    const marks=Array.from({length:15},(_,j)=>j-7).filter(j=>j && Math.abs(j)*scale<=118);
    const arrow=(v,w)=>{
      const h=py(w)-py(v),head=Math.sign(h)*Math.min(7,Math.abs(h)*.3);
      return `<path d="M${px} ${py(v)}v${h}" stroke="white" stroke-width="2"/>
        <path d="M${px-5} ${py(v)+h/2-head/2}l5 ${head} 5 ${-head}" fill="none" stroke="white" stroke-width="2"/>`;
    };
    plot(`<div class="hx-locate">
      <svg class="hx-chart" viewBox="0 0 280 280" role="img" aria-label="Horizontal projection starting at (${x}, ${y}) with two vertical steps of ${a}">
      <g stroke="#253f50">${marks.map(j=>`<path d="M${py(j)} 15V265M15 ${py(j)}H265"/>`).join('')}</g>
      <path d="M140 15V265M15 140H265" stroke="#74929f"/><text x="272" y="145">x</text><text x="140" y="12">y</text>
      ${readings.map(({height},i)=>`<path d="M140 140L${px} ${py(height)}" stroke="${colors[i]}" stroke-width="2" stroke-dasharray="5 3"/>`).join('')}
      ${a?readings.slice(1).map(({height},i)=>arrow(readings[i].height,height)).join(''):''}
      <circle cx="140" cy="140" r="3" fill="white"/>
      ${readings.map(({height},i)=>`<circle cx="${px}" cy="${py(height)}" r="${a?5.5:9-3*i}" fill="${colors[i]}" stroke="var(--ink)"/>`).join('')}
      </svg>
      <div class="hx-values">
        ${readings.map(({h},i)=>`<div style="color:${colors[i]}"><span>${['Start','After 1','After 2'][i]}</span><b>h${'₀₁₂'[i]} = ${h===null?'undefined':fmt(h,4)}</b></div>`).join('')}
        <div><span>Δ²r</span><b>${answer?fmt(answer.curvature,4):'—'}</b></div>
      </div></div>`);
    put('summary',answer?`Recovered start · x = ${fmt(answer.x,2)}, y = ${fmt(answer.y,2)}. The sign of h₀ fixes the side of the axis.`:
      !x?'The point lies on the vertical axis of the plot. The cosine is zero or undefined, so the inverse fails.':
      'Without a step, all three directions agree. The distance from the origin is undetermined.');
  };
  on('reflect',()=>{by('x').value=-num('x');draw();});
  on('zero',()=>{by('step').value=0;draw();});
  on('reset',()=>{for(const id of ['x','y','step']) by(id).value=by(id).defaultValue;draw();});
  root.addEventListener('input',draw);
  draw();
}
({kick,pulses,cubic,noise,alias,information,actuator})[root.dataset.study]();
root.hidden=false;

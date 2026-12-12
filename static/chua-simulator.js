const $ = id => document.getElementById(id);
const form = $('settings');
const classic = {alpha:9,beta:'100/7',gamma:0,m0:'-8/7',m1:'-5/7',x:0.7,y:0,z:0,settle:200,duration:80};
const lossy = {...classic,alpha:8.41,beta:12.23,gamma:0.0435,m0:-1.366,m1:-0.12,settle:400};
const presets = {
  scroll:classic,
  four:{...classic,beta:14.227785,x:1,y:0.044048,z:-0.153682},
  right:{...lossy,x:0.55,y:-0.36},
  left:{...lossy,x:-0.55,y:0.36},
  outer:{...lossy,x:-10.65,y:-10.05}
};
const keys = Object.keys(classic);
const buttons = document.querySelectorAll('[data-preset]');
const axes = $('axes'), cursor = $('cursor'), portrait = $('portrait'), signal = $('signal');
const pretty = (n,k=6) => String(+n.toPrecision(k)).replace(/^-/, '−');
const show = (el, value) => { $(el).textContent = value; };
const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d{1,3})?$/;
const rational = /^[+-]?\d+\/[1-9]\d*$/;
function read() {
  const values = {}, raw = {};
  for (const key of keys) {
    const field = form.elements[key];
    let input = field.value.trim().replaceAll('−','-').replace(',', '.');
    const parts = input.split('/');
    const number = Number(parts[0]) / Number(parts[1] ?? 1);
    if (input.length > 40 || !(decimal.test(input) || rational.test(input)) ||
        !Number.isFinite(number) || (number === 0 && /[1-9]/.test(parts[0].split(/[eE]/)[0]))) {
      field.focus();
      throw new Error('Enter a finite decimal or fraction for ' + field.title.toLowerCase() + '.');
    }
    raw[key] = input;
    values[key] = number;
  }
  if (values.alpha <= 0 || values.beta <= 0 || values.gamma < 0)
    throw new Error('Use positive α and β and nonnegative γ.');
  if (values.settle < 0 || values.settle > 5000 || values.duration < 1 || values.duration > 1000)
    throw new Error('Use 0–5000 for Discard and 1–1000 for Show.');
  return {values,raw};
}
function loadInputs(preset) {
  for (const key of keys) form.elements[key].value = preset[key];
}
let active, trace, screen, curve, yaw=.45, pitch=.3;
const scales = (rows, axis) => {
  let min=Infinity, max=-Infinity;
  for (const r of rows) { min=Math.min(min,r[axis]); max=Math.max(max,r[axis]); }
  if (max-min < 1e-10) { min-=1; max+=1; }
  return [min,max];
};
function paint(canvas, rows, labels, color) {
  const ratio = Math.min(2,window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width=Math.round(w*ratio); canvas.height=Math.round(h*ratio);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.scale(ratio,ratio);
  const [lo,hi]=scales(rows,0), [bot,top]=scales(rows,1);
  const x = t=>10 + (w-20)*(t-lo)/(hi-lo);
  const y = v=>h-23 - (h-46)*(v-bot)/(top-bot);
  ctx.strokeStyle='#2d505b'; ctx.lineWidth=1;
  for (let i=0;i<5;i++){
    const t=x(lo+(hi-lo)*i/4), v=y(bot+(top-bot)*i/4);
    ctx.beginPath(); ctx.moveTo(t,23); ctx.lineTo(t,h-23);
    ctx.moveTo(10,v); ctx.lineTo(w-10,v); ctx.stroke();
  }
  const points=rows.map(r=>[x(r[0]),y(r[1])]);
  ctx.beginPath(); ctx.strokeStyle=color; ctx.lineWidth=1.15;
  for (const pair of points) ctx.lineTo(...pair);
  ctx.stroke();
  ctx.fillStyle='#bad8db'; ctx.font='12px system-ui';
  ctx.fillText(labels[1]+'   '+pretty(bot,4)+' to '+pretty(top,4),9,13);
  ctx.textAlign='right';
  ctx.fillText(labels[0]+'   '+pretty(lo,4)+' to '+pretty(hi,4),w-10,h-4);
  const image=ctx.getImageData(0,0,canvas.width,canvas.height);
  return idx=>{
    ctx.putImageData(image,0,0);
    ctx.fillStyle='#ffc377'; ctx.strokeStyle='#0f2c39'; ctx.lineWidth=1.4;
    ctx.beginPath();ctx.arc(...points[idx],5,0,2*Math.PI);ctx.fill();ctx.stroke();
  };
}
function inspect() {
  if (!screen || !curve) return;
  const i = Number(cursor.value);
  const [t,x,y,z]=trace.samples[i];
  show('probe','t '+pretty(t)+' · x '+pretty(x,5)+' · y '+pretty(y,5)+' · z '+pretty(z,5));
  screen(i); curve(i);
}
function plot() {
  if (!trace?.samples.length || !portrait.clientWidth) return;
  const choice=axes.value;
  let pairs;
  if (choice==='3d') {
    const a=Math.cos(yaw), b=Math.sin(yaw), c=Math.cos(pitch), d=Math.sin(pitch);
    pairs=trace.samples.map(([,x,y,z])=>[a*x-b*z,c*y-d*(b*x+a*z)]);
  } else {
    const i='txyz'.indexOf(choice[0]), j='txyz'.indexOf(choice[1]);
    pairs=trace.samples.map(r=>[r[i],r[j]]);
  }
  portrait.style.cursor = choice==='3d' ? 'grab':'default';
  portrait.style.touchAction= choice==='3d' ? 'none':'pan-y';
  const labels=choice==='3d'?['projected u','projected v']:choice;
  screen=paint(portrait,pairs,labels,'#92ead8');
  curve=paint(signal,trace.samples,'tx','#c6e4fa');
  inspect();
}
function renderFixed({points,note}) {
  const dl = document.createElement('dl');
  for(const p of points) {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent='(x, y, z) = ('+[p.x,p.y,p.z].map(v=>pretty(v,7)).join(', ')+')';
    dd.textContent=p.stability;
    dl.append(dt,dd);
  }
  $('equilibria').replaceChildren(dl,note);
}
function present({fixed,result:r},values,raw) {
  trace=r;
  const repeat = r.status==='repeat', ok = r.samples.length>0;
  const labels={
    trace:['No repeat detected','A finite trace cannot decide whether this motion is chaotic. Try a longer observation or another start.'],
    repeat:['Candidate period ≈ '+(repeat?pretty(r.period,9):''),'The section pattern repeated over three cycles. A numerical match can guide a separate interval check.'],
    stationary:['Nearly stationary','The motion is below the speed threshold. Try a small change to the initial state.'],
    escaped:['Trajectory left the plotting range','A state coordinate reached magnitude 1,000,000. This stop alone does not establish unbounded motion.'],
    limit:['Integration stopped','The step or precision limit was reached. Try a shorter run or less extreme coefficients.']
  };
  show('headline',labels[r.status][0]);show('interpretation',labels[r.status][1]);
  $('traces').hidden=!ok;
  $('save').hidden=!ok;
  $('readings').replaceChildren();
  if (ok) {
    const items=[['Voltage range',r.range.map(n=>pretty(n,5)).join(' to ')],['Mean x',pretty(r.mean,6)],['Peaks in trace',r.maxima]];
    if (repeat) items.push(['Peaks per cycle',r.peaks],['Upward returns',r.returns],['Section residual',pretty(r.residual,3)]);
    for (const [label,value] of items) {
      const row=document.createElement('div'), head=document.createElement('span'), entry=document.createElement('strong');
      head.textContent=label;entry.textContent=value;row.append(head,entry);$('readings').append(row);
    }
    cursor.max=r.samples.length-1;cursor.value=0;
    show('start-time','t = '+pretty(r.samples[0][0]));
    show('end-time','t = '+pretty(r.samples.at(-1)[0]));
  }
  renderFixed(fixed);
  const check=repeat && values.gamma===0 && values.m1!==-1;
  $('replay').hidden=!check;
  if (check) {
    const {side,y,z}=r.section;
    // Only validated decimal strings, fractions and numeric crossings enter this command.
    const coords=[r.peaks,raw.beta,y,z].join(' ');
    const circuit=[raw.alpha,raw.m0,raw.m1].join(',');
    show('commands',[
      'python -m pip install -r research/chua_word_prediction/requirements.txt',
      'cd research/chua_layer_atlas',
      'python section.py --circuit='+circuit+' --start '+side+' --level 26 -- '+coords+' >hit.json &&',
      'python card.py hit.json --pd'
    ].join('\n'));
  }
  const url = new URL(location.pathname,location.origin);
  url.hash='simulate'; url.search=new URLSearchParams({...raw,axes:axes.value});
  $('share').href=url;
  $('simulation').hidden=false;
  show('progress','');
  plot();
}
function cancel() {
  active?.terminate();active=null;
  trace=screen=curve=null;
  $('simulation').hidden=true;
}
function error(msg) { cancel(); show('progress',msg); }
function run() {
  cancel();
  try {
    const {values,raw}=read();
    for (const b of buttons) {
      const p=presets[b.dataset.preset];
      b.setAttribute('aria-pressed',keys.every(k=>String(p[k])===raw[k]));
    }
    show('progress','Computing the trajectory…');
    const worker = new Worker('/chua-worker.js',{type:'module'});
    active=worker;
    worker.onmessage=({data})=>{
      if (worker!==active) return;
      worker.terminate();active=null;
      if (data.error) error(data.error);
      else present(data,values,raw);
    };
    worker.onerror=()=>{if (worker===active) error('Could not load the solver. Reload the page or try the Python example below.');};
    worker.postMessage(values);
  } catch(e) { error(e.message); }
}

form.onsubmit=e=>{e.preventDefault();run();};
form.oninput=()=>{
  for (const button of buttons) button.setAttribute('aria-pressed','false');
  error('Settings changed. Run the simulation to update the plots.');
};
for (const b of buttons) b.onclick=()=>{loadInputs(presets[b.dataset.preset]);run();};
$('invert').onclick=()=>{
  try {
    const {raw}=read();
    for(const k of ['x','y','z']) form.elements[k].value=raw[k].startsWith('-')?raw[k].slice(1):'-'+raw[k].replace(/^\+/,'');
    run();
  } catch(e) {error(e.message);}
};
$('save').onclick=()=>{
  if (!trace?.samples.length) return;
  const blob=new Blob(['t,x,y,z\n',trace.samples.map(row=>row.join(',')).join('\n'),'\n'],{type:'text/csv'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download='chua-trajectory.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
axes.onchange=()=>{
  const link=new URL($('share').href);link.searchParams.set('axes',axes.value);$('share').href=link;
  plot();
};
let drag;
portrait.onpointerdown=e=>{
  if(axes.value==='3d'){
    drag=[e.clientX,e.clientY,yaw,pitch];portrait.setPointerCapture(e.pointerId);
  }
};
portrait.onpointermove=e=>{
  if (!drag || !portrait.hasPointerCapture(e.pointerId)) return;
  yaw=drag[2]+(e.clientX-drag[0])*.012;
  pitch=drag[3]+(e.clientY-drag[1])*.012;plot();
};
portrait.onlostpointercapture=()=>{drag=null;};
cursor.oninput=inspect;
signal.onpointerdown=e=>{
  cursor.value=(e.offsetX-10)/(signal.clientWidth-20)*Number(cursor.max);
  inspect();
};
const params=new URLSearchParams(location.search);
const preset=params.get('preset');
loadInputs(Object.hasOwn(presets,preset)?presets[preset]:classic);
for (const k of keys) if(params.has(k)) form.elements[k].value=params.get(k);
if(['xy','xz','yz','3d'].includes(params.get('axes'))) axes.value=params.get('axes');
$('sim-ui').hidden=false;
new ResizeObserver(plot).observe(portrait);
run();

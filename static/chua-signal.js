// Local voltage-only estimates. The Python program additionally solves the
// driven subsystem, estimates initial conditions and scores state errors.
import {simulate} from './chua-integrator.js';

const vector = (n, f) => Array.from({length:n}, (_,i)=>f(i));
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const norm = v => Math.sqrt(dot(v,v));
const finite = x => Number.isFinite(x);
const singular = 'The trace does not resolve a stable fit. Try a longer, more finely sampled record with several switches.';

export function readVoltage(source) {
  const [header,...lines] = source.trim().split(/\r?\n/);
  const fields = line => line.split(',').map(s=>s.trim().replace(/^"(.*)"$/,'$1'));
  const keys = fields(header);
  if (!['t','x'].every(k=>keys.filter(v=>v===k).length===1)) {
    throw new Error('Use a comma-separated file with t and x in the header.');
  }
  const time=keys.indexOf('t'), voltage=keys.indexOf('x');
  const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  return lines.map(line=>{
    const row=fields(line);
    if (!decimal.test(row[time]) || !decimal.test(row[voltage])) throw new Error('A time or voltage sample is missing or invalid.');
    return [Number(row[time]),Number(row[voltage])];
  });
}

// Modified Gram–Schmidt with a second orthogonalization pass. Use the
// Frobenius condition of the column-normalized R as a sensitivity warning.
function fit(columns,rhs) {
  const n=columns.length, scale=columns.map(norm), q=[], r=vector(n,()=>vector(n,()=>0));
  for (let j=0;j<n;j++) {
    const v=columns[j].map(s=>s/scale[j]);
    for (let pass=0;pass<2;pass++) {
      for (let i=0;i<j;i++) {
        const c=dot(q[i],v);
        r[i][j]+=c;
        for (let k=0;k<v.length;k++) v[k]-=c*q[i][k];
      }
    }
    const length=norm(v);
    if (!(length>1e-10)) throw new Error(singular);
    r[j][j]=length;
    q.push(v.map(s=>s/length));
  }
  const solve=b=>{
    const x=vector(n,()=>0);
    for(let i=n-1;i>=0;i--) x[i]=(b[i]-dot(r[i],x))/r[i][i];
    return x;
  };
  const inverse=vector(n,j=>solve(vector(n,i=>+(i===j))));
  const condition=Math.sqrt(n)*norm(inverse.flat());
  return {solution:solve(q.map(v=>dot(v,rhs))).map((s,i)=>s/scale[i]),condition};
}

// Local cubic interpolation before clipping. Approximate the integrals of
// derivatives of x and clip(x) by moving the derivatives onto a test function.
function moments(x,dt) {
  const n=4*(x.length-1), h=dt/4;
  const v=vector(n+1,i=>{
    const j=i>>2, f=i/4-j;
    if (!f) return x[j];
    const a=x[j-1]??(2*x[j]-x[j+1]), b=x[j], c=x[j+1], d=x[j+2]??(2*c-b);
    return b+f*.5*(c-a+f*(2*a-5*b+4*c-d+f*(-a+3*b-3*c+d)));
  });
  const u=v.map(a=>Math.max(-1,Math.min(1,a)));
  const rows=[];
  for(const w of [.8,1.3,1.9,2.7]) {
    const r=Math.min(Math.round(w/h),Math.floor(n*w/6));
    if (r<20) continue;
    const k=1/(r*h), L=2*r+1;
    const kernels=vector(4,()=>new Float64Array(L));
    const [p,d1,d2,d3]=kernels;
    for(let i=0;i<L;i++) {
      const z=(i-r)/r, g=1-z*z;
      p[i]=g**6;
      d1[i]=12*k*z*g**5;
      d2[i]=-12*k*k*(1-11*z*z)*g**4;
      d3[i]=120*k**3*z*(3-11*z*z)*g**3;
    }
    const weight=1/norm(d3);
    const step=Math.max(1,Math.round(.06/h),Math.ceil(n/500),Math.ceil(n*L/5e6));
    for(let j=0;j+L<=n+1;j+=step) {
      const a=[0,0,0,0,0,0,0];
      for(let i=0;i<L;i++) {
        const X=v[i+j], U=u[i+j];
        a[0]+=d2[i]*X; a[1]+=d1[i]*X; a[2]+=p[i]*X;
        a[3]+=d2[i]*U; a[4]+=d1[i]*U; a[5]+=p[i]*U;
        a[6]+=d3[i]*X;
      }
      rows.push(a.map(s=>s*weight));
    }
  }
  if (rows.length<12) throw new Error(singular);
  return rows;
}

// Refine all five parameters jointly on the weak equations. Impose gamma >= 0.
function residual(rows,[alpha,beta,g,a,b]) {
  const c=1+g, d=beta+g;
  const coeff=[a+c,d+a*c-alpha,a*d-alpha*g,b,b*c,b*d];
  return rows.map(row=>row[6]-dot(coeff,row));
}

function refine(rows,initial) {
  let p=initial, r=residual(rows,p);
  for(let i=0;i<20;i++) {
    const [alpha,beta,g,a,b]=p;
    const jacobian=[
      [0,-1,-g,0,0,0],[0,1,a,0,0,b],[1,1+a,a-alpha,0,b,b],
      [1,1+g,beta+g,0,0,0],[0,0,0,1,1+g,beta+g]
    ].map(column=>rows.map(row=>dot(column,row)));
    let delta=fit(jacobian,r).solution;
    if (delta[2]<-g) {
      delta=fit(jacobian.filter((_,k)=>k!==2),r.map((v,k)=>v+g*jacobian[2][k])).solution;
      delta.splice(2,0,-g);
    }
    if (norm(delta)<1e-11) break;
    let accepted=false;
    for(let h=1;h>1e-5;h/=2) {
      const trial=p.map((v,j)=>v+h*delta[j]);
      if (!(trial[0]>0 && trial[1]>0)) continue;
      const next=residual(rows,trial);
      if (norm(next)<norm(r)) { p=trial; r=next; accepted=true; break; }
    }
    if (!accepted) break;
  }
  return p;
}

export function estimate(samples) {
  if (samples.length<80 || samples.length>50000) throw new Error('Supply 80 to 50,000 samples.');
  const dt=(samples.at(-1)[0]-samples[0][0])/(samples.length-1);
  if (!(dt>0 && finite(dt)) || samples.some(([t,x],i)=>!finite(t) || !finite(x) ||
    (i && Math.abs(t-samples[i-1][0]-dt)>dt*1e-6))) {
    throw new Error('Use finite values with strictly increasing, uniformly spaced times.');
  }
  const x=samples.map(row=>row[1]), lo=Math.min(...x), hi=Math.max(...x);
  if (!(lo<1 && hi>1 || lo<-1 && hi>-1)) throw new Error('No crossing of x = ±1 detected. All five parameters cannot be inferred in a single affine region.');
  const rows=moments(x,dt), rhs=rows.map(a=>a[6]);
  const {solution,condition}=fit(vector(6,j=>rows.map(a=>a[j])),rhs);
  const [A,B,,b,bc,bd]=solution;
  const c=bc/b, d=bd/b, a=A-c;
  const initial=[d+a*c-B,d-c+1,Math.max(0,c-1),a,b];
  if (!initial.every(finite) || initial[0]<=0 || initial[1]<=0 || Math.abs(b)<1e-10 || condition>1e7) throw new Error(singular);
  const p=refine(rows,initial);
  const [alpha,beta,gamma,h,amp]=p;
  const rms=norm(residual(rows,p))/norm(rhs);
  if (!finite(rms) || rms>.15 || Math.abs(amp)<1e-10) throw new Error(singular);
  return {alpha,beta,gamma,m0:(h+amp)/alpha-1,m1:h/alpha-1,condition,rms};
}

const examples = {
  four:{alpha:9,beta:14.227785,gamma:0,m0:-8/7,m1:-5/7,x:1,y:.044048,z:-.153682,settle:200,duration:80},
  loss:{alpha:10.25,beta:15.9,gamma:.05,m0:-1.12,m1:-.68,x:.7,y:0,z:0,settle:0,duration:80}
};

function chart(samples) {
  const x=samples.map(row=>row[1]), lo=Math.min(-1,...x), hi=Math.max(1,...x);
  const height=v=>5+80*(hi-v)/(hi-lo);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 640 90');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',`Voltage versus time, from ${Math.min(...x).toPrecision(4)} to ${Math.max(...x).toPrecision(4)} in amplitude. Dashed lines at plus and minus one.`);
  function line(points,stroke,dash) {
    const path=document.createElementNS(svg.namespaceURI,'polyline');
    path.setAttribute('points',points);
    path.setAttribute('fill','none');
    path.setAttribute('stroke',stroke);
    path.setAttribute('vector-effect','non-scaling-stroke');
    if (dash) path.setAttribute('stroke-dasharray','4 3');
    svg.append(path);
  }
  for(const z of [-1,1]) line(`0,${height(z)} 640,${height(z)}`,'#ffc377',true);
  const n=Math.min(4000,x.length-1);
  line(vector(n+1,i=>`${i*640/n},${height(x[Math.round(i*(x.length-1)/n)])}`).join(' '),'#a6e7d4');
  return svg;
}

function mount(root) {
  function add(parent,kind,text='') {
    const node=document.createElement(kind);
    node.textContent=text;
    parent.append(node);
    return node;
  }
  add(root,'strong','Estimate five parameters from x(t)');
  add(root,'p','Try a synthetic trace or choose a CSV. Your file stays in this browser.');
  const controls=add(root,'div');
  controls.className='signal-controls';
  const actions={};
  for (const [k,label] of [['four','Four peaks'],['loss','Positive loss']]) {
    const button=add(controls,'button',label);
    button.id='signal-'+k;
    button.type='button';
    button.addEventListener('click',()=>show(k));
    actions[k]=button;
  }
  const upload=add(controls,'div');
  upload.className='signal-upload';
  const label=add(upload,'label','CSV file');
  const input=add(upload,'input');
  input.id=label.htmlFor='signal-file';
  input.type='file';
  input.accept='.csv,text/csv';
  input.setAttribute('aria-describedby','signal-help');
  add(root,'small','Use t,x in model units with equal time steps and thresholds at ±1. Supply 80 to 50,000 rows, up to 5 MB. Other numeric columns are ignored.').id='signal-help';
  const status=add(root,'p'), output=add(root,'div');
  status.id='signal-status';
  status.setAttribute('role','status');
  output.id='signal-result';
  input.addEventListener('change',()=>{ if (input.files.length) show('file'); });
  let revision=0;
  async function show(key) {
    const request=++revision;
    const source=examples[key];
    for(const [k,button] of Object.entries(actions)) button.setAttribute('aria-pressed',String(k===key));
    if (source) input.value='';
    output.replaceChildren();
    status.className='';
    status.textContent='Reading voltage samples…';
    try {
      const file=input.files[0];
      if (!source && file.size>5e6) throw new Error('Use a CSV of at most 5 MB.');
      const samples=source ? simulate(source).samples.map(([t,x])=>[t,x]) : readVoltage(await file.text());
      if (request!==revision) return;
      const fit=estimate(samples);
      const fragile=fit.condition>1000 || fit.rms>.01;
      const sourceName=source ? actions[key].textContent : file.name;
      status.textContent=`${sourceName} · ${samples.length.toLocaleString('en')} samples · ${fragile ? 'Sensitive fit' : 'Numerical estimate'}`;
      const plot=add(output,'div');
      plot.className='signal-plot';
      add(plot,'span',`x(t) from t = ${+samples[0][0].toPrecision(5)} to ${+samples.at(-1)[0].toPrecision(5)} · dashed thresholds at ±1`);
      plot.append(chart(samples));
      if (fragile) {
        add(output,'p','Caution. Noise or poor conditioning can distort these estimates even with a small residual. Check a longer trace and the Python fit below.').className='signal-alert';
      }
      const dl=add(output,'dl');
      for(const [k,symbol] of Object.entries({alpha:'α',beta:'β',gamma:'γ',m0:'m₀',m1:'m₁'})) {
        const cell=add(dl,'div');
        add(cell,'dt',symbol);
        add(cell,'dd',String(+fit[k].toPrecision(8)));
        if (source) add(cell,'dd','True '+Number(source[k].toPrecision(8))).className='signal-actual';
      }
      add(output,'small',`Relative weak residual ${fit.rms.toExponential(2)} · condition number (Frobenius) ${+fit.condition.toPrecision(4)}. Even a small residual cannot establish a periodic window. The benchmark below uses a further time-domain fit.`);
    } catch (error) {
      if (request!==revision) return;
      status.className='signal-alert';
      status.textContent=error.message;
    }
  }
  show('four');
}

if (typeof document!=='undefined') {
  const root=document.querySelector('div#signal');
  if (root) mount(root);
}

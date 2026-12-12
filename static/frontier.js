import { families } from './frontier-models.js';

const get = id=>document.getElementById('fr-'+id);
const canvas = get('view'), ctx=canvas.getContext('2d',{alpha:false});
const w=canvas.width, m=w/2, tau=2*Math.PI;
const density=new Float32Array(w*w),depth=new Float32Array(w*w);
const rgb = ctx.createImageData(w,w);
const dark=[6,22,32], colors=[[93,235,219],[255,166,88],[144,157,255],[249,114,162]];
const viewer=document.getElementById('viewer');
const date = new Date();
const drawn = [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const tabs=viewer.querySelectorAll('[data-study]');
const query=new URLSearchParams(location.search);
const degrees = Math.PI/180;
let mode, design, row, shape, az, el, zoom=1, pointer, request, spinning=false, alternate=false, last;
let ticket=0;
const selected = new Map();

function normalize(points) {
  const c=[0,0,0];
  for(let i=0;i<3;i++) {
    let a=Infinity,b=-Infinity;
    for(let j=i;j<points.length;j+=3) {
      a=Math.min(a,points[j]); b=Math.max(b,points[j]);
    }
    c[i]=(a+b)/2;
  }
  let r2=0;
  for(let j=0;j<points.length;j+=3) {
    points[j]-=c[0]; points[j+1]-=c[1]; points[j+2]-=c[2];
    r2=Math.max(r2,points[j]**2+points[j+1]**2+points[j+2]**2);
  }
  const scale=1/Math.sqrt(r2);
  for(let j=0;j<points.length;j++) points[j]*=scale;
  return {points,origin:c.map(v=>-v*scale)};
}

function project() {
  const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
  const {points:q,origin}=shape;
  const flat=mode==='combs';
  const base=flat?Math.max(0,1-1/zoom):0;
  const scale=m*.94*zoom;
  const groups=mode==='linked'?row.degrees.length:0;
  const pix=rgb.data;
  for(let j=0;j<pix.length;j+=4) {
    pix[j]=dark[0]; pix[j+1]=dark[1]; pix[j+2]=dark[2]; pix[j+3]=255;
  }
  for(let g=0;g<(groups||1);g++) {
    density.fill(0); depth.fill(0);
    const per=groups?Math.floor(q.length/3/groups):q.length/3;
    const tail=groups?(q.length/3)%groups:0;
    const start=3*(g*per+Math.min(g,tail)),end=start+3*(per+(g<tail?1:0));
    for(let i=start;i<end;i+=3) {
      const x=q[i]-base*origin[0],y=q[i+1]-base*origin[1],z=q[i+2];
      const px=m+scale*(-sa*x+ca*y),py=m+scale*(se*(ca*x+sa*y)-ce*z);
      if(px<0||py<0||px>=w-1||py>=w-1)continue;
      const a=px|0,b=py|0,t=px-a,u=py-b,j=b*w+a;
      const d=ce*(ca*x+sa*y)+se*z;
      const k0=(1-t)*(1-u),k1=t*(1-u),k2=(1-t)*u,k3=t*u;
      density[j]+=k0; density[j+1]+=k1; density[j+w]+=k2; density[j+w+1]+=k3;
      depth[j]+=k0*d; depth[j+1]+=k1*d; depth[j+w]+=k2*d; depth[j+w+1]+=k3*d;
    }
    const gain=(groups?1.5:mode==='cables'?.88:flat?.09:1.55)*Math.min(3,zoom);
    for(let j=0;j<density.length;j++) {
      if(density[j]===0)continue;
      const d=Math.min(1,Math.max(0,.52+.57*depth[j]/density[j]));
      const f=1-Math.exp(-gain*density[j]**.72);
      const ink=f*(.48+.65*d);
      const k=j*4;
      if(groups) {
        const color=colors[g];
        for(let l=0;l<3;l++) pix[k+l]+=ink*color[l]+32*f*f;
      } else {
        const t=flat?.55:d;
        pix[k]+=ink*(50+52*t)+115*f*f;
        pix[k+1]+=ink*(146+90*t)+36*f*f;
        pix[k+2]+=ink*(223-16*t)+19*f*f;
      }
    }
  }
  ctx.putImageData(rgb,0,0);
}

function diagram() {
  ctx.fillStyle='#061620';ctx.fillRect(0,0,w,w);
  const x=v=>73+(v+.949)*600/3.799, y=v=>622-(v+1)*137;
  ctx.lineWidth=1.5;ctx.font='23px "DM Sans", sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=-1;i<=3;i++) {
    ctx.fillStyle='#b9d1da';ctx.strokeStyle='#224251';
    ctx.fillText(String(i),x(i),656);ctx.fillText(String(i),39,y(i));
    ctx.beginPath();ctx.moveTo(x(i),y(-1));ctx.lineTo(x(i),y(3));ctx.stroke();
    ctx.beginPath();ctx.moveTo(x(-1),y(i));ctx.lineTo(x(3),y(i));ctx.stroke();
  }
  ctx.fillStyle='#e6fcfa';ctx.textAlign='left';ctx.fillText('After '+row.id+' updates',65,35);
  ctx.textAlign='center';ctx.fillText('Initial position in the box',m,695);
  const at=i=>-.949+3.799*i/64;
  ctx.fillStyle='#1f8f94';ctx.beginPath();
  for(let step=0;step<2;step++)for(let n=0;n<=256;n++) {
    const u=at(step?64-n/4:n/4);
    ctx.lineTo(x(u),y(u*(u-1.91)+(step?.125:-.032)));
  }
  ctx.closePath();ctx.fill();
  ctx.strokeStyle='#729ba9';ctx.setLineDash([6,8]);ctx.beginPath();
  ctx.moveTo(x(-.949),y(-.949));ctx.lineTo(x(2.85),y(2.85));ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#ffcb73';
  row.values.forEach((v,i)=>{
    ctx.beginPath();ctx.arc(x(at(i)),y(v/1e6),3.7,0,tau);ctx.fill();
  });
}

function tracks() {
  ctx.fillStyle='#061620';ctx.fillRect(0,0,w,w);
  const x=v=>93+v*1.065,y=v=>85+(1-v)*33.8;
  ctx.lineWidth=1.4;ctx.font='23px "DM Sans", sans-serif';
  ctx.textAlign='right';ctx.textBaseline='middle';
  for(let i=0;i>=-15;i-=3) {
    ctx.fillStyle='#c1d9e2';ctx.strokeStyle='#224251';
    ctx.fillText('10'+(i?'⁻'+String(-i).replace(/[0-9]/g,n=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[n]):'⁰'),78,y(i));
    ctx.beginPath();ctx.moveTo(x(0),y(i));ctx.lineTo(x(550),y(i));ctx.stroke();
  }
  ctx.textAlign='center';
  for(let i=0;i<=500;i+=100) {
    ctx.fillText(i,x(i),658);ctx.beginPath();ctx.moveTo(x(i),y(-15));ctx.lineTo(x(i),y(1));ctx.stroke();
  }
  ctx.fillText('Real updates',m,696);
  ctx.strokeStyle='#e7e5cd';ctx.setLineDash([6,8]);ctx.beginPath();
  const t=x(Math.abs(row.entry));
  ctx.moveTo(t,y(1));ctx.lineTo(t,y(-15));ctx.stroke();ctx.setLineDash([]);
  ctx.font='25px "DM Sans", sans-serif';ctx.fillStyle='#ecffff';
  ctx.fillText('Distance to the fixed point',m,41);
  function trace(record,ink,thickness) {
    ctx.lineWidth=thickness;ctx.strokeStyle=ink;ctx.lineJoin='round';ctx.beginPath();
    record.values.forEach((v,i)=>ctx.lineTo(x(i),y(v/1000)));ctx.stroke();
  }
  trace(design.rows[row.id===1?7:0],'#65caca',4);trace(row,'#ffb35d',2.4);
}

function combGuide() {
  const scale=m*.94*zoom;
  const dx=m+m*.94*shape.origin[0],dy=m-m*.94*shape.origin[1];
  const r=-2*shape.origin[0]*scale;
  ctx.lineWidth=2.8;ctx.strokeStyle='#acffec';ctx.beginPath();
  ctx.moveTo(dx,dy);ctx.lineTo(dx+r,dy);ctx.stroke();
  let n=1;
  for(let j=0;j<20;j++) {
    const order=Number(row.orders[j%row.orders.length]);
    const d=r/2**n;
    if(d<1)break;
    const left=dx+d;
    ctx.beginPath();ctx.moveTo(left,dy-d);ctx.lineTo(left,dy+(order===4?d/2:0));ctx.stroke();
    if(d>39&&left<690) {
      ctx.fillStyle=order===4?'#ffbf74':'#5ee3d9';
      ctx.beginPath();ctx.arc(left,dy,8,0,tau);ctx.fill();
      ctx.font='bold 23px "DM Sans", sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
      ctx.fillText(order,left+13,dy+24);
    }
    n+=order-2;
  }
}
function alternateChart() {
  ctx.fillStyle='#061620';ctx.fillRect(0,0,w,w);
  const graph=mode==='combs';
  const x=v=>80+v*580,y=v=>620-v*520;
  ctx.strokeStyle='#274956';ctx.lineWidth=1.4;ctx.beginPath();
  for(let j=0;j<=4;j++) {
    ctx.moveTo(x(j/4),y(0));ctx.lineTo(x(j/4),y(1));
    ctx.moveTo(x(0),y(j/4));ctx.lineTo(x(1),y(j/4));
  }
  ctx.stroke();ctx.font='23px "DM Sans", sans-serif';ctx.fillStyle='#dcf7ff';ctx.textAlign='center';
  ctx.fillText(graph?'Identical signal for every code':'Angle around the axis',m,51);
  ctx.fillText(graph?'Initial phase':'Axial position x',m,695);
  ctx.fillText(graph?'0':'−0.25',x(0),659);ctx.fillText(graph?'1':'0.25',x(1),659);
  ctx.fillText(graph?'1':'π',46,y(1)+7);ctx.fillText(graph?'0':'−π',46,y(0)+7);
  if(graph) {
    ctx.strokeStyle='#68eddb';ctx.lineWidth=3.5;ctx.beginPath();
    ctx.moveTo(x(1),y(0));ctx.lineTo(x(.5),y(1));
    for(let n=1;n<14;n++) {
      const a=2**(-n);
      ctx.lineTo(x(a*5/6),y(a));ctx.lineTo(x(a*2/3),y(2*a));ctx.lineTo(x(a/2),y(a));
    }
    ctx.lineTo(x(0),y(0));ctx.stroke();
  } else {
    ctx.fillStyle='#91f7df65';
    const p=design.sample(row.id,65000);
    for(let i=0;i<p.length;i+=3)ctx.fillRect(x(2*p[i]+.5),y(.5+Math.atan2(p[i+2],p[i+1])/tau),1.9,1.9);
  }
}

function circuits() {
  ctx.save();
  ctx.fillStyle='#061620';ctx.fillRect(0,0,w,w);
  ctx.textAlign='center';ctx.textBaseline='middle';
  const base='#8cf0dc', flip='#ffc27d';
  function arrow(x,y,r,reversed) {
    ctx.save();ctx.translate(x,y);
    if(reversed)ctx.scale(-1,1);
    ctx.strokeStyle=ctx.fillStyle=reversed?flip:base;
    ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,r,-.32,4.93);ctx.stroke();
    ctx.translate(Math.cos(4.93)*r,Math.sin(4.93)*r);ctx.rotate(4.93);
    ctx.beginPath();ctx.moveTo(-10,-2);ctx.lineTo(0,16);ctx.lineTo(10,-2);ctx.closePath();ctx.fill();
    ctx.restore();
  }
  ctx.font='25px sans-serif';ctx.fillStyle='#f0fbfe';ctx.fillText('After returning to the starting point',360,47);
  for(let i=0;i<2;i++) {
    const y=128+i*250;
    ctx.font='bold 30px sans-serif';ctx.fillStyle='#e7f2f7';
    ctx.fillText('Space '+(i?'B':'A'),360,y);
    for(let j=0;j<6;j++) {
      const x=95+106*j;
      const reversed=row.turns[i][j];
      arrow(x,y+90,36,reversed);
      ctx.fillStyle=reversed?flip:base;ctx.font='25px sans-serif';
      ctx.fillText(String(j+1),x,y+91);
      ctx.fillText(reversed?'−':'+',x,y+160);
    }
    ctx.strokeStyle='#284656';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(52,y+199);ctx.lineTo(668,y+199);ctx.stroke();
  }
  ctx.fillStyle=base;ctx.font='26px sans-serif';
  ctx.fillText('+  Unchanged',199,650);
  ctx.fillStyle=flip;ctx.fillText('−  Reversed',521,650);
  ctx.restore();
}

function integerReturns() {
  ctx.save();
  ctx.fillStyle='#061620';ctx.fillRect(0,0,w,w);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='25px sans-serif';ctx.fillStyle='#f0fbfe';
  const big=row.returns.length===2;
  ctx.fillText('After one return',m,big?118:31);
  row.returns.forEach(({k,values},i)=>{
    const x=193+334*(i%2),y=big?350:194+305*Math.floor(i/2);
    ctx.strokeStyle='#416372';ctx.lineWidth=1.5;
    ctx.strokeRect(x-146,y-104,292,208);
    ctx.beginPath();ctx.moveTo(x-146,y);ctx.lineTo(x+146,y);
    ctx.moveTo(x,y-104);ctx.lineTo(x,y+104);ctx.stroke();
    ctx.strokeStyle='#ffcb73';ctx.lineWidth=3.7;ctx.beginPath();
    for(let j=0;j<129;j++)ctx.lineTo(x+146*(j/64-1),y-values[j]*.000104);
    ctx.stroke();
    ctx.fillStyle='#b9eae8';ctx.fillText('Center '+i+'   ·   k = '+k,x,y+133);
  });
  if(row.returns.length===3) {
    ctx.fillStyle='#bad0db';ctx.font='24px sans-serif';
    ctx.fillText('Same formula',527,471);ctx.fillText('Different return times',527,511);
  }
  ctx.fillStyle='#c2dbe4';ctx.font='23px sans-serif';
  ctx.fillText('Input and output scaled from −1 to 1',m,big?585:691);
  ctx.restore();
}

function paint() {
  if(mode==='precision')diagram();
  else if(mode==='basins')tracks();
  else if(mode==='loops')circuits();
  else if(mode==='integers')integerReturns();
  else if(alternate)alternateChart();
  else if(shape) {project();if(mode==='combs')combGuide();}
}
function home() {
  az=mode==='combs'?-Math.PI/2:-Math.PI/4;
  el=design.tilt*degrees;
  zoom=1;
  alternate=false;
}
function frame(t) {
  if(!spinning||document.hidden)return;
  if(t-last>=39) {az+=(t-last)*tau/24000;last=t;paint();}
  request=requestAnimationFrame(frame);
}
function spin(value) {
  cancelAnimationFrame(request);
  spinning=value&&mode!=='precision'&&mode!=='integers'&&mode!=='combs'&&mode!=='basins'&&mode!=='loops'&&!alternate;
  get('spin').textContent=spinning?'Pause':'Rotate';
  get('spin').setAttribute('aria-pressed',String(spinning));
  if(spinning) {last=performance.now();request=requestAnimationFrame(frame);}
}
function scaleBy(factor) {
  if(mode==='precision'||mode==='integers'||mode==='basins'||mode==='loops'||alternate)return;
  zoom=Math.max(1,Math.min(mode==='combs'?16:3.2,zoom*factor));paint();
}
function turn(a,b) {
  if(mode==='precision'||mode==='integers'||mode==='basins'||mode==='loops'||mode==='combs'||alternate)return;
  spin(false);az+=a;el=Math.max(-Math.PI/2,Math.min(Math.PI/2,el+b));paint();
}

function show(id,keepCamera=false,permalink=false) {
  const choice=design.rows.find(r=>r.id===Number(id))||design.rows.find(r=>r.id===design.first);
  if(!choice)throw new Error('Empty example set');
  const same=choice===row;
  row=choice;
  selected.set(mode,row.id);
  if(!keepCamera||mode==='precision') {spin(false);home();}
  get('case').value=row.id;
  const data=design.describe(row);
  get('category').textContent=design.category;
  get('name').textContent=data.name;
  get('result').textContent=data.result;
  get('sampling').textContent=data.source;
  get('proof').href=design.proof+'.html'+(mode==='basins'?'#one-rounding-cell-meets-two-basins':mode==='integers'?'#small-integer-examples':'');
  get('facts').replaceChildren(...Object.entries(data.facts).map(([field,value])=>{
    const a=document.createElement('dt'),b=document.createElement('dd');
    a.textContent=field;b.textContent=value;
    const node=document.createElement('div');node.append(a,b);return node;
  }));
  const isGraph=mode==='precision',flat=mode==='combs';
  const basin=mode==='basins',loops=mode==='loops';
  get('tools').hidden=isGraph||basin||loops||mode==='integers';
  get('bits').hidden=!basin&&!loops;
  get('bits').setAttribute('aria-label',loops?'Combine base directions':'Round each input once to binary64');
  get('spot').hidden=mode!=='rotor'&&!flat;
  get('spot').textContent=alternate?'Back to shape':flat?'Show signal':'Show angle';
  get('spot').setAttribute('aria-pressed',String(alternate));
  for (const id of ['spin','more','less','reset'])get(id).hidden=alternate;
  get('spin').hidden=flat||alternate;
  get('scale').hidden=!isGraph;
  get('compare').hidden=mode!=='volume'&&mode!=='rotor'&& !flat;
  get('compare').textContent=mode==='volume'?'Switch q':mode==='combs'?'Switch teeth':'Switch twist';
  if(basin||loops) {
    for(const button of viewer.querySelectorAll('[data-bit]')) {
      const bit=Number(button.dataset.bit), active=Boolean((row.id-1)&bit);
      button.textContent=loops?'Loop '+({1:'X',2:'Y',4:'Z'})[bit]:({1:'0.1',2:'0.2',4:'0.3'})[bit]+(active?' · float':' · exact');
      button.setAttribute('aria-pressed',String(active));
    }
    get('caption').textContent=loops?'Toggle a direction to compose loops':'Dashed line at certified entry  ·  logarithmic distance';
    canvas.setAttribute('aria-label',loops?row.turns.map((t,i)=>
      'Space '+(i?'B':'A')+', circles reversed: '+(t.map((v,j)=>v?j+1:'').filter(Boolean).join(', ')||'none')).join('. '):'Distances to the fixed point over 550 updates. Toggle a coordinate to select exact or rounded.');
    shape=null;
  } else if(mode==='integers') {
    shape=null;
    get('caption').textContent='Each panel spans the full width of its own return box';
    canvas.setAttribute('aria-label','Normalized first returns at centers with component counts '+row.returns.map(t=>t.k).join(', '));
  } else if(isGraph) {
    get('range').value=row.id;
    get('k').value=row.id;
    get('caption').textContent='Normalized return  ·  dashed diagonal marks equality';
    canvas.setAttribute('aria-label','A quadratic return with two branches. Use the slider to vary the number of components.');
    shape=null;
  } else {
    if(!same||!shape)shape=normalize(design.sample(row.id,flat?65000:mode==='shells'?185000:155000));
    canvas.setAttribute('aria-label',flat?'Planar branching pattern. Use plus and minus to zoom.':'Drag to rotate. Arrow keys turn. Plus and minus zoom.');
    get('caption').textContent=alternate?(flat?'Select another code to compare':'Angle wrapped to one full turn'):(flat?'Zoom toward the tip':'Drag to rotate')+'  ·  Drawn '+drawn;
  }
  const url=new URL(location.href);
  url.searchParams.set('family',mode);url.searchParams.set('case',row.id);
  get('permalink').href=url.pathname+url.search+'#viewer';
  if(!permalink)history.replaceState(null,'',url);
  paint();
}

async function choose(field,id,initial=false) {
  const stamp=++ticket;
  if(!Object.hasOwn(families,field))field='shells';
  const next=families[field];
  if(!next.rows.length) {
    const response=await fetch('/assets/frontier-'+(field==='precision'?'returns':field)+'.json');
    if(!response.ok)throw new Error('Missing return samples');
    const entries=await response.json();
    if(stamp!==ticket)return;
    next.rows=entries.map(r=>({...r,name:field==='integers'?'Parameter '+r.id:field==='precision'?r.id+' components':[1,2,4].map(b=>((r.id-1)&b)?'Float':'Exact').join(' / ')}));
  }
  mode=field;design=next;
  viewer.dataset.study=field;
  tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.study===field)));
  const select=get('case');select.replaceChildren();
  design.rows.forEach(r=>select.add(new Option((field==='precision'||field==='rotor'||field==='integers'||field==='basins'||field==='loops'?'':r.id+' · ')+r.name,r.id)));
  show(id??selected.get(field)??design.first,false,initial);
  get('error').hidden=true;viewer.hidden=false;
}

function fail(err) {console.error(err);get('error').hidden=false;}
tabs.forEach(b=>b.onclick=()=>choose(b.dataset.study).catch(fail));
get('case').onchange=e=>show(e.target.value,true);
get('range').oninput=e=>show(e.target.value,true);
function step(n) {
  const options=design.rows;
  show(options[(options.indexOf(row)+n+options.length)%options.length].id,true);
}
get('prev').onclick=()=>step(-1); get('next').onclick=()=>step(1);
get('more').onclick=()=>scaleBy(1.35);get('less').onclick=()=>scaleBy(1/1.35);
get('reset').onclick=()=>{spin(false);home();paint();};
get('spin').onclick=()=>spin(!spinning);
get('spot').onclick=()=>{ spin(false);alternate=!alternate;show(row.id,true); };
for(const button of viewer.querySelectorAll('[data-bit]'))button.onclick=()=>{
  show(1+((row.id-1)^Number(button.dataset.bit)),true);
};
get('compare').onclick=()=>{
  const target=mode==='volume'?volumeCase():mode==='combs'?(row.id===1?2:1):row.id===32?256:32;
  show(target,true);
};
function volumeCase() {
  return design.rows.find(t=>t.N===row.N&&t.q===(row.q?0:1)).id;
}
canvas.onpointerdown=e=>{
  if(mode==='precision'||mode==='integers'||mode==='basins'||mode==='loops'||mode==='combs'||alternate||!e.isPrimary||e.button!==0)return;
  spin(false);canvas.setPointerCapture(e.pointerId);pointer=[e.clientX,e.clientY];
};
canvas.onpointermove=e=>{
  if(!pointer||!e.isPrimary)return;
  turn((e.clientX-pointer[0])*.009,(e.clientY-pointer[1])*.009);pointer=[e.clientX,e.clientY];
};
canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>{pointer=null;};
canvas.onkeydown=e=>{
  const action={ArrowLeft:()=>turn(-.15,0),ArrowRight:()=>turn(.15,0),ArrowUp:()=>turn(0,.15),ArrowDown:()=>turn(0,-.15),
    '+':()=>scaleBy(1.35),'=':()=>scaleBy(1.35),'-':()=>scaleBy(1/1.35),Home:()=>{if(!alternate)get('reset').click();}}[e.key];
  if(action) {e.preventDefault();action();}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)spin(false);});
new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)spin(false);}).observe(canvas);
choose(query.get('family'),query.get('case'),true).then(()=>{
  if(location.hash==='#viewer')viewer.scrollIntoView();
}).catch(fail);

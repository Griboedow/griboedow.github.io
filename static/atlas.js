import {decode, sample} from './attractor-maps.js';

const byId = key => document.getElementById('atlas-'+key);
const plot = byId('view'), strip = byId('strip'), picker = byId('list'), all = byId('all');
const title = byId('name'), fallback = byId('fallback');
const N = 120000;
const TAU = 2*Math.PI;
const date = new Date();
const drawn = [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const first = {solenoid:'solenoid-07', graph:'graph-04', lace:'lace-01'};

// Center the finite sample once. One common length scale for x,y,z and all
// views. Rotation changes neither the trajectory nor the intensity scale.
function cloud(row, n) {
  const q = sample(row,n);
  const c=[0,0,0];
  for (let k=0;k<3;k++) {
    let a=Infinity,b=-Infinity;
    for (let i=k;i<q.length;i+=3) { a=Math.min(a,q[i]); b=Math.max(b,q[i]); }
    c[k]=(a+b)/2;
  }
  let r2=0;
  for (let i=0;i<q.length;i+=3) {
    q[i]-=c[0]; q[i+1]-=c[1]; q[i+2]-=c[2];
    r2=Math.max(r2,q[i]**2+q[i+1]**2+q[i+2]**2);
  }
  const scale=1/Math.sqrt(r2);
  for (let i=0;i<q.length;i++) q[i]*=scale;
  return q;
}

function renderer(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const w=canvas.width, m=w/2, scale=m*.955;
  const density=new Float32Array(w*w), ink=ctx.createImageData(w,w);
  const table=new Uint8ClampedArray(3072);
  for (let i=0;i<1024;i++) {
    const t=1-Math.exp(-Math.pow(i/62,.72));
    table[3*i]=255-241*t; table[3*i+1]=255-169*t-39*t*t; table[3*i+2]=255-141*t-53*t*t;
  }
  return (q,az,el) => {
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
    density.fill(0);
    for(let i=0;i<q.length;i+=3) {
      const x=m+scale*(-sa*q[i]+ca*q[i+1]);
      const y=m+scale*(se*(ca*q[i]+sa*q[i+1])-ce*q[i+2]);
      const col=Math.floor(x),row=Math.floor(y),j=row*w+col, a=x-col,b=y-row;
      density[j]+=(1-a)*(1-b); density[j+1]+=a*(1-b);
      density[j+w]+=(1-a)*b; density[j+w+1]+=a*b;
    }
    const p=ink.data, gain=w>=400 ? 140 : 45;
    for (let j=0,k=0;j<density.length;j++,k+=4) {
      const v=3*Math.min(1023,Math.round(density[j]*gain));
      p[k]=table[v]; p[k+1]=table[v+1]; p[k+2]=table[v+2]; p[k+3]=255;
    }
    ctx.putImageData(ink,0,0);
  };
}

async function get(name) {
  const res = await fetch('/assets/'+name+'.json');
  if (!res.ok) throw new Error('Missing '+name);
  return res.json();
}

async function start() {
  const {rows, geometry, proofs, counts}=await get('atlas');
  const witnesses=new Set(geometry);
  let extra=[], family='', entries=[], q, az, el, pending, pointer, last, spinning=false;
  const draw=renderer(plot);
  const home=()=>{az=-Math.PI/4; el=.49;};
  const paint=()=>draw(q,az,el);
  function frame(t) {
    if (!spinning || document.hidden) return;
    if (t-last>=39) {
      az+=(t-last)*TAU/24000;
      last=t; paint();
    }
    pending=requestAnimationFrame(frame);
  }
  function spin(value) {
    spinning=value;
    byId('spin').textContent=value?'Pause':'Rotate';
    byId('spin').setAttribute('aria-pressed',String(value));
    cancelAnimationFrame(pending);
    if (value) { last=performance.now(); pending=requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange',()=>spin(spinning));
  new IntersectionObserver(([entry])=>{if(!entry.isIntersecting) spin(false);}).observe(plot);
  byId('spin').onclick=()=>spin(!spinning);
  byId('reset').onclick=()=>{spin(false); home(); paint();};
  plot.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    spin(false); plot.setPointerCapture(e.pointerId);
    pointer=[e.clientX,e.clientY,az,el];
  };
  plot.onpointermove=e=>{
    if (!pointer || !plot.hasPointerCapture(e.pointerId)) return;
    az=pointer[2]-(e.clientX-pointer[0]) * .012;
    el=pointer[3]+(e.clientY-pointer[1]) * .012;
    paint();
  };
  plot.onlostpointercapture=()=>{pointer=null;};
  plot.onkeydown=e=>{
    if (!['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(e.key)) return;
    e.preventDefault(); spin(false);
    az+=.12*((e.key==='ArrowLeft')-(e.key==='ArrowRight'));
    el+=.12*((e.key==='ArrowDown')-(e.key==='ArrowUp')); paint();
  };

  function previews(index) {
    const size=6, offset=size*Math.floor(index/size);
    if (strip.dataset.start!==family+offset) {
      strip.dataset.start=family+offset;
      strip.replaceChildren();
      for (const row of entries.slice(offset,offset+size)) {
        const button=document.createElement('button'), mini=document.createElement('canvas');
        mini.width=mini.height=150;
        mini.setAttribute('aria-hidden','true');
        button.type='button'; button.title=row.name; button.setAttribute('aria-label',row.name);
        button.dataset.id=row.id;
        button.onclick=()=>select(row.id);
        renderer(mini)(cloud(row,10500),-Math.PI/4,.49);
        button.append(mini); strip.append(button);
      }
    }
    for (const button of strip.children) button.setAttribute('aria-pressed',String(button.dataset.id===entries[index].id));
  }

  function select(id, update=true, keepAngle=false) {
    const index=Math.max(0,entries.findIndex(r=>r.id===id)), row=entries[index], b=row.bounds;
    picker.value=row.id;
    title.textContent=row.name;
    const pair=byId('pair');
    const partner=family==='lace' && /^lace-[0-9]{2}$/.test(row.id) ? entries[index^1] : null;
    pair.hidden=!partner;
    if (partner) {
      pair.textContent='Same dimension · see '+partner.name;
      pair.onclick=()=>select(partner.id,true,true);
    }
    byId('theorem').textContent=row.theorem;
    byId('rate').textContent=row.rate;
    byId('entropy').textContent=row.entropy;
    byId('proof').href=proofs[family];
    byId('type').textContent=family==='lace'?'Central section at t = ½, sampled by addresses. Full state in four dimensions.':'Embedded state in three dimensions. One finite orbit after 64 warm-up steps.';
    byId('explain').textContent=({
      solenoid:'The image disks clear the tube wall by at least '+b.wall+'. The gap between sibling disks is at least '+b.separation+'.',
      graph:'The height margin is '+b.wall+'. The positive value of tr − r² − 1 is '+b.roughness+', certifying a rough graph.',
      lace:'The section has '+b.branches+' pieces. The first contact graph has '+b.edges+' edges and cycle rank '+b.cycles+'.'
    })[family];
    byId('params').textContent=JSON.stringify({id:row.id,trial:row.trial,parameters:row.params,certificate:b},null,2)
      .replace(/\[\s+(\d+),\s+(\d+),\s+(\d+)\s+\]/g,'[$1, $2, $3]');
    plot.setAttribute('aria-label',row.name+'. '+byId('type').textContent);
    const url=new URL(location.href);
    url.searchParams.set('case',row.id);
    url.hash='explore';
    byId('share').href=url.href;
    if (update) history.replaceState(null,'',url);
    spin(false); if(!keepAngle)home();
    const n=family==='lace'?190000:N;
    q=cloud(row,n); paint(); previews(index);
    byId('date').textContent=n.toLocaleString('en-US')+' points · drawn '+drawn;
  }

  function choose(key, id, update=true) {
    family=key;
    entries=(all.value==='named' ? rows : rows.concat(extra)).filter(row=>row.family===key &&
      (all.value!=='geometry' || witnesses.has(row.id)));
    strip.dataset.start='';
    picker.replaceChildren(...entries.map((r,i)=>new Option((i+1)+' / '+entries.length+' · '+r.name,r.id)));
    for (const tab of document.querySelectorAll('.atlas-tabs button')) {
      tab.setAttribute('aria-pressed',String(tab.dataset.family===key));
    }
    all.options[0].textContent='Selected ('+rows.filter(r=>r.family===key).length+')';
    all.options[1].textContent='Distinct geometries ('+geometry.filter(id=>id.startsWith(key+'-')).length+')';
    all.options[2].textContent='All settings ('+counts[key].toLocaleString('en-US')+')';
    select(id||first[key],update);
  }

  const loadExtra=async()=>{if (!extra.length) extra=(await get('atlas-trials')).map(decode);};
  all.onchange=async()=>{
    all.disabled=true;
    try {
      byId('error').textContent='';
      if (all.value!=='named') await loadExtra();
      choose(family,picker.value);
    } catch (error) {
      all.value='named'; byId('error').textContent='Could not load trials. Try again.';
      choose(family,picker.value);
    } finally {all.disabled=false;}
  };
  for (const tab of document.querySelectorAll('.atlas-tabs button')) {
    tab.onclick=()=>choose(tab.dataset.family);
  }
  picker.onchange=()=>select(picker.value);
  const move=step=>select(entries[(picker.selectedIndex+step+entries.length)%entries.length].id);
  all.value='named';
  byId('prev').onclick=()=>move(-1);
  byId('next').onclick=()=>move(1);
  const requested=new URL(location.href).searchParams.get('case');
  let row=rows.find(r=>r.id===requested);
  if (!row && requested && /^[a-z]+-\d+-\d+$/.test(requested)) {
    await loadExtra();
    row=extra.find(r=>r.id===requested);
    all.value=row?'all':'named';
  }
  choose(row?.family||'solenoid',row?.id,false);
  fallback.hidden=true;
  byId('app').hidden=false;
}

start().catch(error=>{
  console.error(error);
  fallback.prepend('The 3D view could not load. The proofs remain available below.');
});

// First-level contact graph of the two systems in atlas-lace, centered coordinates.
export function grid(m, loop) {
  if (!Number.isInteger(m) || m<7 || !(m%2)) throw new Error('Expected odd mesh ≥ 7');
  const r=(m-1)/2, points=[[0,0,0]];
  for(let i=1;i<=r;i++) for(const a of [i,-i]) points.push([a,0,0],[0,a,0],[0,0,a]);
  points.push([loop?1:2,1,0]);
  const index=new Map(points.map((p,i)=>[p.join(','),i]));
  const edges=[];
  for(const [i,p] of points.entries()) for(let j=0;j<3;j++) {
    const q=p.slice(); q[j]++;
    const k=index.get(q.join(','));
    if(k!==undefined) edges.push([i,k]);
  }
  return {points,edges,rank:edges.length-points.length+1};
}

function diagram(canvas, data, detail) {
  const ctx=canvas.getContext('2d'), {points,edges,rank}=data;
  const r=(points.length-2)/6, n=points.length-1;
  const scale=detail?147:287/(r+.65);
  const position=([x,y,z])=>detail?[400+scale*(x-1),315-scale*(y-.5)]
    :[400+scale*(.875*x-.485*y),315+scale*(.285*x+.515*y-.809*z)];
  ctx.fillStyle=detail?'#f0f6f5':'#fff'; ctx.fillRect(0,0,800,630);
  const width=scale*.91;
  const visible=([x,y,z])=>!detail||(!z && x>=-1 && x<=3 && y>=-1 && y<=2);
  if(detail) for(let x=-1;x<=3;x++) for(let y=-1;y<=2;y++) {
    const [a,b]=position([x,y,0]);
    ctx.fillStyle='#fff'; ctx.fillRect(a-width/2,b-width/2,width,width);
  }
  const inCycle=([x,y,z])=>rank && !z && (x===0||x===1) && (y===0||y===1);
  if(detail) for(const [i,p] of points.entries()) {
    if(!visible(p))continue;
    const [x,y]=position(p);
    ctx.fillStyle=i===n?'#ffc18a':inCycle(p)?'#a4e1ce':'#cee0e3';
    ctx.fillRect(x-width/2,y-width/2,width,width);
  }
  ctx.lineCap='round';
  for(const [i,j] of edges) {
    if(!visible(points[i])||!visible(points[j]))continue;
    ctx.beginPath();ctx.moveTo(...position(points[i]));ctx.lineTo(...position(points[j]));
    ctx.strokeStyle=inCycle(points[i])&&inCycle(points[j])?'#b3420c':'#2e6672';
    ctx.lineWidth=detail?9:Math.min(7,scale*.23);ctx.stroke();
  }
  for(const [i,p] of points.entries()) {
    if(!visible(p))continue;
    const [x,y]=position(p);
    const radius=detail?16:Math.min(14,scale*.28);
    ctx.beginPath();ctx.arc(x,y,radius*(i===n?1.38:1),0,Math.PI*2);
    ctx.fillStyle=i===n?'#b3420c':'#173e48';ctx.fill();
    if(detail && i===n) {
      ctx.font='bold 38px sans-serif';ctx.textAlign='center';ctx.fillStyle='#74300f';
      ctx.fillText('('+p[0]+', 1)',x,y-30);
    }
  }
}

function setup() {
  const byId=id=>document.getElementById('cube-'+id);
  const mesh=byId('mesh'), move=byId('move');
  let loop=false;
  function paint() {
    const m=Number(mesh.value), data=grid(m,loop), k=data.points.length;
    diagram(byId('whole'),data,false); diagram(byId('detail'),data,true);
    byId('m').textContent=m;
    byId('k').textContent=k;
    byId('bound').textContent='1/'+(m-1);
    byId('state').textContent=loop?'Two contacts close a loop':'One contact keeps a tree';
    move.textContent=loop?'Move the cube back':'Move the cube one step';
    let count=0;
    const counts=Array.from({length:4},()=> (count=k*count+data.rank).toLocaleString('en-US'));
    byId('counts').textContent=counts.join(' → ');
    byId('result').textContent=loop
      ? 'Each copy adds another loop. The full attractor has infinitely many independent two-dimensional homology classes.'
      : 'Every refinement stays a tree. The full attractor can be continuously contracted to a point.';
    byId('detail').setAttribute('aria-label',loop
      ? 'The cube at (1,1,0) touches both axes and closes a four-edge cycle.'
      : 'The cube at (2,1,0) touches only the cube at (2,0,0).');
  }
  mesh.oninput=paint;
  move.onclick=()=>{loop=!loop;paint();};
  paint();byId('demo').hidden=false;
}

if(typeof document!=='undefined' && document.getElementById('cube-demo'))setup();

// Finite midpoint approximations to the four contractions in Section 15.1.
export function hilbert(level) {
  let a = [[0.5, 0.5]];
  for (let n=0; n<level; n++) a = [
    ...a.map(([x,y])=>[y/2,x/2]),
    ...a.map(([x,y])=>[x/2,(y+1)/2]),
    ...a.map(([x,y])=>[(x+1)/2,(y+1)/2]),
    ...a.map(([x,y])=>[1-y/2,(1-x)/2])
  ];
  return a;
}
export function geometry(level) {
  const cells=hilbert(level);
  const trail=[[0,0],...cells,[1,0]];
  const draw=f=>trail.map(([x,y],i)=>(i?'L':'M')+f(x,y).join(' ')).join('');
  return {
    split:'M-1 0H1M0-1V1',
    together:'M-1 0H0'+draw((x,y)=>[x,y])+draw((x,y)=>[x,-y]),
    first:draw((x)=>[x,0]), second:draw((x,y)=>[x,y]), cells
  };
}
export function sample(cells,t) {
  const x = t*cells.length-.5, left = Math.floor(x);
  const point = i => i<0 ? [0,0] : i>=cells.length ? [1,0] : cells[i];
  const start = point(left), end = point(left+1);
  const fraction = x<0 ? t*cells.length*2 :
    left===cells.length-1 ? 2*(x-left) : x-left;
  return start.map((q,i)=>q+(end[i]-q)*fraction);
}
function connect(root) {
  const get=id=>root.querySelector('#tw-'+id);
  const depth=get('depth'), time=get('time');
  let cells;
  function show() {
    const t=Number(time.value)/1000;
    const [u,v]=sample(cells,t);
    get('time-out').textContent=t.toFixed(3);
    get('coord-a').textContent='('+u.toFixed(3)+', 0.000)';
    get('coord-b').textContent='('+u.toFixed(3)+', '+v.toFixed(3)+')';
    for (const id of ['a','b']) {
      get('dot-'+id).setAttribute('cx',u);
      get('dot-'+id).setAttribute('cy',id==='a'?0:v);
    }
  }
  function change() {
    const g=geometry(Number(depth.value));
    cells=g.cells;
    get('area-b').setAttribute('d',g.together);
    get('path-b').setAttribute('d',g.second);
    get('path-a').setAttribute('d',g.first);
    get('size').textContent=cells.length.toLocaleString('en-US');
    show();
  }
  depth.addEventListener('change',change);
  time.addEventListener('input',show);
  root.querySelector('[data-controls]').hidden=false;
  change();
}
if (typeof document !== 'undefined') {
  const root=document.querySelector('#phase-twins');
  if (root) connect(root);
}

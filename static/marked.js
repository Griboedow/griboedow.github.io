import { binary, basis, directions, testLoops } from './marked-model.js';

const el = name => document.getElementById('jt-'+name);
const config = new URLSearchParams(location.search);
const size = el('size'), rule = el('rule'), loops = el('loops');
let k = [2,3,4].includes(+config.get('k')) ? +config.get('k') : 3;
size.value = String(k);
rule.value = config.get('shift')==='1'?'1':'0';
let selected = new Set(config.has('loops') ? config.get('loops').split(',').map(Number)
  .filter(v=>Number.isInteger(v)&&v>0&&v<1<<k) : basis(k).slice(0,-1));

function draw(canvas,tiles,color) {
  const ctx=canvas.getContext('2d');
  const cols=2**Math.ceil(Math.log2(tiles.length)/2);
  const rows=tiles.length/cols, step=canvas.width/cols;
  canvas.height=step*rows;
  tiles.forEach((on,i)=>{
    const x=i%cols*step,y=Math.floor(i/cols)*step;
    const inset=step*.105;
    ctx.fillStyle=on ? color : '#254152';
    ctx.beginPath();
    ctx.roundRect(x+inset,y+inset,step-2*inset,step-2*inset,step*.12);
    ctx.fill();
    if(on) {
      ctx.fillStyle='#061d2a';
      ctx.beginPath();
      ctx.arc(x+step/2,y+step/2,step*.115,0,Math.PI*2);
      ctx.fill();
    }
  });
}

let pairing=config.get('pair')==='1';
function update(){
  const {tiles,aligned,survivors,rank,witness,sheets}=testLoops(k,selected,+rule.value);
  for (const button of loops.children) button.setAttribute('aria-pressed',String(selected.has(+button.value)));
  el('left').textContent=survivors[0].toLocaleString('en-US')+' fixed';
  el('right').textContent=survivors[1].toLocaleString('en-US')+' fixed';
  draw(el('even'),tiles[0],'#85ebce');
  const show=Boolean(pairing&&witness);
  const match=el('align');
  match.disabled=!witness;
  match.setAttribute('aria-pressed',String(show));
  match.textContent=!witness ? 'No matching labels' : show ? 'Restore original labels' : 'Match the labels';
  draw(el('odd'),show ? aligned : tiles[1],'#ffbc74');
  el('legend').textContent='Each tile holds '+(1<<k)+' of '+sheets.toLocaleString('en-US')+
    ' sheets. Lit tiles return unchanged around every selected loop.';
  el('status').textContent='Rank '+rank+' of '+k+'  ·  '+(witness?'One relabeling still works':'The spaces separate');
  const missing=basis(k).find(v=>v&witness);
  const lambda=binary(witness||0,k);
  el('detail').textContent=witness
    ? 'The row '+lambda+' has even overlap with every chosen direction. Adding it to row '+
      (lambda.indexOf('1')+1)+' of each matrix pairs the sheets. Try '+binary(missing,k)+' to raise the rank.'
    : 'The chosen directions span the whole space. Only space '+(+rule.value?'B':'A')+
      ' has a matrix that passes all tests. Change the return shift to reverse the result.';
  el('add').textContent=witness ? 'Add '+binary(missing,k) : 'Drop the last bit';
  el('add').onclick=()=>{
    if(witness) selected.add(missing);
    else selected=new Set([...selected].filter(v=>v<(1<<(k-1))));
    update();
  };
  const url=new URL(location.href);
  url.searchParams.set('k',k);
  url.searchParams.set('loops',[...selected].sort((a,b)=>a-b).join(','));
  url.searchParams.set('shift',rule.value);
  url.searchParams.set('pair',pairing?'1':'0');
  url.hash='experiment';
  el('link').href=url.href;
}
function buttons(){
  loops.replaceChildren();
  for(const v of directions(k)){
    const btn=document.createElement('button');
    btn.value=v;
    btn.textContent=binary(v,k);
    btn.onclick=()=>{
      if(selected.has(v)) selected.delete(v); else selected.add(v);
      update();
    };
    loops.append(btn);
  }
  update();
}
el('align').onclick=()=>{pairing=!pairing;update();};
size.onchange=()=>{
  k=+size.value;
  selected=new Set(basis(k).slice(0,-1));
  buttons();
};
rule.onchange=update;
el('clear').onclick=()=>{selected.clear();update();};
buttons();
document.getElementById('experiment').hidden=false;

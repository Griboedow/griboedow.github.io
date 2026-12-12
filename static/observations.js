import {labels,loops,compare,witness,schedule,familyTest} from './observation-model.js';

const panel=document.querySelector('.obs');
const byId=id=>document.getElementById('ob-'+id);
const params=new URLSearchParams(location.search);
function link(name,value) {
  const target=new URL(location.href);
  target.searchParams.set(name,value);
  target.hash='experiment';
  byId('link').href=target.href;
}

function picture(a,b,fixed,order=labels) {
  const y=i=>46+32*order.indexOf(i);
  const title=(x,t)=>`<text x="${x}" y="15" font-size="13" fill="#c6d9df">${t}</text>`;
  const paths=[], dots=[];
  for(const i of [...order].sort((a,b)=>Number(fixed.includes(a))-Number(fixed.includes(b)))) {
    const lit=fixed.includes(i);
    for(const [x,j] of [[22,a[i]],[202,b[i]]]) {
      const col=lit?'currentColor':i===j?'#b4dee0':'#708b9f';
      paths.push(`<path d="M112 ${y(i)} C${x<112?64:160} ${y(i)},${x<112?70:154} ${y(j)},${x} ${y(j)}" fill="none" stroke="${col}" stroke-width="${lit?4:i===j?2.3:1.55}"/>`);
    }
    for(const x of [22,112,202]) {
      const color=lit?'currentColor':x===112?'#305064':'#0a1c29';
      dots.push(`<circle cx="${x}" cy="${y(i)}" r="11.5" fill="${color}" stroke="${lit?'currentColor':'#7a97a9'}"/>
        <text x="${x}" y="${y(i)+5}" fill="${lit?'#061b25':'#eef7fa'}">${i}</text>`);
    }
  }
  return `<svg viewBox="0 0 224 256" text-anchor="middle" aria-hidden="true">${title(22,'First')}${title(112,'Start')}${title(202,'Second')}${paths.join('')}${dots.join('')}</svg>`;
}

function pairTest() {
  const selects=[byId('one'),byId('two')], reveal=byId('reveal');
  let extra=false;
  for (const select of selects) {
    for (const g of loops) select.add(new Option(g.name==='I'?'Identity':g.name,g.name));
    select.onchange=()=>{extra=false;draw()};
  }
  function choose(values) {
    selects.forEach((s,i)=>s.value=loops.find(g=>g.name===values[i])?.name||['A','B'][i]);
    extra=false;
    draw();
  }
  function draw() {
    const [a,b]=selects.map(s=>loops[s.selectedIndex]);
    const test=compare(a,b),same=test.points.length===test.lines.length;
    const showWords=extra && !test.count;
    const [first,second]=showWords?witness(a,b):[a,b];
    const visual=showWords?compare(first,second):test;
    const aligned=extra && test.count ? labels.map(i=>test.map[i]) : labels;
    for(const [which,side] of [['p','points'],['l','lines']]) {
      byId(which).textContent=visual[side].length+' of 7 fixed';
      byId('pic-'+which).innerHTML=picture(first[side],second[side],visual[side],side==='lines'?aligned:labels);
    }
    byId('legend').textContent=showWords
      ? `Compositions ${first.name} and ${second.name}. Read right to left, using 1 for the first loop and 2 for the second.`
      : extra ? 'Line labels reordered to match the point rows. Compare the paths on the two sides.'
      : 'Follow each center label to both returns. Bright rows stay fixed on both trips.';
    const headline=test.count ? `${test.count} shared relabeling${test.count===1?'':'s'} out of 5,040`
      : same ? 'Same count, no common relabeling' : 'Different counts rule out a common relabeling';
    byId('result').innerHTML=`<strong>${headline}</strong><div>The first loop permits ${test.firstCount.toLocaleString('en-US')} labelings. The second permits ${test.secondCount.toLocaleString('en-US')}. ${test.count?'They can use the same labels.':'The lists do not overlap.'}</div>`;
    reveal.hidden=!test.count && !same;
    reveal.setAttribute('aria-pressed',String(extra));
    reveal.textContent=extra ? 'Show original' : test.count ? 'Align the rows' : 'Expose with loop words';
    link('loops',[a.name,b.name].join(','));
  }
  reveal.onclick=()=>{extra=!extra;draw()};
  for(const btn of panel.querySelectorAll('[data-loops]')) btn.onclick=()=>choose(btn.dataset.loops.split(','));
  byId('next').onclick=()=>choose(selects.map(()=>loops[Math.floor(Math.random()*loops.length)].name));
  choose((params.get('loops')||'A,B').split(','));
}

function timeTest() {
  const range=n=>Array.from({length:n},(_,i)=>i);
  const choices=[range(11),[...range(10),11],range(12),[...range(10),11,13],range(14)];
  const raw=params.get('ticks')||'';
  const ticks=new Set(/^[01]{14}$/.test(raw)?range(14).filter(i=>raw[i]==='1'):choices[0]);
  const slots=range(14).map(i=>{
    const button=document.createElement('button');
    button.textContent=i;
    button.setAttribute('aria-label','Reading at tick '+i);
    button.onclick=()=>{if(ticks.has(i)) ticks.delete(i); else ticks.add(i);draw()};
    byId('ticks').append(button);
    return button;
  });
  const presets=[...byId('patterns').children];
  presets.forEach((b,i)=>b.onclick=()=>{ticks.clear();choices[i].forEach(t=>ticks.add(t));draw()});
  function draw() {
    const list=[...ticks].sort((a,b)=>a-b);
    const {sum,pairs,rank,fixed,interval,unknown}=schedule(list);
    const flag=range(14).map(i=>Number(ticks.has(i))).join('');
    link('ticks',flag);
    byId('length').textContent=list.length+' selected';
    slots.forEach((b,i)=>b.setAttribute('aria-pressed',String(ticks.has(i))));
    presets.forEach((b,i)=>b.setAttribute('aria-pressed',String(list.join()===choices[i].join())));
    const x=i=>20+40*i;
    const paths=pairs.map(([a,b])=>{
      const y=114-7*(b-a);
      return a===b ? `<circle cx="${x(a)}" cy="111" r="10" stroke="#ffbf80"/>` :
        `<path d="M${x(a)} 132 C${x(a)} ${y},${x(b)} ${y},${x(b)} 132" stroke="#7ee5d1"/>`;
    });
    byId('graph').innerHTML=`<svg viewBox="0 0 560 136" fill="none" stroke-width="2.7">${sum===null?'':`<path stroke="#ffbf80" stroke-dasharray="4 5" d="M${x(sum/2)} 5 V136"/>`}${paths.join('')}</svg>`;
    byId('legend').textContent=sum===null?'Select some sample times below the diagram.':
      `${pairs.length} pair${pairs.length===1?'':'s'} with sum ${sum}, including self-pairs. Reversal rank = ${list.length} − ${pairs.length} = ${rank}.`;
    const criteria=[['One known scale',fixed],['All known scales in an interval',interval],['Unknown scale in an interval',unknown]];
    byId('result').innerHTML=criteria.map(([name,ok])=>
      `<div class="ob-test"><span>${name}</span><b class="${ok?'ob-yes':'ob-no'}">${ok?'Generic recovery':'Can fail stably'}</b></div>`).join('');
  }
  draw();
}


function family() {
  const prime=byId('prime'), order=byId('order');
  const settings=(params.get('test')||'5,3,3').split(',').map(Number);
  if ([3,5,7].includes(settings[0])) prime.value=settings[0];
  if ([2,3,4,5,6].includes(settings[1])) order.value=settings[1];
  let n=Number.isInteger(settings[2])?settings[2]:+order.value;
  const draw=()=>{
    const k=+order.value,p=+prime.value;
    n=Math.max(0,Math.min(n,k+1));
    const {blocks,survivors,degree}=familyTest(p,k,n);
    byId('classes').innerHTML=blocks.map(group=>
      '<div>'+group.map(x=>`<span>${x}</span>`).join('')+'</div>').join('');
    byId('legend').textContent=`${blocks.length} distinguishable group${blocks.length===1?'':'s'} after ${n} loop${n===1?'':'s'}. Types in one box still match.`;
    byId('less').disabled=n===0;
    byId('more').disabled=n===k+1;
    const message=n<k?`The first ${n} basis directions leave ${survivors} labels fixed in each type.`
      :n===k?`All ${k} basis directions fix ${survivors} labels together in type 0 and none elsewhere.`
      :`A central shift lets you change the first test by taking powers. Each type now has a separate test fixing ${survivors} labels there alone.`;
    byId('result').innerHTML=`<strong>${degree} states per reading in each type</strong><div>${message}</div>`;
    link('test',[p,k,n].join(','));
  };
  prime.onchange=draw;
  order.onchange=()=>{n=+order.value;draw()};
  byId('less').onclick=()=>{n--;draw()};
  byId('more').onclick=()=>{n++;draw()};
  draw();
}

if(panel) {
  if(panel.dataset.mode==='family') family();
  else if(panel.dataset.mode==='pair') pairTest(); else timeTest();
  panel.hidden=false;
  if(location.hash==='#experiment') panel.scrollIntoView();
}

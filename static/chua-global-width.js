// The figure uses rounded centers for positions. Widths and coverage totals
// come from the corresponding Arb records, avoiding endpoint cancellation.
function midpoint(s) {
  const x = Number(s.replace(/^\[/,'').split(' ')[0])
  if (!Number.isFinite(x)) throw Error('Invalid width record')
  return x
}

export function slices(record) {
  const windows=record.windows.map(w=>({
    lo:midpoint(w.lower), hi:midpoint(w.upper), width:midpoint(w.width)
  }))
  const min=Math.min(...windows.map(w=>w.lo))
  const max=Math.max(...windows.map(w=>w.hi))
  const ticks=Array.from(new Set(windows.flatMap(w=>[w.lo,w.hi]))).sort((a,b)=>a-b)
  const segments=ticks.slice(1).map((right,i)=>{
    const left=ticks[i], center=(left+right)/2
    return {left,right,center,count:windows.filter(w=>w.lo<center && center<w.hi).length}
  })
  return {windows,min,max,segments}
}

export function leadingTerm(exponent) {
  if (!Number.isInteger(exponent) || exponent<5 || exponent>100) throw Error('Invalid distance')
  return [56.53,57.88].map(q=>(q*10**(-2*exponent)).toExponential(3))
}

function setup(host,records) {
  const f=x=>x.toPrecision(9)
  const params=new URLSearchParams(location.search)
  host.innerHTML=`<div class="w-card">
    <strong>How much of the β scan is stable?</strong>
    <p>Follow the E09 family at four verified settings. Each bar spans one window. The β scale changes with the setting. The parameter a changes α and the inner slope as defined below.</p>
    <div class="w-choices" aria-label="Circuit settings"></div>
    <div class="w-chart"></div>
    <div class="w-stats" aria-live="polite"></div>
    <small>Only these nine verified windows are included. All numbers here are rounded. The table and downloadable intervals below give more digits.</small>
  </div>
  <details class="w-card">
    <summary>Estimate a width near the homoclinic tangency</summary>
    <p>For long cycles with one excursion on the classical scan, W ∼ Q |β − β*|². Explore the limiting coefficient with a hypothetical distance from the tangency.</p>
    <label>Distance |β − β*| = 10<sup id="w-power"></sup>
      <input type="range" min="5" max="100" step="1" value="10">
    </label>
    <p class="w-law" aria-live="polite"></p>
    <small>Only the leading term is shown. Finite periods have an additional unknown error. A chosen distance does not guarantee a cycle there. <a href="../chua-infinite-components/SCALING.html">Derivation and four measured examples</a></small>
  </details>`
  const get=selector=>host.querySelector(selector)
  const chart=get('.w-chart'),choices=get('.w-choices')
  function show(row) {
    const {windows,min,max,segments}=slices(row)
    for (const child of choices.children) child.setAttribute('aria-pressed',String(child.value===row.a))
    function bar(left,right,count) {
      return `<i class="w-m${count}" style="left:${100*(left-min)/(max-min)}%;width:${100*(right-left)/(max-min)}%"></i>`
    }
    const lines=windows.map(({lo,hi,width},i)=>`<div class="w-row">
      <strong>Window ${i+1}</strong> <span>Width ${f(width)}</span>
      <div class="w-scale">${bar(lo,hi,1)}</div>
      <small>${lo.toFixed(11)} – ${hi.toFixed(11)}</small></div>`)
    chart.innerHTML=lines.join('')+`<div class="w-row"><strong>Combined</strong><span>Overlap in gold</span>
      <div class="w-scale">${segments.map(s=>bar(s.left,s.right,s.count)).join('')}</div>
      <small>β from ${min.toFixed(8)} to ${max.toFixed(8)}</small></div>`
    get('.w-stats').innerHTML=[['Sum of widths','sum_width'],['Union','union'],['At least two cycles','at_least_two']].map(([label,key])=>
      `<div>${label}<b>${midpoint(row.coverage[key])===0?'0':f(midpoint(row.coverage[key]))}</b></div>`).join('')
  }
  for(const record of records) {
    const b=document.createElement('button')
    b.type='button'
    b.value=record.a
    b.textContent='a = '+record.a
    b.onclick=()=>{
      show(record)
      const url=new URL(location.href)
      url.searchParams.set('a',record.a)
      url.hash='global-width'
      history.replaceState(null,'',url)
    }
    choices.append(b)
  }
  show(records.find(r=>r.a===(params.get('a')||'0.724'))||records[1])
  const control=get('input')
  control.oninput=()=>{
    get('#w-power').textContent='−'+control.value
    get('.w-law').textContent='Leading term between '+leadingTerm(Number(control.value)).join(' and ')
  }
  control.oninput()
}
if(typeof document!=='undefined') {
  const host=document.getElementById('global-width')
  if(host) setup(host,JSON.parse(document.getElementById('global-width-data').textContent))
}

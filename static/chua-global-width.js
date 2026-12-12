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

// Positive decimals m * 10^e. Keep the two endpoint calculations separate,
// rounding outwards at every multiplication, including repeated squaring.
function decimal(m,e,upper,digits=38) {
  const shift=Math.max(0,String(m).length-digits)
  const base=10n**BigInt(shift)
  return [(m+(upper?base-1n:0n))/base,e+shift]
}

function endpoint(n,upper) {
  const times=([a,b],[c,d])=>decimal(a*c,b+d,upper)
  // The saddle multiplier is bracketed here by consecutive 31-place decimals.
  const lambda=16472497633759006122185084864823n+(upper?0n:1n)
  let base=[(10n**71n+(upper?lambda-1n:0n))/lambda,-40]
  let power=[1n,0]
  for(let k=n;k>0;k=Math.floor(k/2)) {
    if(k%2) power=times(power,base)
    base=times(base,base)
  }
  function show([value,exp]) {
    const [m,e]=decimal(value,exp,upper,8)
    const s=String(m)
    return s[0]+'.'+s.slice(1)+'e'+(e+s.length-1)
  }
  return {
    distance:show(times([upper?221155n:221089n,-13],power)),
    width:show(times([upper?279754n:279589n,-19],times(power,power)))
  }
}

export function finiteWidth(p) {
  if(!Number.isInteger(p)||p<54||p>1e9) throw Error('Enter a whole signed period from 54 to 1,000,000,000.')
  const odd=p%2===1, returns=odd?p:p/2
  const lo=endpoint(p-27,false),hi=endpoint(p-27,true)
  return {returns,peaks:5*returns,J:4*returns,odd,
    width:[lo.width,hi.width],distance:[lo.distance,hi.distance]}
}

export function peakPeriods(k) {
  if (!Number.isInteger(k)||k%5||k<135||k>2500000000) return []
  const n=k/5
  return n%2 && n>=55 ? [n,2*n] : [2*n]
}

function showPrediction(host,params) {
  const count=host.querySelector('[name=peaks]')
  const settings=JSON.parse(document.getElementById('width-intervals').textContent)
  const field=host.querySelector('[name=period]')
  const output=host.querySelector('.w-prediction')
  const link=host.querySelector('.w-share')
  const presets=host.querySelectorAll('button[data-period]')
  function update(change,fromCount=false) {
    const p=field.valueAsNumber
    for(const btn of presets) btn.setAttribute('aria-pressed',String(Number(btn.dataset.period)===p))
    output.replaceChildren()
    link.hidden=true
    let row
    try { row=finiteWidth(p) } catch(err) {
      if(!fromCount) count.value=''
      output.textContent=fromCount ?
        'Enter a multiple of 5 from 135 to 2,500,000,000. Other counts may occur in other families.' : err.message
      return
    }
    if(!fromCount) count.value=row.peaks<=2500000000?row.peaks:''
    const url=new URL(location.href)
    url.searchParams.set('p',p)
    url.hash='global-width'
    link.href=url.href
    link.hidden=false
    if(change) history.replaceState(null,'',url)
    function line(title,body) {
      const div=document.createElement('div')
      const b=document.createElement('b')
      b.textContent=title
      div.append(b,document.createTextNode(body))
      output.append(div)
    }
    line(row.odd?'Symmetric orbit':'Two inversion partners',row.peaks.toLocaleString('en')+' peaks per orbit · '+row.returns.toLocaleString('en')+' upward returns · J = '+row.J.toLocaleString('en'))
    line('Width in β',row.width.join(' to '))
    line('Distance '+(row.odd?'below':'above')+' β*',row.distance.join(' to '))
    if(Object.hasOwn(settings,p)) {
      const {center,radius}=settings[p]
      line('Verified interior β · tolerance ±'+radius,center)
      if(navigator.clipboard?.writeText) {
        const copy=document.createElement('button')
        copy.type='button'
        copy.textContent='Copy exact decimal'
        copy.onclick=async()=>{
          try {
            await navigator.clipboard.writeText(center)
            copy.textContent='Copied'
          } catch {copy.textContent='Select the number above to copy it'}
        }
        output.append(copy)
      }
    }
    const alternate=peakPeriods(row.peaks).find(n=>n!==p)
    if(alternate) {
      const other=finiteWidth(alternate)
      line('Same peak count · '+(other.odd?'symmetric':'inversion pair')+' · p = '+alternate, 'Width from '+other.width.join(' to '))
      const btn=document.createElement('button')
      btn.type='button'
      btn.textContent='Show p = '+alternate
      btn.onclick=()=>{field.value=alternate;update(true);field.focus()}
      output.append(btn)
    }
  }
  for(const btn of presets) btn.onclick=()=>{field.value=btn.dataset.period;update(true)}
  field.value=params.get('p')??'55'
  count.oninput=()=>{
    field.value=peakPeriods(count.valueAsNumber)[0]??''
    update(true,true)
  }
  field.oninput=()=>update(true)
  update(false)
}

function windowList(host,params) {
  const ranges=JSON.parse(document.getElementById('classical-windows').textContent)
  const field=host.querySelector('[name=layer]')
  const box=host.querySelector('.w-limits')
  const ids=Object.keys(ranges).sort(new Intl.Collator('en',{numeric:true}).compare)
  for(const name of ids) field.append(new Option(name,name))
  field.value=Object.hasOwn(ranges,params.get('layer'))?params.get('layer'):'E12'
  function show(change) {
    const id=field.value
    const row=ranges[id]
    box.replaceChildren()
    for(const [name,value] of [['Lower β',row.beta_lower],['Upper β',row.beta_upper],['Width',row.width]]) {
      const title=document.createElement('strong')
      title.textContent=name
      const text=document.createElement('span')
      text.textContent=value.replace('+/-','±')
      box.append(title,text)
    }
    const query=new URL(location.href)
    query.searchParams.set('layer',id)
    query.hash='windows'
    host.querySelector('.w-window-share').href=query.href
    if(change) history.replaceState(null,'',query)
  }
  field.onchange=()=>show(true)
  show(false)
}

function setup(host,records) {
  const f=x=>x.toPrecision(9)
  const params=new URLSearchParams(location.search)
  host.innerHTML=`<div class="w-card">
    <strong>Predict a window by peaks or signed period</strong>
    <p>One excursion near β* ≈ 14.30635909996146 on the classical Chua scan. A signed return goes from an upward zero crossing to the next downward crossing, then reverses the state.</p>
    <div class="w-choices">
      <label>Signed period p <input type="number" min="54" max="1000000000" step="1" name="period" inputmode="numeric"></label>
      <label>Peaks per cycle <input type="number" min="135" max="2500000000" step="5" name="peaks" inputmode="numeric"></label>
    </div>
    <div class="w-choices"><span>Try p = </span>
      <button data-period="54">54</button><button data-period="55">55</button><button data-period="151">151</button><button data-period="1000">1,000</button>
    </div>
    <div class="w-prediction" aria-live="polite"></div>
    <p><a class="w-share">Link to this prediction</a> · <a href="../chua-finite-width/README.html">Proof and formula</a></p>
    <small>Bounds are rounded outwards. The distance interval encloses the entire window. Its midpoint need not attract. <a href="../chua-finite-width/README.html#choose-a-parameter-inside-the-window">Use a certified interior setting</a> for selected periods.</small>
  </div>
  <div class="w-card">
    <strong id="windows">Look up a layer’s β window</strong>
    <p>These layers each have one window along β for every allowed setting of the other three controls. The endpoints here are for α = 9, m₀ = −8/7 and m₁ = −5/7. Each bracket bounds one number.</p>
    <label>Layer <select name="layer"></select></label>
    <div class="w-limits" aria-live="polite"></div>
    <a class="w-window-share">Link to this interval</a> · <a href="../chua-join/WIDTHS.html">Change the controls</a>
  </div>
  <div class="w-card">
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
    <small>This slider shows only the limiting law. The period calculator above includes finite-period errors. A chosen distance does not guarantee a cycle there. <a href="../chua-infinite-components/SCALING.html">Derivation and four measured examples</a></small>
  </details>`
  const get=selector=>host.querySelector(selector)
  const chart=get('.w-chart'),choices=get('.w-choices[aria-label]')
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
      const p=get('[name=period]').valueAsNumber
      if(Number.isInteger(p)&&p>=54&&p<=1e9) url.searchParams.set('p',p)
      url.hash='global-width'
      get('.w-share').href=url.href
      history.replaceState(null,'',url)
    }
    choices.append(b)
  }
  show(records.find(r=>r.a===(params.get('a')||'0.724'))||records[1])
  showPrediction(host,params)
  windowList(host,params)
  const control=get('input[type=range]')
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

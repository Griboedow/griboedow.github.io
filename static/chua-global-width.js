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

// Compare finite decimals as integers on a common scale. This preserves
// the two edges of even the 99-place K137 window.
function scaled(s) {
  const match=/^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d{1,3}))?$/.exec(s)
  if(!match||s.length>420) throw Error('Enter a decimal β between 14 and 14.7.')
  const [,whole,part='',e='0']=match
  const digits=420+Number(e)-part.length
  if(digits<0||digits>840) throw Error('Use at most 420 places.')
  return BigInt(whole+part)*10n**BigInt(digits)
}

export function scanBounds(row) {
  function pair(text) {
    const [center,rad]=text.slice(1,-1).split(' +/- ').map(scaled)
    return [center-rad,center+rad]
  }
  return [...pair(row.beta_lower),...pair(row.beta_upper)]
}

export function probe(bounds,beta) {
  const q=scaled(beta.trim().replace(',','.'))
  if(q<scaled('14') || q>scaled('14.7')) throw Error('Choose β in the range from 14 to 14.7.')
  const hits=[],uncertain=[]
  for(const [id,[l,L,h,H]] of bounds) {
    if(q>L && q<h) hits.push(id)
    else if(q>l && q<H) uncertain.push(id)
  }
  return {hits,uncertain}
}

function windowList(host,params) {
  const ranges=JSON.parse(document.getElementById('classical-windows').textContent)
  const corner=new Map(JSON.parse(document.getElementById('corner-windows').textContent).map(r=>[r.id,r]))
  const field=host.querySelector('[name=layer]')
  const box=host.querySelector('.w-limits')
  const ids=Object.keys(ranges).sort(new Intl.Collator('en',{numeric:true}).compare)
  const bounds=ids.filter(k=>ranges[k].window_chart===k).map(k=>[k,scanBounds(ranges[k])])
  const input=host.querySelector('[name=beta]')
  const out=host.querySelector('.w-matches')
  function add(parent,tag,label) {
    const el=document.createElement(tag)
    el.textContent=label
    parent.append(el)
    return el
  }
  function search(write) {
    input.style.height="auto"
    input.style.height=(input.scrollHeight+3)+"px"
    out.replaceChildren()
    const share=host.querySelector('.w-probe-share')
    share.hidden=true
    let result
    try { result=probe(bounds,input.value) } catch(err) {out.textContent=err.message;return}
    const {hits,uncertain}=result
    const cycles=hits.reduce((s,k)=>s+(ranges[k].symmetric?1:2),0)
    add(out,'strong',cycles ? cycles+' certified '+(cycles===1?'cycle':'cycles')+' in '+hits.length+' represented '+(hits.length===1?'window':'windows') : 'No confirmed match among these 517 windows.')
    for(const id of hits) {
      const row=ranges[id]
      const el=add(out,'div','')
      add(el,'a',id).href='?layer='+id+'&beta='+encodeURIComponent(input.value.trim())+'#windows'
      add(el,'span',' · '+row.peaks+' peaks · '+row.returns+' upward '+(row.returns===1?'return':'returns')+' · '+(row.symmetric?'symmetric':'inverted pair'))
    }
    if(hits.length===2) {
      add(out,'a','Compare the two layers').href='../chua-global/README.html?a='+hits[0]+'&b='+hits[1]+'#global'
    }
    if(hits.includes('K38')&&hits.includes('S08_CR'))
      add(add(out,'div',''),'a','Proof of four cycles and a shared tolerance').href='../chua-quartet/README.html'
    if(uncertain.length) add(out,'div','Too close to a certified boundary to decide for '+uncertain.join(', ')+'.')
    const query=new URL(location.href)
    query.searchParams.set('beta',input.value.trim())
    query.hash='scan'
    share.href=query.href
    share.hidden=false
    if(write) history.replaceState(null,'',query)
  }
  input.oninput=()=>search(true)
  for(const btn of host.querySelectorAll('button[data-probe]')) btn.onclick=()=>{
    input.value=ranges[btn.dataset.probe].short_beta
    search(true)
  }
  input.value=params.get('beta')??ranges.K38.short_beta
  for(const name of ids) field.append(new Option(name,name))
  field.value=Object.hasOwn(ranges,params.get('layer'))?params.get('layer'):'E12'
  function show(change) {
    const id=field.value
    const row=ranges[id]
    box.replaceChildren()
    const alias=row.window_chart===id?'':' · same window as '+row.window_chart
    add(box,'div',row.peaks+' peaks · '+row.returns+' upward '+(row.returns===1?'return':'returns')+alias)
    add(box,'div',row.knot||'Nontrivial knot · determinant '+row.determinant)
    add(box,'a','Inspect the knot diagram').href='../chua-peak-knots/README.html?k='+id+'#peak-knots'
    for(const [name,value] of [['Lower β',row.beta_lower],['Upper β',row.beta_upper],['Width',row.window],['Shortest decimal β · '+row.min_places+' places',row.short_beta],['Near the middle · tolerates ±'+row.center_radius,row.center_beta]]) {
      add(box,'strong',name)
      add(box,'span',value.replace('+/-','±'))
    }
    add(box,'div','Lower and upper neutral multipliers over the limiting period are '+row.neutral.map(x=>x===1?'+1':'−1').join(', ')+'.')
    if(!row.binary64_inside) add(box,'div','No binary64 setting is inside. Keep β in decimal arithmetic.')
    add(box,'div',row.full_box?'Exactly one window and the same counts for every allowed triple of controls.':'The proof here follows one branch on this scan.')
    if(row.full_box) {
      const alt=corner.get(row.window_chart)
      const block=add(box,'details','')
      block.className='w-corner'
      add(block,'summary','Change to α = 9.015, h₀ = −1.30 and h₁ = 2.58')
      add(block,'div','The entire window moves to higher β. The peak and return counts stay fixed.')
      for(const [title,value] of [['Lower β',alt.beta_lower],['Upper β',alt.beta_upper],['Width',alt.width],['Shortest decimal β',alt.short_beta],['Near the middle · tolerates ±'+alt.center_radius,alt.center_beta]]) {
        add(block,'strong',title)
        add(block,'span',value.replace('+/-','±'))
      }
      add(block,'a','Why the control change matters').href='../chua-global/SCAN.html#how-much-must-i-retune'
    }
    const proof=host.querySelector('.w-window-proof')
    proof.textContent=row.full_box?'Proof and other controls':'Proof for this window'
    proof.href='../chua-'+(row.window_proof==='join'?'join/WIDTHS':row.window_proof+'/README')+'.html'
    host.querySelector('.w-use').onclick=()=>{
      input.value=row.short_beta
      search(true)
      input.scrollIntoView({block:'center'})
    }
    const query=new URL(location.href)
    query.searchParams.set('layer',id)
    query.hash='windows'
    host.querySelector('.w-window-share').href=query.href
    if(change) history.replaceState(null,'',query)
  }
  field.onchange=()=>show(true)
  show(false)
  search(false)
  if(['#windows','#scan'].includes(location.hash)) {
    const target=host.querySelector(location.hash)
    requestAnimationFrame(()=>target.scrollIntoView())
  }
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
    <p>All 538 records and three additional branches have certified endpoints at α = 9, m₀ = −8/7, m₁ = −5/7 and γ = 0. Each bracket encloses one number. Keep the other controls exact.</p>
    <label>Record <select name="layer"></select></label>
    <div class="w-limits" aria-live="polite"></div>
    <button class="w-use">Test the shortest decimal</button>
    <p><a class="w-window-share">Link to this interval</a> · <a class="w-window-proof">Proof</a></p>
  </div>
  <div class="w-card">
    <strong id="scan">Which cycles attract at this β?</strong>
    <p>Test 514 distinct windows from the atlas and three additional windows on the classical scan. The settings below give four, three and two known cycles respectively.</p>
    <div class="w-choices"><button data-probe="K38">K38 inside S08_CR</button><button data-probe="K21">K21 inside S08</button><button data-probe="K61">K61 inside S11 (K5)</button></div>
    <label>Exact β <textarea rows="2" name="beta" maxlength="420" inputmode="decimal" spellcheck="false"></textarea></label>
    <div class="w-matches" role="status"></div>
    <small>Additional cycles may exist outside the sample. This checks local attraction. The initial state determines which orbit you observe.</small>
    <p><a class="w-probe-share">Share this setting</a> · <a href="../chua-global/SCAN.html">Read the scan proof</a></p>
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

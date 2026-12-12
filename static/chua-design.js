// Keep the user threshold and all center digits in base 10.
function positive(s) {
  const match = /^(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,4}))?$/i.exec(s)
  if (!match) throw Error('Use a positive decimal tolerance such as 1e-8.')
  const whole = match[1] || '', fraction = match[2] || match[3] || ''
  const digits = (whole+fraction).replace(/^0+/, '')
  if (!digits) throw Error('Use a positive tolerance or leave the field empty.')
  return [digits.length-fraction.length+Number(match[4] || 0), digits.replace(/0+$/, '')]
}

export function compare(a,b) {
  if (!a || !b) return Number(!!a)-Number(!!b)
  const [x,m]=positive(a), [y,n]=positive(b)
  return x-y || (m>n ? 1 : m<n ? -1 : 0)
}

export function invert(r) {
  if (r.symmetric) return r
  const neg=s=>s.startsWith('-')?s.slice(1):'-'+s
  const knot=!r.knot || r.knot.includes(' # ') ? r.knot :
    r.knot.replace(/,(-?\d+)\)/,(_,n)=>','+neg(n)+')')
  return {...r,knot,x:-r.x,y:neg(r.y),z:neg(r.z),inverted:true}
}

export function search(rows,p) {
  const tol=(p.tol || '').trim()
  if (tol) positive(tol)
  for (const k of ['peaks','returns']) {
    if (p[k] && !/^\d+$/.test(p[k])) throw Error('Enter whole numbers for peaks and returns.')
  }
  const metric=p.order || 'radius'
  const out=[]
  for (let r of rows) {
    if (p.record && r.id!==p.record.trim().toUpperCase()) continue
    if ((p.box && !r.full_box) || (p.binary && !r.binary64_inside) || (p.window && !r.window) || (p.peaks && Number(p.peaks)!==r.peaks) || (p.returns && Number(p.returns)!==r.returns) ||
        (p.sym && p.sym!==String(r.symmetric)) || (p.proof && r.topology!=='certified') ||
        (p.source==='pair' ? r.id!=='P75' && r.id!=='K75' : (p.source && p.source!==r.source)) || (tol && compare(r[p.mode || 'radius'],tol)<0)) continue
    if (p.knot && r.knot!==p.knot) {
      r=invert(r)
      if (r.knot!==p.knot) continue
    }
    out.push(r)
  }
  return out.sort((a,b)=>compare(b[metric],a[metric]) || compare(b.beta_radius,a.beta_radius)
    || (a.id>b.id?1:-1))
}

function start(host,rows) {
  host.innerHTML=`
    <div class="d-search">
      <div class="d-examples"><strong>Try a question</strong>
        <button data-demo="75">Why 75 peaks?</button><button data-demo="55">Two knots, 55 peaks</button>
        <button data-demo="25">A resilient T(2,5)</button><button data-demo="0">All records</button>
      </div>
      <form id="d-form">
        <label>Record ID<input name="record" maxlength="48" placeholder="e.g. K38" spellcheck="false"></label>
        <label>Peaks of x<input name="peaks" inputmode="numeric" placeholder="Any" maxlength="6"></label>
        <label>Upward returns<input name="returns" inputmode="numeric" placeholder="Any" maxlength="6"></label>
        <label>Knot type<select name="knot"><option value="">Any or unknown</option></select></label>
        <label>Central symmetry<select name="sym"><option value="">Either</option><option value="true">Symmetric</option><option value="false">Asymmetric</option></select></label>
        <label>Data source<select name="source"><option value="">All records</option><option value="pair">P75 vs K75</option><option value="card">Illustrated</option><option value="word">Word predictions</option><option value="peak">Peak search</option></select></label>
        <label>Allow errors in<select name="mode"><option value="radius">α, β, m₀ and m₁</option><option value="beta_radius">β alone</option></select></label>
        <label>Required ± error<input name="tol" type="text" maxlength="64" placeholder="e.g. 1e-8" spellcheck="false"></label>
        <label>Rank by<select name="order"><option value="radius">Joint tolerance</option><option value="beta_radius">β tolerance</option><option value="width_floor">Verified width</option></select></label>
        <label class="d-check"><input type="checkbox" name="box"> One β window for every control triple</label>
        <label class="d-check"><input type="checkbox" name="binary"> At least one binary64 β fits</label>
        <label class="d-check"><input type="checkbox" name="proof"> Require a certified knot diagram with a name</label>
      </form>
      <div class="d-fine">Absolute errors, γ fixed at 0. Tolerances are certified lower bounds. Records from different studies can describe the same cycle.</div>
    </div>
    <div class="d-count" role="status"></div>
    <div class="d-contrast" hidden><div><strong>How wide is the stable interval in β?</strong><br>Each step to the right multiplies the width by ten billion.</div>
       <div class="d-scale" role="img" aria-label="On a logarithmic scale K75 has width 6.57 times 10 to the power minus 59, P75 has width 4.395 times 10 to the power minus 9.">
       <span style="left:3%">K75</span><span style="right:11%">P75</span>
       <div class="d-track"></div>
       <div class="d-ticks"><span>10⁻⁶⁰</span><span>10⁻⁵⁰</span><span>10⁻⁴⁰</span><span>10⁻³⁰</span><span>10⁻²⁰</span><span>10⁻¹⁰</span><span>1</span></div></div>
       <a href="../chua-contrast/README.html">Why the P75 window is 6.69 × 10⁴⁹ times wider</a></div>
    <div class="d-list"></div><button id="d-more" hidden>Show more</button>`
  const $=s=>host.querySelector(s)
  const form=$('form'), field=k=>form.elements.namedItem(k)
  const knots=new Set(rows.flatMap(r=>[r.knot,invert(r).knot]).filter(Boolean))
  for (const knot of [...knots].sort()) field('knot').add(new Option(knot,knot))
  const examples={
    75:{peaks:'75',order:'width_floor',source:'pair'}, 55:{peaks:'55',returns:'11',proof:'on'},
    25:{peaks:'25',knot:'T(2,5)',tol:'1e-8',proof:'on'},0:{}
  }
  const url = new URL(location.href)
  const list=$('.d-list')
  const sources={card:'Illustrated orbit',word:'Critical word',peak:'Peak search'}
  function node(parent,tag,text,cls='') {
    const n=document.createElement(tag)
    n.textContent=text
    n.className=cls
    parent.append(n)
    return n
  }
  function card(r) {
    const item=node(list,'div','','d-card')
    const topline=node(item,'div','','d-id')
    node(topline,'strong',r.id+(r.inverted?' · inverted':''))
    node(topline,'span',sources[r.source])
    const label=r.topology==='nontrivial' ? 'Nontrivial knot · determinant '+r.determinant : r.knot ? r.knot+(r.topology==='certified'?' · certified':' · numerical diagram') : 'Knot unclassified'
    node(item,'div',r.peaks+' peaks · '+r.returns+' upward returns · '+(r.symmetric?'symmetric':'asymmetric'))
    node(item,'div',label,'d-knot')
    const stats=node(item,'div','','d-stats')
    for (const [title,value] of [
      ['Joint tolerance',r.radius?'±'+r.radius:'Unavailable'],
      ['β alone','±'+r.beta_radius],
      [r.window?'Enclosed width¹':'Estimated width',r.window?Number(r.window.split(' ')[0].slice(1)).toExponential(4):Number(r.estimate).toExponential(4)],
      ['Period ≈', Number(r.period).toFixed(5)]
    ]) {
      const col=node(stats,'div','')
      node(col,'small',title)
      node(col,'strong',value)
    }
    node(item,'div','Rounding β alone to '+r.beta_places+' decimal places is sufficient.'+(r.joint_places?' For all four settings, use '+r.joint_places+' decimal places each.':''),'d-fine')
    if (r.binary64_inside===false) node(item,'div','No 64-bit floating-point β fits inside this window.','d-fine')
    node(item,'code','β = '+r.rounded_beta,'d-setting')
    node(item,'div','Rounded setting with the other parameters exact.','d-fine')
    const detail=node(item,'details','')
    node(detail,'summary','Full β, initial state and evidence')
    node(detail,'div','α = 9    m₀ = −8/7    m₁ = −5/7    γ = 0')
    for (const [label,value] of [['β',r.beta],['x',r.x],['y',r.y],['z',r.z]]) node(detail,'code',label+' = '+value)
    node(detail,'div','¹ Full β width '+r.window)
    node(detail,'div','A near-center setting permits ±'+r.center_radius+' drift in β with the other settings exact.')
    node(detail,'code','β = '+r.center_beta)
    node(detail,'div','Shortest decimal in this interval ('+r.min_places+' places)')
    node(detail,'code','β = '+r.short_beta)
    node(detail,'div','Use the exact decimal β. The state is a numerical seed at an outward switch. Reconstruct the orbit before testing a narrow window.','d-fine')
    const links=node(item,'div','','d-links')
    const link=(text,url)=>{node(links,'a',text).href=url}
    if (r.source==='card' && !r.inverted) link('Explore '+r.id,'../../?orbit='+r.id+'&shift=0#explore')
    if (r.id==='K75') link('Fox colouring','../../research/chua_layer_atlas/FOX75.html')
    link(r.inverted?'Reflect the source diagram':'Diagram signature','../chua-peak-knots/README.html?k='+r.id+(r.inverted?'&mirror=1':'')+'#peak-knots')
    link('Knot proof','../chua-'+(r.diagram_sha256?'peak-knots':'extended-knots')+'/README.html')
    if (r.radius) link('Tolerance proof','../chua-robust/README.html')
    if (r.id==='P75' || r.id==='K75') link('What happens next?','../chua-contrast/README.html#what-is-born-at-the-lower-endpoint')
    link('Compare layers','../chua-global/README.html?a='+r.id+'&b='+r.id+'#global')
    link('Window endpoints','../chua-global-width/README.html?layer='+r.id+'#windows')
    if (!r.radius) link('Source','../chua-'+(r.source==='word'?'word-prediction':'peak-search')+'/README.html')
    const save=node(links,'button','Save JSON')
    save.onclick=()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([JSON.stringify({alpha:9,m0:'-8/7',m1:'-5/7',gamma:0,...r},null,2)],{type:'application/json'}))
      a.download=r.id+(r.inverted?'-inverted':'')+'.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
  }
  let matches,shown
  function page() {
    for (const r of matches.slice(shown,shown+8)) card(r)
    shown+=8
    $('#d-more').hidden=shown>=matches.length
  }
  function render(change=true) {
    const p=Object.fromEntries(new FormData(form))
    if (change) {
      url.search=''
      for (const [key,val] of Object.entries(p)) if (val) url.searchParams.set(key,val)
      history.replaceState(null,'',url)
    }
    list.replaceChildren()
    $('.d-contrast').hidden=true
    $('#d-more').hidden=true
    const status=$('.d-count')
    try {
      matches=search(rows,p)
      $('.d-contrast').hidden=p.source!=='pair' || matches.length!==2
      shown=0
      status.textContent=matches.length ? matches.length+' matching record'+(matches.length===1?'':'s')+' of '+rows.length :
        'No indexed record meets these conditions. This does not exclude other orbits.'
      if(Number(p.peaks)>=20 && Number(p.peaks)%5===0 && Number(p.peaks)<=5e9) {
        const more=node(status,'div','','d-fine')
        node(more,'a','Choose the torus knot with '+p.peaks+' peaks').href='../chua-torus/README.html?N='+(Number(p.peaks)/5)+'#torus'
      }
      if(Number(p.peaks)>=135 && Number(p.peaks)%5===0) {
        const n=Number(p.peaks)/5
        const period=n%2&&n>=55?n:2*n
        const more=node(status,'div','','d-fine')
        node(more,'a','Check the single-excursion family at '+p.peaks+' peaks').href='../chua-global-width/README.html?p='+period+'#global-width'
      }
      page()
    } catch (e) {status.textContent=e.message}
  }
  function preset(values,change=true) {
    form.reset()
    for (const [key,val] of Object.entries(values)) {
      const f=field(key)
      if (!f) continue
      if (f.type==='checkbox') f.checked=val==='on'
      else if (f.tagName!=='SELECT' || [...f.options].some(o=>o.value===val)) f.value=val
    }
    render(change)
  }
  $('#d-more').onclick=page
  form.oninput=e=>{
    if (field('source').value==='pair' && e.target!==field('source')) field('source').value=''
    render()
  }
  form.onsubmit=e=>e.preventDefault()
  for (const b of host.querySelectorAll('[data-demo]')) b.onclick=()=>preset(examples[b.dataset.demo])
  const query=Object.fromEntries(url.searchParams)
  if (query.order==='estimate') query.order='width_floor'
  preset(Object.keys(query).some(k=>k==='window'||field(k))?query:examples[75],false)
}
if (typeof document!=='undefined') start(document.getElementById('design'),JSON.parse(document.getElementById('design-data').textContent))

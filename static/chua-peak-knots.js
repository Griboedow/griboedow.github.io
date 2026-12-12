// The SVG is a locator. The values and the diagram signature stay in the
// original decimal and text formats throughout export and comparison.
export function position(id,det,top) {
  const count=Number(id.slice(1))
  const value=Number(det)
  if(!/^K\d+$/.test(id)||count<3||count>201||!Number.isFinite(value)||value<1||value>10**top) throw Error('Bad witness')
  return [44+558*(count-3)/198,241-215*Math.log10(value)/top]
}

export function mirrorName(name) {
  // All connected sums in the atlas pair a knot with its mirror.
  return name.includes(' # ')? name : name.replace(/,(-?\d+)\)/,(_,n)=>','+(-Number(n))+')')
}

function start(host,data) {
  host.innerHTML=`<h2>Find the knot of a Chua orbit</h2>
    <p>Choose any of the 541 records, or tap a dot for one of the 115 peak examples. Height shows the knot determinant on a log scale. Different knots can have the same determinant.</p>
    <div class="pk-choices"><label>Orbit ID <select name="witness"></select></label>
    <button data-k="K8">K8 · torus knot T(2,5)</button><button data-k="K9">K9 · determinant 1</button><button data-k="K75">75 peaks</button><button data-k="K201">201 peaks</button></div>
    <svg viewBox="0 0 628 282" role="img" aria-label="Knot determinant versus voltage maxima for 115 verified orbits"></svg>
    <label class="pk-invert"><input type="checkbox" name="invert"> Show the centrally inverted orbit</label>
    <div class="pk-detail" aria-live="polite"></div>
    <details><summary>Reconstruct this knot in Regina</summary>
      <p>Save the source diagram signature as plain text and run the code below with the Python bindings of Regina. The signature encodes a diagram. Distinct diagrams can describe the same knot.</p>
      <pre><code>from pathlib import Path
import regina
s = Path('knot.txt').read_text().strip()
link = regina.Link.fromSig(s)<span class="pk-reflect"></span>
print(link.countComponents(), link.size())</code></pre>
      <button class="pk-download">Save knot.txt</button>
    </details>
    <p class="pk-links"></p>`
  const chart=host.querySelector('svg')
  const field=host.querySelector('select')
  const detail=host.querySelector('.pk-detail')
  const mirror=host.querySelector('[name=invert]')
  const all=Object.keys(data).sort(new Intl.Collator('en',{numeric:true}).compare)
  for(const id of all) field.append(new Option(id,id))
  const ids=all.filter(id=>/^K[0-9]+$/.test(id))
  function svg(tag,attrs,label) {
    const n=document.createElementNS(chart.namespaceURI,tag)
    for(const [key,value] of Object.entries(attrs)) n.setAttribute(key,value)
    if(label) n.textContent=label
    chart.append(n)
    return n
  }
  const ceiling=Math.max(...ids.map(id=>Math.log10(Number(data[id].determinant))))
  const top=Math.max(2,Math.ceil(ceiling/2)*2)
  for(let i=0;i<=top;i+=Math.max(1,Math.ceil(top/5))) {
    const y=241-i*215/top
    svg('line',{x1:42,y1:y,x2:608,y2:y,stroke:'#cfddd8'})
    svg('text',{x:35,y:y+5,'text-anchor':'end'},i===0?'1':'10'+String(i).replace(/./g,k=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(k)]))
  }
  for(const n of [3,50,100,150,201]) {
    const x=position('K'+n,1,top)[0]
    svg('text',{x,y:261,'text-anchor':'middle'},String(n))
  }
  svg('text',{x:320,y:280,'text-anchor':'middle'},'Voltage maxima per period')
  const dots=new Map()
  for(const id of ids) {
    const d=data[id]
    const [cx,cy]=position(id,d.determinant,top)
    const dot=svg('circle',{cx,cy,r:4,fill:'#147870','fill-opacity':.78})
    const t=document.createElementNS(chart.namespaceURI,'title')
    t.textContent=id+' · determinant '+d.determinant
    dot.append(t)
    dots.set(id,dot)
  }
  const focus=svg('circle',{r:8,stroke:'#8a4200','stroke-width':2,fill:'#ffbf52','pointer-events':'none'})
  const label=svg('text',{'font-weight':'bold','pointer-events':'none'})
  chart.onclick=e=>{
    const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(chart.getScreenCTM().inverse())
    let best=17,target=null
    for(const [id,dot] of dots) {
      const r=Math.hypot(dot.cx.baseVal.value-point.x,dot.cy.baseVal.value-point.y)
      if(r<best) { best=r;target=id }
    }
    if(target) select(target,true)
  }
  function select(id,change) {
    field.value=id
    const d=data[id]
    const reflected=mirror.checked
    host.querySelector('.pk-reflect').textContent=reflected?'\nlink.reflect()':''
    const visible=dots.has(id)
    for(const n of [focus,label]) n.setAttribute('visibility',visible?'visible':'hidden')
    if(visible) {
      const [cx,cy]=position(id,d.determinant,top)
      focus.setAttribute('cx',cx)
      focus.setAttribute('cy',cy)
      label.setAttribute('x',cx>540?cx-12:cx+12)
      label.setAttribute('y',cy-9)
      label.setAttribute('text-anchor',cx>540?'end':'start')
      label.textContent=id
    }
    const url=new URL(location.href)
    url.searchParams.set('k',id)
    if(reflected) url.searchParams.set('mirror','1')
    else url.searchParams.delete('mirror')
    url.hash='peak-knots'
    if(change) history.replaceState(null,'',url)
    detail.replaceChildren()
    const title=document.createElement('strong')
    const name=reflected?mirrorName(d.knot):d.knot
    title.textContent=id+(reflected?' · inverted':'')+' · '+(name==='nontrivial'?'Nontrivial knot, exact diagram available':name)
    const p=document.createElement('p')
    p.textContent='Determinant '+d.determinant+' · '+(d.crossings===null?'Unknot inherited from the parent at symmetry breaking.':d.crossings+' crossings in the original projection. The saved diagram may be simplified.')
    const coeff=document.createElement('p')
    const c=reflected?-d.jones:d.jones
    coeff.textContent='Jones coefficient c₃ = '+c+'. '+(c===0?'This knot agrees with its mirror by a separate symmetry proof.':'The mirror has c₃ = '+(-c)+', so the two are distinct.')
    const a=document.createElement('p')
    a.textContent='Odd part of |Δ(2)| = '+d.alexander
    const count=document.createElement('p')
    const matches=Object.keys(data).filter(key=>data[key].alexander===d.alexander&&data[key].jones===c)
    count.textContent=matches.length===0?'This mirror occurs only after inversion.':matches.length===1?'Only '+matches[0]+' has this knot among the 541 selected orbits.':matches.length+' of the 541 selected orbits share this knot.'
    detail.append(title,p,a,coeff,count)
    const links=host.querySelector('.pk-links')
    links.replaceChildren()
    for(const [text,href] of [['β and width','../chua-global-width/README.html?layer='+id+'#windows'],['Orbit data','../chua-design/README.html?record='+id+'#design'],['Share this witness',url.href]]) {
      if(text==='Orbit data' && d.crossings===null) continue
      const a=document.createElement('a')
      a.href=href
      a.textContent=text
      links.append(a)
    }
    host.querySelector('.pk-download').onclick=()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([d.signature+'\n'],{type:'text/plain'}))
      a.download='knot.txt'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
  }
  mirror.checked=new URLSearchParams(location.search).get('mirror')==='1'
  mirror.onchange=()=>select(field.value,true)
  field.onchange=()=>select(field.value,true)
  for(const btn of host.querySelectorAll('button[data-k]')) btn.onclick=()=>select(btn.dataset.k,true)
  const k=new URLSearchParams(location.search).get('k')
  select(Object.hasOwn(data,k)?k:'K75',false)
}
if(typeof document!=='undefined') {
  const host=document.getElementById('peak-knots')
  if(host) start(host,JSON.parse(document.getElementById('peak-knots-data').textContent))
}

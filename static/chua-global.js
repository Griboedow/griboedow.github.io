// Canonical linking words are cyclic. Inversion exchanges the obstacles while
// preserving time direction, and mirrors the Jones polynomial.
function invertWord(input) {
  const opposite = {L:'R', R:'L', l:'r', r:'l'}
  const swapped = input.replace(/[LRlr]/g, c => opposite[c])
  let word = swapped
  for (let i=1; i<swapped.length; i++) {
    const rotation = swapped.slice(i) + swapped.slice(0,i)
    if (rotation < word) word = rotation
  }
  return word
}

export function invert(row) {
  const word = invertWord(row.word)
  const coefficients = row.coefficients?.length ?
    row.coefficients.slice().reverse().map(([k,v]) => [-k || 0, v]) : null
  const out = {...row, word, left:row.right, right:row.left, coefficients}
  if (typeof row.outward==='string') out.outward=invertWord(row.outward)
  if (row.knot&&!row.knot.includes(' # ')) out.knot=row.knot.replace(/,(-?\d+)\)/,(_,n)=>','+(-Number(n))+')')
  if (row.cubic!=null) out.cubic=-row.cubic||0
  if (row.mixed) out.mixed=row.mixed.slice().reverse()
  return out
}

// These two numbers separate the 195 knot types in this finite census.
// Only compare members of that census here.
export function compareKnots(a,b) {
  if(!a.alexander || !b.alexander || a.cubic==null || b.cubic==null) return null
  if(a.alexander!==b.alexander) return 'Different knots even up to reflection.'
  if(a.cubic===b.cubic) return 'Same knot type.'
  if(a.cubic===-b.cubic) return 'Distinct knots related by reflection.'
  return 'Different knots even up to reflection.'
}

export function mismatch(a,b) {
  if (a.symmetric !== b.symmetric) return 'symmetry'
  if (a.left !== b.left || a.right !== b.right) return 'linking'
  if (a.word !== b.word) return 'word'
  if (a.J!=null && b.J!=null && a.J!==b.J) return 'J'
  if (a.outward!=null && b.outward!=null && a.outward!==b.outward) return 'outward'
  if (a.coefficients?.length && b.coefficients?.length &&
      JSON.stringify(a.coefficients) !== JSON.stringify(b.coefficients)) return 'Jones'
  if (a.mixed && b.mixed && JSON.stringify(a.mixed)!==JSON.stringify(b.mixed)) return 'mixed'
  if (a.ratio!=null && b.ratio!=null && a.ratio!==b.ratio) return 'ratio'
  if (a.excludes?.includes(b.id) || b.excludes?.includes(a.id)) return 'barrier'
  return null
}

export function compare({words,aliases=[],paths=[]},a,b,mirror=true) {
  if (!Object.hasOwn(words,a) || !Object.hasOwn(words,b)) throw Error('Unknown record ID.')
  const direct = mismatch(words[a],words[b])
  const inverted = mirror ? mismatch(words[a],invert(words[b])) : null
  const alias = aliases.find(r => (r.card===a && r.word===b) || (r.card===b && r.word===a))
  const path = paths.find(r => (r.a===a && r.b===b) || (r.a===b && r.b===a))
  let result = direct && (!mirror || inverted) ? 'separate' : 'undecided'
  if (a===b) result = 'identical record'
  else if (alias?.sign===1) result = 'same cycle'
  else if (alias?.sign===-1 && mirror) result = 'same up to inversion'
  else if (path?.sign===1) result = 'connected'
  else if (path?.sign===-1 && mirror) result = 'connected after inversion'
  return {result,direct,inverted,alias,path}
}

function power(n) {
  return String(n).replace(/./g, c => c==='-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)])
}

export function polynomial(terms) {
  if (!terms?.length) return 'Unavailable'
  return terms.map(([k,v],i) => {
    const sign = i ? (v<0 ? ' − ' : ' + ') : (v<0 ? '−' : '')
    const factor = Math.abs(v)===1 && k ? '' : Math.abs(v)
    return sign + factor + (k ? 'x' + (k===1 ? '' : power(k)) : '')
  }).join('')
}

export function shortWord(word) {
  return (word.match(/([LRlr])\1*/g) || []).map(run =>
    run[0] + (run.length>1 ? power(run.length) : '')).join(' ') || 'Empty word'
}

const reasons = {
  symmetry:'One cycle is centrally symmetric and the other is asymmetric.',
  linking:'The two cycles have different left or right linking numbers.',
  word:'The linking numbers agree, but the turns occur in a different cyclic order.',
  J:'The counts of outward crossings through the outer equilibrium planes differ.',
  outward:'The outward crossings occur in a different cyclic order.',
  Jones:'Different Jones polynomials distinguish the two knots.',
  mixed:'The crossing counts with the opposite orbit differ.',
  ratio:'The color equations on the lifted diagrams give different residues.',
  barrier:'A certified boundary of non-attracting orbits blocks a path between these settings.'
}

function explain({result,direct,inverted,alias},mirror) {
  if (result==='identical record') return 'Both fields select the same catalogue entry.'
  if (result==='same cycle') return 'Both records use the same verified orbit at the same β.'
  if (result==='same up to inversion') return 'The records select opposite members of one verified inversion pair at the same β.'
  if (result==='connected') return 'A verified path of attracting cycles joins these two distinct values of β.'
  if (result==='connected after inversion') return 'A verified path joins the first cycle to the opposite of the second at a different β.'
  if (result==='separate') {
    if (!mirror) return reasons[direct]
    if (direct===inverted) return reasons[direct] + ' This also holds after inversion.'
    return reasons[direct] + ' After inversion, ' + reasons[inverted][0].toLowerCase() + reasons[inverted].slice(1)
  }
  if (alias?.sign===-1) return 'The selected cycles are distinct inversion partners at one β. The tests leave their connection open.'
  const which = direct && mirror ? 'The inverted comparison' : 'The direct comparison'
  return which + ' finds no obstruction. Agreement of the available invariants does not prove a connection.'
}

function node(parent,tag,text,cls='') {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = cls
  parent.append(el)
  return el
}

function drawWord(parent,label,row) {
  const item = node(parent,'div','','g-cycle')
  const head = node(item,'div','','g-line')
  node(head,'strong',label)
  node(head,'span',row.symmetric ? 'Symmetric' : 'Asymmetric','g-sym')
  node(head,'span','L '+row.left,'g-l')
  node(head,'span','R '+row.right,'g-r')
  if (row.word) {
    const ribbon = node(item,'div','','g-ribbon')
    ribbon.setAttribute('aria-hidden','true')
    for (const letter of row.word) node(ribbon,'span','','g-'+letter.toLowerCase())
  }
  const text=node(item,'div',shortWord(row.word),'g-word')
  text.title='Cyclic linking word'
  if (row.J!=null || row.outward!=null) {
    const crossing=node(item,'div','','g-jones')
    crossing.title='Crossings outwards through planes x = ±(1 − h₀/h₁)'
    node(crossing,'span','Outward crossings'+(row.J!=null ? ' · J = '+row.J : ''))
    if (row.outward!=null) node(crossing,'span',row.outward===row.word ? 'Same order as above' : shortWord(row.outward))
  }
  if(row.knot||row.determinant) {
    const knot=node(item,'div','','g-jones')
    node(knot,'span','Knot')
    node(knot,'span',row.knot||'Nontrivial · determinant '+row.determinant)
  }
  const jones = node(item,'div','','g-jones')
  node(jones,'span',row.coefficients?.length?'Jones polynomial':'Jones coefficient c₃')
  node(jones,'span',row.coefficients?.length?polynomial(row.coefficients):String(row.cubic))
  if (row.ratio!=null) {
    const test=node(item,'div','','g-jones')
    node(test,'span','Lifted determinant ratio')
    node(test,'span',String(row.ratio))
  }
}

export function pairURL(href,a,b,mirror) {
  const url = new URL(href)
  url.searchParams.set('a',a)
  url.searchParams.set('b',b)
  if (mirror) url.searchParams.delete('mirror')
  else url.searchParams.set('mirror','0')
  url.hash='global'
  return url
}

export function crossingBounds(input,words) {
  const pattern=input.toUpperCase().replace(/\s/g,'')
  if(!/^[LR]+$/.test(pattern)) return null
  const J=pattern.length
  const reflected=pattern.replace(/[LR]/g, c=>c==='L'?'R':'L')
  const candidates=Object.keys(words).filter(id=>{
    const row=words[id]
    if(row.J!==J) return false
    const doubled=row.outward.repeat(2)
    return doubled.includes(pattern) || doubled.includes(reflected)
  })
  const symmetric=J%2===0 && pattern.slice(0,J/2)===reflected.slice(J/2)
  return {J,period:59*J,peaks:Math.floor((63*J-1)/2),switches:2*J,symmetric,candidates}
}

// In a mixed word the first visit can carry five marks, the last
// carries one, and every intervening visit carries at most four.
export function minSwitches(word) {
  const change=Array.from(word).findIndex((c,i)=>c!==word[(i+word.length-1)%word.length])
  const rotated=word.slice(change)+word.slice(0,change)
  if (word.length<3) return null
  if (change===-1) return 2*Math.max(2,Math.ceil(word.length/4))
  const runs=rotated.match(/L+|R+/g)
  if (runs.some(run=>run.length<2)) return null
  return 2*runs.reduce((sum,run)=>sum+Math.max(2,Math.ceil((run.length+2)/4)),0)
}

// Return an explicit witness, including disagreements with zero entries.
export function mixedWitness(a,b) {
  for (let t=0;t<2;t++) {
    const left=new Map(a.mixed[t].map(([i,j,c])=>[i+','+j,c]))
    const right=new Map(b.mixed[t].map(([i,j,c])=>[i+','+j,c]))
    for (const key of new Set([...left.keys(),...right.keys()])) {
      const x=left.get(key)??0,y=right.get(key)??0
      if (x!==y) return {key,x,y,side:t?'below':'above'}
    }
  }
  return null
}

function customPattern(host,words) {
  const field=host.querySelector('[name="crossings"]'), result=host.querySelector('.g-bound')
  function display() {
    result.replaceChildren()
    const info=crossingBounds(field.value,words)
    if(!info) {
      result.textContent='Use only L, R and spaces. Enter the sequence for a full least period.'
      return
    }
    const {J,period,peaks,switches,symmetric,candidates}=info
    const lower=minSwitches(field.value.toUpperCase().replace(/\s/g,''))
    if(lower===null) {
      node(result,'strong','Impossible for a strictly attracting cycle in this box. '+(J<3?
        'At least three outward crossings are required.':'Every cyclic run in a two-sided word must have at least two letters.'))
      node(result,'a',' See the proof.').href='../chua-stopping/README.html'
      return
    }
    node(result,'strong','J = '+J+' · Period below '+period)
    const range=lower===switches?'exactly '+switches:lower+' to '+switches
    node(result,'div',J+' to '+peaks+' peaks and '+range+' switches anywhere on the layer.')
    if(lower===switches) node(result,'div','Every exterior visit has exactly one mark. Diode grazing is impossible on the whole layer.')
    else node(result,'div','At most '+(J-lower/2)+' grazings and '+(2*J)+' total diode contacts.')
    if(!symmetric) node(result,'div','The second half cannot be the inversion of the first. Central symmetry is ruled out.')
    node(result,'div',candidates.length+' records match the cyclic sequence, including inverse partners. Matching does not establish a connection.','g-note')
    const links=node(result,'div','','g-links')
    for(const id of candidates) node(links,'a',id).href=pairURL(location.href,id,id,true).href
  }
  field.oninput=display
  display()
}

function start(host,data) {
  const {words,aliases=[]} = data
  const ids = Object.keys(words).sort(new Intl.Collator('en',{numeric:true}).compare)
  host.innerHTML = `
    <div class="g-choose">
      <div class="g-line"><strong>Compare two cycles</strong><span class="g-count"></span></div>
      <div class="g-examples" aria-label="Example pairs"></div>
      <datalist id="global-options"></datalist>
      <div class="g-fields">
        <label>First record<input name="a" list="global-options" type="search" spellcheck="false" maxlength="40" autocomplete="off"></label>
        <button class="g-swap" aria-label="Swap records" title="Swap records">⇄</button>
        <label>Second record<input name="b" list="global-options" type="search" spellcheck="false" maxlength="40" autocomplete="off"></label>
      </div>
      <div class="g-line">
        <label class="g-mirror"><input name="mirror" type="checkbox"> Group inversion partners (X and −X)</label>
        <a class="g-link">Link to this pair</a>
      </div>
    </div>
    <div class="g-output" role="status" aria-atomic="true"></div>
    <div class="g-proof"></div>
    <div class="g-note">The bands show the cyclic order of turns around the left and right reference curves. Superscripts count repetitions. J counts outward crossings through x = ±(1 − h₀/h₁). The diode switches are at x = ±1.</div>
    <details class="g-custom">
      <summary>Check a crossing sequence of your own</summary>
      <p>For one least period, write L when x drops below the negative equilibrium level and R when it rises above the positive one. On the classical scan these levels are −1.5 and +1.5.</p>
      <label>Outward crossings
        <input type="text" name="crossings" value="LLRR LLRR LLRR" spellcheck="false" autocomplete="off">
      </label>
      <div class="g-bound" aria-live="polite"></div>
      <small>Bounds assume a primitive strict sink in the atlas box. The sequence alone cannot prove existence.</small>
    </details>
    <div class="g-links">
      <a href="../chua-infinite-components/WORD.html">Voltage and linking</a><a href="../chua-separation/README.html">Pair tests</a>
      <a href="ITINERARY.html">Bounds on peaks, switches and grazings</a>
      <a href="../chua-global-width/README.html">Measure a window</a>
      <a href="../chua-design/README.html#design">Find settings</a>
    </div>`
  for(const [key,properties] of Object.entries(data.topology||{})) Object.assign(words[key],properties)
  customPattern(host,words)
  const $ = sel => host.querySelector(sel)
  const first = $('[name=a]'), second = $('[name=b]'), mirror = $('[name=mirror]')
  const proof = $('.g-proof'), status = $('.g-output'), link = $('.g-link')
  $('.g-count').textContent = ids.length+' records including three CR extensions'
  const options = $('datalist')
  for (const id of ids) options.append(new Option(id,id))
  const examples = [['K25','K29'],['A01','A04'],['A01','S08_CRLLLLLLLL'],['S08_CRLLLLLLL','S08_CRLLLLRRL'],['E09','E12'],['E06','K4'],['P75','K75'],['S08_CR','K38']]
  const alias = aliases.find(r => r.card==='A04') || aliases[0]
  if (alias) examples.push([alias.card,alias.word])
  for (const [a,b] of examples) {
    const btn = node($('.g-examples'),'button',a+' / '+(b===alias?.word ? 'alias' : b))
    btn.title = a+' and '+b
    btn.dataset.a = a
    btn.dataset.b = b
    btn.onclick = () => select(a,b)
  }

  const titles = {
    'identical record':'Same record', 'same cycle':'Same cycle',
    'same up to inversion':'Same up to inversion',
    connected:'Same component', 'connected after inversion':'Connected after inversion',
    separate:'Separate components', undecided:'Undecided'
  }
  function render(change=true) {
    const a=first.value.trim().toUpperCase(), b=second.value.trim().toUpperCase()
    const canInvert=mirror.checked
    for (const btn of host.querySelectorAll('.g-examples button')) {
      btn.setAttribute('aria-pressed',String(btn.dataset.a===a && btn.dataset.b===b))
    }
    proof.replaceChildren()
    status.replaceChildren()
    const validA=Object.hasOwn(words,a), validB=Object.hasOwn(words,b)
    first.setAttribute('aria-invalid',String(!validA))
    second.setAttribute('aria-invalid',String(!validB))
    link.hidden=!validA || !validB
    if (link.hidden) {
      status.dataset.outcome='pending'
      status.textContent='Enter two complete record IDs or choose an example above.'
      return
    }
    const url=pairURL(location.href,a,b,canInvert)
    link.href=url.href
    if (change) history.replaceState(null,'',url)
    const result=compare(data,a,b,canInvert)
    status.dataset.outcome=result.result
    node(status,'strong',titles[result.result])
    node(status,'div',explain(result,canInvert))
    const knotResult=compareKnots(words[a],words[b])
    if(knotResult) node(status,'div','Selected orbits · '+knotResult,'g-knots')
    node(status,'small','Scope · Primitive, strictly attracting cycles in the four-dimensional atlas box.')
    const tests=[
      [result.direct,words[b],'Direct'],
      [result.inverted,result.inverted ? invert(words[b]):null,'Inverted']
    ]
    for(const [reason,other,label] of tests) {
      if(reason!=='mixed') continue
      const {key,x,y,side}=mixedWitness(words[a],other)
      node(proof,'div',label+' · '+side+' the partner at arcs ('+key+') · '+x+' versus '+y,'g-witness')
    }
    const links={mixed:['Compare partner crossings','../chua-partner/README.html'],
      ratio:['Read the determinant proof','../chua-self/README.html'],
      barrier:['Check the isolating boundary','../chua-join/BARRIERS.html'],
      Jones:['Check the knot certificates','../chua-extended-knots/README.html']}
    for(const reason of new Set(tests.map(t=>t[0]))) {
      if(!links[reason]) continue
      const [text,href]=links[reason]
      node(proof,'a',text,'g-witness').href=href
    }
    if(result.path && result.result.startsWith('connected'))
      node(proof,'a','Check the path between the two β values','g-witness').href='../chua-join/README.html'
    const tagged=new Set()
    for(const id of new Set([a,b])) {
      const siblings=[...aliases.map(r=>({a:r.card,b:r.word,sign:r.sign})),...data.paths]
        .filter(r=>(r.a===id||r.b===id)&&(canInvert||r.sign===1))
        .map(r=>r.a===id?r.b:r.a)
      for(const other of siblings) {
        if([a,b].includes(other)) continue
        const more=node(proof,'div',id+' shares a component with ','g-family')
        node(more,'a',other).href=pairURL(location.href,id,other,canInvert).href
      }
      node(proof,'a','Knot diagram for '+id,'g-witness').href='../chua-peak-knots/README.html?k='+id+'#peak-knots'
      const chart=[id,...siblings].find(k=>data.windowIDs.includes(k))
      if(chart&&!tagged.has(chart)) {
        node(proof,'a','Verified β window for '+chart,'g-witness').href='../chua-global-width/README.html?layer='+chart+'#windows'
        tagged.add(chart)
      }
    }
    drawWord(proof,a,words[a])
    drawWord(proof,b,words[b])
    if (canInvert) {
      const transformed=invert(words[b])
      const more=node(proof,'details','')
      node(more,'summary','Check the inversion of '+b)
      node(more,'div','Inversion exchanges L and R, keeps time running forward, swaps the two partner tables and replaces x by 1/x in the Jones polynomial.','g-note')
      drawWord(more,b+' · inverted',transformed)
    }
    if (result.alias?.beta) {
      const shared=node(proof,'div','Shared β = '+result.alias.beta+' ','g-beta')
      node(shared,'a','Check the alias').href='ALIASES.html'
    }
  }
  function select(a,b,change=true) {
    first.value=a
    second.value=b
    render(change)
  }
  $('.g-swap').onclick=() => select(second.value,first.value)
  for (const control of [first,second,mirror]) control.oninput=() => render()
  const query=new URL(location.href).searchParams
  mirror.checked=query.get('mirror')!=='0'
  select(query.get('a') ?? 'K25',query.get('b') ?? 'K29',false)
}

if (typeof document!=='undefined') {
  const host=document.getElementById('global'), payload=document.getElementById('global-data')
  if (host && payload) start(host,JSON.parse(payload.textContent))
}

// The standard torus representative uses floating point only for drawing.
// Predictions keep certificate decimals as strings and round bounds outwards.
const LIMIT=1_000_000_000
const validN=n=>Number.isSafeInteger(n)&&n>=4&&n<=LIMIT
const inverseError='Choose p ≥ 2 and |q| = 2p − 1 or 2p + 1 in this family. Other knots can occur elsewhere in Chua’s circuit.'
const rangeError='Enter a whole number of upward returns from 4 to 1,000,000,000.'

export function indexForKnot(p,q) {
  const a=Math.min(Math.abs(p),Math.abs(q)),b=Math.max(Math.abs(p),Math.abs(q))
  if(!Number.isSafeInteger(p)||!Number.isSafeInteger(q)||a<2||Math.abs(b-2*a)!==1)
    throw Error(inverseError)
  const N=Math.max(2*a,b)
  if(!validN(N)) throw Error(rangeError)
  return {N,mirror:(p<0)===(q<0)}
}

export function indexForGenus(value) {
  const err='This genus has no match for N from 4 to 1,000,000,000 in this family.'
  if(!/^[0-9]{1,18}$/.test(value)) throw Error(err)
  const g=BigInt(value)
  let a=4,b=LIMIT
  while(a<=b) {
    const n=Math.floor((a+b)/2),z=BigInt(n-2)**2n/4n
    if(z===g) return n
    if(z<g) a=n+1
    else b=n-1
  }
  throw Error(err)
}

export function knotForIndex(N,mirror=false) {
  if(!validN(N)) throw Error(rangeError)
  const p=Math.floor(N/2),q=(mirror?1:-1)*(N%2?N:N-1)
  const crossings=BigInt(p-1)*BigInt(Math.abs(q))
  const genus=BigInt(p-1)*BigInt(Math.abs(q)-1)/2n
  return {N,p,q,mirror,peaks:5*N,switches:8*N,genus:String(genus),crossings:String(crossings)}
}

// Positive m × 10^e. e can be hundreds of millions in magnitude.
// Keep only significant digits so that exponentiation stays logarithmic.
function round(m,e,up,digits=52) {
  const d=Math.max(0,String(m).length-digits)
  const b=10n**BigInt(d)
  return [(m+(up?b-1n:0n))/b,e+d]
}

function fixed(s,places) {
  if(typeof s!=='string'||!/^\d+\.\d+$/.test(s)) throw Error('Invalid reference constant')
  const [whole,tail]=s.split('.')
  if(tail.length<places) throw Error('Incomplete reference constant')
  return BigInt(whole+tail.slice(0,places))
}

function outward([m,e],up) {
  const [a,b]=round(m,e,up,10)
  const s=String(a)
  return s[0]+'.'+s.slice(1)+'e'+(b+s.length-1)
}

function bound(N,lambda,up) {
  const times=([a,b],[c,d])=>round(a*c,b+d,up)
  // floor(λ_center 10^99), error < 8 × 10^-99. Invert opposite endpoint.
  const l=fixed(lambda,99)+(up?-8n:9n)
  let base=[(10n**155n+(up?l-1n:0n))/l,-56],power=[1n,0]
  for(let k=N-22;k>0;k=Math.floor(k/2)) {
    if(k%2) power=times(power,base)
    base=times(base,base)
  }
  return {
    distance:times([up?246638n:246604n,-13],power),
    width:outward(times([up?201031n:200970n,-18],times(power,power)),up)
  }
}

// Enclose β* ± displacement on a fixed grid. Never construct 10^N.
function betaLimit(beta,[m,e],odd,up) {
  const places=102
  const anchor=fixed(beta,places)+(up?6n:-5n)
  const shift=e+places
  const [offset]=shift>=0 ? [m*10n**BigInt(shift)] :
    round(m,e,odd!==up,String(m).length+Math.max(shift,-String(m).length))
  const s=String(odd?anchor-offset:anchor+offset)
  return s.slice(0,-places)+'.'+s.slice(-places)
}

export function predict(N,refs) {
  if(!validN(N)||N<47) throw Error('The uniform width theorem starts at N = 47.')
  const lo=bound(N,refs.lambda,false),hi=bound(N,refs.lambda,true),odd=N%2===1
  return {width:[lo.width,hi.width],side:odd?'below':'above',
    distance:[outward(lo.distance,false),outward(hi.distance,true)],
    beta_region:[betaLimit(refs.beta,odd?hi.distance:lo.distance,odd,false),
                 betaLimit(refs.beta,odd?lo.distance:hi.distance,odd,true)]}
}

// Exact decimal arithmetic for the multiplier target. Only mantissas grow.
function parts(s) {
  const [a,e='0']=s.split(/e/i)
  return [BigInt(a.replace('.','')),Number(e)-(a.split('.')[1]?.length||0)]
}

function plain(m,places) {
  const digits=String(m).padStart(places+1,'0')
  return places?(digits.slice(0,-places)+'.'+digits.slice(-places)).replace(/\.?0+$/,''):digits
}

function rateSetting(fold,width,n,d,places) {
  // β(-ρ) < center + error − C_lo (1+ρ)²/4, with the opposite
  // enclosure for β(+ρ). Both are sufficient, even when ρ is tiny.
  const [mid,err]=fold.slice(1,-1).split(' +/- ').map(parts)
  const digits=Math.max(-mid[1],-err[1],-width[0][1]+2*places+2,-width[1][1]+2*places+2)
  if(digits>4096) return null
  const scale=([m,e])=>m*10n**BigInt(digits+e)
  const left=scale(mid)+scale(err)-scale(width[0])*(d+n)**2n/(4n*d*d)
  const right=scale(mid)-scale(err)-scale(width[1])*(d-n)**2n/(4n*d*d)
  if(right-left<=4n) return null
  const center=(left+right)/2n
  const tolerance=outward([center-left-1n,-digits],false)
  return {beta:plain(center,digits),beta_radius:tolerance}
}

export function rateBounds(row,value='0.1') {
  if(!row.prediction||row.N<47) throw Error('The attraction theorem starts at N = 47.')
  const text=String(value).trim().replace(',','.').replace('−','-')
  const error='Enter a decimal ρ from 0.000000000001 up to, but excluding, 1.'
  if(text.length>40||!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d{1,2})?$/i.test(text)) throw Error(error)
  const [n,e]=parts(text)
  if(e>=0) throw Error(error)
  const d=10n**BigInt(-e)
  if(n>=d||n*10n**12n<d) throw Error(error)
  const full=row.prediction.width.map(parts)
  const width=full.map(([m,p],i)=>outward([m*n,p+e],i===1))
  const percent=[plain(n*99969n,3-e),n*100031n>=100000n*d?'100':plain(n*100031n,3-e)]
  const fold=row.window?.beta_upper
  const setting=fold?rateSetting(fold,full,n,d,-e):null
  return {radius_limit:plain(n,-e),percent,width,setting}
}

// Exact decimal arithmetic for the query and both parts of each Arb ball.
// The common grid grows to fit all digits of the input, without truncation.
export function identify(value,data) {
  const s=value.trim()
  if(s.length>4096||!/^[-+]?\d+(?:\.\d+)?(?:e[+-]?\d{1,3})?$/i.test(s))
    throw Error('Enter β as a decimal with a point, keeping all available digits.')
  const places=Math.max(256,s.length-Number(s.split(/e/i)[1]||0))
  function decimal(text) {
    const [digits,e='0']=text.split(/e/i)
    const shift=places+Number(e)-(digits.split('.')[1]?.length||0)
    return BigInt(digits.replace('.',''))*10n**BigInt(shift)
  }
  function ball(text) {
    const [a,r]=text.slice(1,-1).split(' +/- ').map(decimal)
    return [a-r,a+r]
  }
  const x=decimal(s),known=new Set()
  let candidate
  for(const row of [...data.windows,...data.extra]) {
    const {N}=row
    if(known.has(N)) continue // Prefer the tighter finite records at 47, 48.
    known.add(N)
    const [l,L]=ball(row.beta_lower),[u,U]=ball(row.beta_upper)
    if(L<x&&x<u) return {status:'strict',N}
    if(l<=x&&x<=U) candidate={status:'candidate',N,reason:'endpoint'}
  }
  // The maximum displacement decreases strictly on both parity subsequences.
  // Bound the entire infinite tail at once, including uncertainty in β*.
  const edge=(N,i)=>decimal(predict(N,data).beta_region[i])
  const inTail=N=>edge(N+1,0)<=x&&x<=edge(N,1)
  if(inTail(62)) {
    if(inTail(424)) return {status:'unresolved'}
    for(let N=62;N<424;N++) {
      if(known.has(N)) continue
      const [lo,hi]=predict(N,data).beta_region.map(decimal)
      if(x<lo||x>hi) continue
      if(candidate) return {status:'unresolved'}
      candidate={status:'candidate',N,reason:'location'}
    }
  }
  return candidate??{status:'outside'}
}

function negate(x) {
  return x.startsWith('-')?x.slice(1):'-'+x
}

export function launchForMember(row,mirror) {
  const {beta,y,z}=row
  const x=mirror&&row.x!==0?-row.x:row.x
  return {beta,x,y:mirror?negate(y):y,z:mirror?negate(z):z,
    yz_radius:row.state_radius??row.section_radius,approximate_period:row.period}
}

export function design(N,mirror,data) {
  const knot=knotForIndex(N,mirror)
  const row=data.windows.find(r=>r.N===N)??data.extra.find(r=>r.N===N)
  if(!row&&N<47) throw Error('Missing archived window')
  const result={...knot,torus:[knot.p,knot.q],symmetric:false,alpha:'9',m0:'-8/7',m1:'-5/7',gamma:'0'}
  if(row) {
    const {beta_lower,beta_upper,width,center_beta,center_radius,short_beta,min_places,binary64_inside,lower_sign,upper_sign}=row
    result.launch=launchForMember(row,mirror)
    result.window={beta_lower,beta_upper,width,center_beta,center_radius,short_beta,min_places,binary64_inside,lower_sign,upper_sign}
    if(N>61) Object.assign(result.window,{binary64_inside:false,lower_sign:-1,upper_sign:1})
  }
  if(N>=47) result.prediction=predict(N,data)
  result.note=row?'Hold β and x fixed at launch. Vary y and z independently within yz_radius. The center_beta tolerance applies separately.':'Outer location enclosure only. A setting inside this enclosure need not attract.'
  result.command='python research/chua_torus_width/design.py '+knot.p+' '+knot.q+' --solve'
  return result
}

// Positive longitude followed by the inward normal and height is right handed.
// Reflection of height therefore changes q to −q, matching the interval proof.
export function point(p,q,turns) {
  const t=2*Math.PI*turns,u=q*t/p
  const r=2-Math.cos(u)*.86
  return [r*Math.cos(t),r*Math.sin(t),.86*Math.sin(u)]
}

// Orthographic projection with a depth buffer. Each segment sweeps a ball.
// Maximize its front height along the segment at every covered pixel so that
// nearly edge-on arcs and crossings are resolved by depth, not draw order.
function render(canvas,knot,tilt,yaw,quick) {
  const {p,q}=knot
  const turns=knot.N>201?1:p
  const radius=turns===1?.1:Math.min(.185,.9/p)
  const W=quick?484:Math.min(1400,Math.max(780,Math.round(canvas.clientWidth*2.35)))
  const H=Math.round(W*.79)
  if(!canvas.getContext) return
  const ctx=canvas.getContext('2d')
  if(!ctx) return
  canvas.width=W
  canvas.height=H
  const image=ctx.createImageData(W,H),pix=image.data
  const depth=new Float32Array(W*H).fill(-Infinity)
  const sy=Math.sin(yaw),cy=Math.cos(yaw),st=Math.sin(tilt),ct=Math.cos(tilt)
  const steps=turns*(quick?100:180),points=[]
  let xmax=-Infinity,xmin=Infinity,ymax=-Infinity,ymin=Infinity
  for(let i=0;i<=steps;i++) {
    const [x,y,z]=point(p,q,i*turns/steps)
    const X=x*cy-y*sy,Y=x*sy+y*cy
    const a=-(Y*ct-z*st),b=Y*st+z*ct
    points.push([X,a,b])
    xmax=Math.max(xmax,X); xmin=Math.min(xmin,X)
    ymax=Math.max(ymax,a); ymin=Math.min(ymin,a)
  }
  const scale=.923*Math.min(W/(xmax-xmin+2*radius),H/(ymax-ymin+2*radius))
  const ox=W/2-(xmax+xmin)*scale/2,oy=H/2-(ymax+ymin)*scale/2
  const r=Math.max(1.05,radius*scale)
  for(let i=0;i<steps;i++) {
    const A=points[i],B=points[i+1]
    const x=A[0]*scale+ox,y=A[1]*scale+oy,z=A[2]*scale
    const dx=(B[0]-A[0])*scale,dy=(B[1]-A[1])*scale,dz=(B[2]-A[2])*scale
    const v2=dx*dx+dy*dy
    const slope=dz/Math.sqrt(Math.max(1e-14,v2*(v2+dz*dz)))
    const x0=Math.max(0,Math.floor(Math.min(x,x+dx)-r)),x1=Math.min(W-1,Math.ceil(Math.max(x,x+dx)+r))
    const y0=Math.max(0,Math.floor(Math.min(y,y+dy)-r)),y1=Math.min(H-1,Math.ceil(Math.max(y,y+dy)+r))
    const mix=.5-.5*Math.cos(2*Math.PI*i/steps)
    for(let j=y0;j<=y1;j++) for(let k=x0;k<=x1;k++) {
      const px=k-x,py=j-y
      const t0=v2>1e-12?(px*dx+py*dy)/v2:(dz>0?1:0)
      const h2=r*r-(px-t0*dx)**2-(py-t0*dy)**2
      if(h2<0) continue
      const t=Math.max(0,Math.min(1,t0+slope*Math.sqrt(h2)))
      const nx=(px-t*dx)/r,ny=(py-t*dy)/r
      const zz=1-nx*nx-ny*ny
      if(zz<0) continue
      const nz=Math.sqrt(zz)
      const h=z+t*dz+nz*r,a=j*W+k
      if(h<=depth[a]) continue
      depth[a]=h
      const light=Math.max(0,-.35*nx-.53*ny+.77*nz)
      const glint=68*Math.max(0,-.19*nx-.28*ny+.94*nz)**16
      const f=(.34+.67*light)*(.84+.068*h/scale)
      pix[4*a]=(59+190*mix)*f+glint
      pix[4*a+1]=(222-44*mix)*f+glint
      pix[4*a+2]=(215-133*mix)*f+glint
      pix[4*a+3]=255
    }
  }
  ctx.putImageData(image,0,0)
}

function attachScene(host) {
  const canvas=host.querySelector('canvas')
  let knot,yaw=.25,tilt=.66,drag,frame
  function redraw(quick=false) {
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>render(canvas,knot,tilt,yaw,quick))
  }
  function rotate(dx,dy,quick=false) {
    yaw+=dx
    tilt=Math.max(-1.54,Math.min(1.54,tilt+dy))
    redraw(quick)
  }
  canvas.onpointerdown=e=>{
    drag=e
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(drag?.pointerId!==e.pointerId) return
    rotate((e.clientX-drag.clientX)*.013,(e.clientY-drag.clientY)*.012,true)
    drag=e
  }
  canvas.onlostpointercapture=()=>{drag=null;redraw()}
  canvas.onkeydown=e=>{
    const d={ArrowLeft:[-.22,0],ArrowRight:[.22,0],ArrowUp:[0,-.17],ArrowDown:[0,.17]}[e.key]
    if(d){e.preventDefault();rotate(...d)}
  }
  host.querySelector('.tk-reset').onclick=()=>{yaw=.25;tilt=.66;redraw()}
  host.querySelector('.tk-top').onclick=()=>{yaw=.1;tilt=0;redraw()}
  return row=>{
    knot=row
    canvas.setAttribute('aria-label',(row.N>201?'First longitudinal turn of ':'Standard representative of ')+
      'T('+row.p+', '+row.q+'). Drag or use arrow keys to rotate.')
    redraw()
  }
}

function add(parent,tag,text,cls='') {
  const el=document.createElement(tag)
  el.textContent=text
  if(cls) el.className=cls
  parent.append(el)
  return el
}

function line(parent,name,value) {
  const div=add(parent,'div','','tk-line')
  add(div,'span',name)
  add(div,'code',String(value).replace('+/-','±'))
}

function copyButton(parent,label,plain) {
  const button=add(parent,'button',label)
  button.type='button'
  button.onclick=async()=>{
    try {
      await navigator.clipboard.writeText(plain)
      button.textContent='Copied'
    } catch {button.textContent='Select the text to copy'}
    setTimeout(()=>{button.textContent=label},1800)
  }
}

function attraction(panel,row,initial,update) {
  const section=add(panel,'div','','tk-prediction tk-attraction')
  add(section,'strong','How fast should the orbit attract?')
  add(section,'p','Choose the largest allowed magnitude for either transverse multiplier over one full cycle. A smaller ρ asks for faster local attraction.')
  const label=add(section,'label','Multiplier limit ρ · 10⁻¹² ≤ ρ < 1')
  const input=add(label,'input','')
  input.name='rho'
  input.inputMode='decimal'
  input.maxLength=40
  input.autocomplete='off'
  input.value=initial
  const output=add(section,'div','','tk-rate-result')
  output.setAttribute('role','status')
  add(section,'a','How the attraction bounds are proved').href='../chua-effective/README.html#choosing-the-attraction-rate'
  input.oninput=()=>{
    output.replaceChildren()
    let rate
    try { rate=rateBounds(row,input.value) }
    catch(error) {
      input.setAttribute('aria-invalid','true')
      add(output,'p',error.message,'tk-alert')
      delete row.attraction
      update(null)
      return
    }
    input.removeAttribute('aria-invalid')
    row.attraction=rate
    update(rate.radius_limit)
    line(output,'Share of the full window',rate.percent.join('% to ')+'%')
    line(output,'Certified width in β at this limit',rate.width.join(' to '))
    const details=add(output,'details','')
    if(rate.setting) {
      add(details,'summary','β setting for this attraction rate')
      add(details,'p','The bounds hold for both mirror partners at every β in this tolerance. The launch state has a separate certificate at its original β.')
      line(details,'β',rate.setting.beta)
      line(details,'Allowed drift','±'+rate.setting.beta_radius)
      copyButton(details,'Copy rate setting β',rate.setting.beta)
    } else {
      add(details,'summary','Why is there no β setting?')
      add(details,'p',row.window?'The endpoint bounds are too wide to certify a setting at this limit.':'A setting needs a certified upper endpoint. The width bound holds without it.')
    }
    const command='python research/chua_effective/rate.py '+row.N+' --radius '+rate.radius_limit+(row.window?'':' --solve')
    add(details,'p','Reproduce the bounds with the atlas repository.')
    add(details,'code',command)
    copyButton(details,'Copy command',command)
  }
  input.oninput()
}

function results(panel,row,rho,update) {
  const {launch,window:bounds,prediction}=row
  panel.replaceChildren()
  const width=add(panel,'div','','tk-width')
  add(width,'strong',bounds?'Certified width in β':'Predicted width in β · rigorous bounds')
  add(width,'code',bounds?bounds.width.replace('+/-','±'):prediction.width.join(' to '))
  if(prediction) attraction(panel,row,rho,update)
  if(launch) {
    const box=add(panel,'div','','tk-launch')
    add(box,'strong',launch.yz_radius?'Launch this orbit':'Orbit seed')
    add(box,'p','Set α = 9, m₀ = −8/7, m₁ = −5/7 and γ = 0. Keep the decimals below at full precision.')
    line(box,'β',launch.beta)
    line(box,'x',launch.x)
    line(box,'y',launch.y)
    line(box,'z',launch.z)
    if(launch.yz_radius) add(box,'p','At this exact β and x, y and z may each vary independently by up to ±'+launch.yz_radius+'.')
    if(bounds.binary64_inside===false || row.N>61) add(box,'p','No binary64 number fits in this window. Use arbitrary precision.','tk-alert')
    const buttons=add(box,'div','','tk-actions')
    copyButton(buttons,'Copy launch β',launch.beta)
    copyButton(buttons,'Copy x, y, z',[launch.x,launch.y,launch.z].join(', '))
    const details=add(panel,'details','')
    add(details,'summary','Window endpoints and β tolerance')
    add(details,'p','The center below allows β drift with the other controls fixed. The launch state above is certified separately at its own β.')
    line(details,'Lower endpoint',bounds.beta_lower)
    line(details,'Upper endpoint',bounds.beta_upper)
    line(details,'Center β',bounds.center_beta)
    line(details,'Allowed drift','±'+bounds.center_radius)
    if(bounds.short_beta) line(details,'Shortest interior decimal',bounds.short_beta)
    if(launch.approximate_period) line(details,'Approximate period at launch β',launch.approximate_period)
    copyButton(details,'Copy center β',bounds.center_beta)
  }
  if(prediction) {
    const box=add(panel,launch?'details':'div','','tk-prediction')
    if(launch) add(box,'summary','Compare the general prediction')
    else add(box,'strong','Where to look')
    if(launch) line(box,'Predicted width',prediction.width.join(' to '))
    line(box,'Distance '+prediction.side+' β*',prediction.distance.join(' to '))
    line(box,'Outer β enclosure',prediction.beta_region.join(' to '))
    add(box,'p','This region contains the whole stability window. Even the midpoint can miss that window.','tk-alert')
  }
  const local=add(panel,launch?'details':'div','','tk-cli')
  add(local,launch?'summary':'strong',launch?'Reproduce locally':'Solve for an interior setting')
  add(local,'p','Run from the atlas repository. Large indices can require substantial precision and time. Only a successful interval check gives a launch certificate.')
  add(local,'code',row.command)
  copyButton(local,'Copy command',row.command)
  const links=add(panel,'div','','tk-actions')
  if(row.N<=61) add(links,'a','Window and launch proof').href='../chua-torus-windows/README.html'
  if(prediction) add(links,'a','Width formula').href='../chua-torus-width/README.html'
  if(row.N>61) add(links,'a','Launch proof').href='../chua-torus-width/BASIN.html'
  add(links,'a','Solver setup').href='../chua-torus-width/README.html#reproduce'
}

function start(host,data) {
  host.innerHTML=`<div class="tk-head">
      <div class="tk-demos"><button data-n="13">65 peaks</button><button data-n="35">T(17, 35)</button><button data-n="201">1,005 peaks</button></div>
      <div class="tk-inputs">
        <label>Upward returns N<input name="N" type="text" inputmode="numeric" autocomplete="off"></label>
        <form class="tk-knot" aria-label="Find a torus knot">
          <label>p<input name="p" autocomplete="off"></label>
          <label>Signed q<input name="q" autocomplete="off"></label>
          <button type="submit" class="tk-apply">Find knot</button>
        </form>
      </div>
      <div class="tk-options">
        <label><input type="checkbox" name="mirror"> Mirror orbit</label>
        <details><summary>Find by genus</summary>
          <form class="tk-find-g"><input aria-label="Genus" name="genus" inputmode="numeric"><button type="submit">Find</button></form>
        </details>
        <details class="tk-check"><summary>Check β</summary>
          <form class="tk-find-beta">
            <label>Exact decimal β<input name="beta" autocomplete="off" spellcheck="false" placeholder="14.3079155716858678488"></label>
            <button type="submit">Check</button>
          </form>
          <div class="tk-answer" role="status"></div>
          <a href="../chua-torus-windows/README.html#which-window-contains-a-given-parameter">How the membership test works</a>
        </details>
      </div>
      <p class="tk-error" role="alert" hidden></p>
    </div>
    <div class="tk-result">
      <div class="tk-board">
        <div class="tk-visual">
          <canvas class="tk-scene" role="img" tabindex="0"></canvas>
          <div class="tk-camera"><span>Drag to rotate</span><button class="tk-top">Top view</button><button class="tk-reset">Reset</button></div>
        </div>
        <div class="tk-stats" aria-live="polite">
          <strong class="tk-title"></strong>
          <div class="tk-info"></div>
          <div class="tk-metrics"></div>
        </div>
      </div>
      <p class="tk-caption"></p>
      <div class="tk-actions tk-export">
        <button class="tk-download">Save JSON</button>
        <a class="tk-share">Share this orbit</a>
      </div>
      <div class="tk-data"></div>
    </div>`
  const $=selector=>host.querySelector(selector)
  const N=$('[name=N]'),p=$('[name=p]'),q=$('[name=q]'),mirror=$('[name=mirror]'),g=$('[name=genus]')
  const scene=attachScene(host)
  const url=new URL(location.href)
  let rho=url.searchParams.get('rho')??'0.1'
  const integer=s=>/^[+-]?\d+$/.test(s)?Number(s):NaN
  const signed=s=>integer(s.trim().replace('−','-'))
  const format=n=>BigInt(n).toLocaleString('en')
  function fail(err) {
    $('.tk-error').hidden=false
    $('.tk-error').textContent=err.message
    $('.tk-result').hidden=true
    for(const btn of host.querySelectorAll('[data-n]')) btn.setAttribute('aria-pressed','false')
  }
  function show(n,inverted,change=true) {
    let row
    try {row=design(n,inverted,data)} catch(err) {fail(err);return}
    $('.tk-error').hidden=true
    $('.tk-result').hidden=false
    if(N.value!==String(n)) N.value=n
    p.value=row.p
    q.value=row.q
    g.value=row.genus
    mirror.checked=inverted
    for(const btn of host.querySelectorAll('[data-n]')) {
      const match=n===Number(btn.dataset.n)&&(n!==35||inverted)
      btn.setAttribute('aria-pressed',String(match))
    }
    $('.tk-title').textContent='T('+row.p+', '+String(row.q).replace('-','−')+')'
    $('.tk-info').textContent=(inverted?'Mirror member':'Original member')+' · '+format(n)+' returns'
    const metrics=$('.tk-metrics')
    metrics.replaceChildren()
    for(const [label,value] of [['Voltage peaks',row.peaks],['Diode switches',row.switches],['Genus',row.genus],['Min. crossings',row.crossings]]) {
      const div=add(metrics,'div','')
      add(div,'span',label)
      add(div,'b',format(value))
    }
    $('.tk-caption').textContent=(n>201?'First of '+format(row.p)+' longitudinal turns. ':'')+
      'Standard torus knot, colored along the curve. The circuit traces the same knot with a different shape.'
    scene(row)
    url.searchParams.set('N',String(n))
    if(inverted) url.searchParams.set('mirror','1')
    else url.searchParams.delete('mirror')
    url.hash='torus'
    let loading=true
    function update(value) {
      if(value) rho=value
      if(value&&value!=='0.1') url.searchParams.set('rho',value)
      else url.searchParams.delete('rho')
      $('.tk-share').href=url.href
      if(change||!loading) history.replaceState(null,'',url)
    }
    if(!row.prediction) update(null)
    results($('.tk-data'),row,rho,update)
    loading=false
    $('.tk-download').onclick=()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([JSON.stringify(row,null,2)+'\n'],{type:'application/json'}))
      a.download='chua-T-'+row.p+'-'+(inverted?'plus':'minus')+Math.abs(row.q)+'.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
  }
  for(const btn of host.querySelectorAll('[data-n]')) btn.onclick=()=>show(Number(btn.dataset.n),btn.dataset.n==='35')
  N.oninput=()=>show(integer(N.value.trim()),mirror.checked)
  mirror.onchange=()=>show(integer(N.value),mirror.checked)
  $('.tk-knot').onsubmit=e=>{
    e.preventDefault()
    try {const k=indexForKnot(signed(p.value),signed(q.value));show(k.N,k.mirror)} catch(err) {fail(err)}
  }
  $('.tk-find-g').onsubmit=e=>{
    e.preventDefault()
    try {show(indexForGenus(g.value.trim()),mirror.checked)} catch(err) {fail(err)}
  }
  const beta=$('[name=beta]'),answer=$('.tk-answer')
  beta.oninput=()=>answer.replaceChildren()
  $('.tk-find-beta').onsubmit=e=>{
    e.preventDefault()
    answer.replaceChildren()
    let hit
    try {hit=identify(beta.value,data)} catch(err) {answer.textContent=err.message;return}
    const {status,N,reason}=hit
    if(status==='outside') answer.textContent='Outside every window in this family. Other Chua cycles may exist.'
    else if(status==='unresolved') answer.textContent='Too close to the tangency β* to resolve the window with the available bounds.'
    else {
      const strict=status==='strict'
      add(answer,'strong',(strict?'Strictly inside':'Candidate only')+' · N = '+N+' · '+format(5*N)+' peaks')
      add(answer,'p',strict?'Both mirror partners attract at this β. Launch states below apply only at the separately printed launch β.':
        reason==='endpoint'?'This value overlaps an endpoint enclosure. Strict attraction remains undecided.':
        'This β passes the outer location test. It may still miss the window.')
      if(strict) show(N,mirror.checked)
      else {
        add(answer,'button','Inspect candidate').onclick=()=>show(N,mirror.checked)
        const command='python research/chua_torus_windows/identify.py '+beta.value.trim()+' --solve'
        add(answer,'code',command)
        copyButton(answer,'Copy command',command)
      }
    }
  }
  N.value=url.searchParams.get('N')??'13'
  show(integer(N.value),url.searchParams.get('mirror')==='1',false)
}

if(typeof document!=='undefined') {
  const host=document.getElementById('torus')
  if(host) start(host,JSON.parse(document.getElementById('torus-data').textContent))
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {design, identify, indexForGenus, indexForKnot, knotForIndex, point, predict} from '../static/chua-torus.js'

// Decimal centers from research/chua_torus_width/bounds.py.
const refs={
  beta:'14.30791557170643124847653495374150155741193872178603602416824309402916101072092134989194934168244383215176997937332161314042078',
  lambda:'1.725207255881778576702821955563040777824290383858861843342915246472929285901362582081527045021782704945590522241616254106792363'
}

test('return count, genus and signed torus parameters are mutually consistent',()=>{
  for(const mirror of [true,false]) {
    for(const N of [...Array.from({length:198},(_,i)=>i+4),999999999,1000000000]) {
      const {p,q,genus,peaks,switches}=knotForIndex(N,mirror)
      assert.equal(genus,String(BigInt(N-2)**2n/4n))
      assert.equal(indexForGenus(genus),N)
      assert.equal(peaks,5*N)
      assert.equal(switches,8*N)
      for(const [a,b] of [[p,q],[q,p],[-p,-q],[-q,-p]])
        assert.deepEqual(indexForKnot(a,b),{N,mirror})
    }
  }
  assert.deepEqual(knotForIndex(13),{N:13,p:6,q:-13,mirror:false,peaks:65,switches:104,genus:'30',crossings:'65'})
  assert.deepEqual(indexForKnot(17,35),{N:35,mirror:true})
  assert.equal(knotForIndex(35).genus,'272')
  assert.equal(knotForIndex(1e9).crossings,'499999998500000001')
  assert.equal(knotForIndex(1e9).genus,'249999999000000001')
})

test('unsupported family queries and insufficient precision are rejected',()=>{
  for(const input of [[0,1],[3,6],[2,9],[2.5,4],[500000000,1000000001]]) assert.throws(()=>indexForKnot(...input))
  for(const input of [3,1e9+1,13.4,NaN]) assert.throws(()=>knotForIndex(input))
  for(const input of ['0','3','1.2','0x1','-1','249999999000000002']) assert.throws(()=>indexForGenus(input))
  assert.throws(()=>predict(46,refs))
  assert.throws(()=>predict(47,{...refs,lambda:'1.72'}))
  assert.throws(()=>predict(47,{...refs,beta:14.3}))
})

test('the first two theorem cases and the largest input retain both sides of each bound',()=>{
  assert.equal(predict(47,refs).side,'below')
  assert.equal(predict(48,refs).side,'above')
  assert.deepEqual(predict(47,refs).width,['2.891128738e-25','2.892006278e-25'])
  assert.deepEqual(predict(48,refs).width,['9.713704298e-26','9.716652680e-26'])
  const far=predict(1e9,refs)
  assert.deepEqual(far.width,['4.514446406e-473682555','4.515816668e-473682555'])
  assert.deepEqual(far.distance,['3.696040754e-236841279','3.696550338e-236841279'])
  assert.ok(far.beta_region[0]<refs.beta&&far.beta_region[1]>refs.beta)
})

// Independently check directed rounding against full rational powers. Use only
// moderate exponents here, since the size of the exact integers grows with N.
function rational(s) {
  const [mantissa,e='0']=s.split('e')
  return [BigInt(mantissa.replace('.','')),10n**BigInt(mantissa.split('.')[1].length-Number(e))]
}
test('outward rounding encloses the exact extrema for the specified constant errors',()=>{
  const [l,ld]=rational(refs.lambda),[b,bd]=rational(refs.beta)
  for(const N of [47,48,62,75,201,499,500]) {
    const {width,distance,beta_region}=predict(N,refs)
    const sign=N%2?-1n:1n
    for(const i of [0,1]) {
      const dir=i?1n:-1n
      const power=BigInt(N-22)
      const num=ld**power,den=(l-dir*8n*(ld/10n**99n))**power
      const d=(i?246638n:246604n)*num,dd=10n**13n*den
      const w=(i?201031n:200970n)*num**2n,wd=10n**18n*den**2n
      const [x,xd]=rational(distance[i]),[y,yd]=rational(width[i])
      assert.ok(dir*(x*dd-d*xd)>=0n)
      assert.ok(dir*(y*wd-w*yd)>=0n)
      const [z,zd]=rational(beta_region[N%2?1-i:i])
      const anchor=b+sign*dir*5n*(bd/10n**102n)
      assert.ok(sign*dir*(z*dd*bd-(anchor*dd+sign*d*bd)*zd)>=0n)
    }
  }
})

test('launch state, center and uncertainty survive JSON and both section conventions',()=>{
  const archived={N:4,x:1,beta:'14.308484678904335762847842269440619329',
    y:'0.11408873592857033923194424288662198362382969616269148',
    z:'-0.43778011086121225973360854559059034811351474377201337',state_radius:'1e-12'}
  const solved={N:62,x:0,beta:'14.3079155717064312567632139518241976215011398',
    y:'0.23587559879546714808811416491843688200779547',
    z:'-0.44458589891543537563053042545079779562904037',section_radius:'2.3677418e-34',
    center_beta:'14.3079155717064312567632139518241919485020170',center_radius:'1.128984917e-32'}
  const data={...refs,windows:[archived],extra:[solved]}
  const old=design(4,true,data)
  assert.equal(old.launch.x,-1)
  assert.equal(old.launch.yz_radius,archived.state_radius)
  assert.equal(old.launch.z,archived.z.slice(1))
  assert.equal(old.prediction,undefined)
  const row=JSON.parse(JSON.stringify(design(62,true,data)))
  assert.deepEqual(row.torus,[31,61])
  assert.deepEqual(row.launch,{x:0,y:'-'+solved.y,z:solved.z.slice(1),beta:solved.beta,yz_radius:solved.section_radius})
  assert.equal(row.window.center_radius,solved.center_radius)
  assert.equal(row.window.center_beta,solved.center_beta)
  assert.ok(row.prediction.beta_region[0]<solved.beta&&row.prediction.beta_region[1]>solved.beta)
  assert.equal(design(62,false,data).launch.y,solved.y)
  const missing=design(201,false,data)
  assert.equal(missing.launch,undefined)
  assert.ok(missing.prediction)
  assert.equal(missing.command,'python research/chua_torus_width/design.py 100 -201 --solve')
})

test('the drawn representative closes and reflects in height when q changes sign',()=>{
  for(const N of [4,13,35,201]) {
    const {p,q}=knotForIndex(N)
    assert.ok(Math.hypot(...point(p,q,p).map((v,i)=>v-point(p,q,0)[i]))<1e-11)
    const [x,y,z]=point(p,q,.123)
    assert.ok(z<0)
    assert.deepEqual(point(p,-q,.123),[x,y,-z])
  }
})

test('exact membership separates strict interior, rounded miss, endpoint and unresolved tail',()=>{
  const row={N:35,
    beta_lower:'[14.307915571685867848750407640029997522189522867018959 +/- 8.22e-53]',
    beta_upper:'[14.307915571685867848890151256442310135021457113145952 +/- 4.96e-52]'}
  const data={...refs,windows:[row],extra:[]}
  const lookup=s=>identify(s,data)
  assert.deepEqual(lookup('14.307915571685867848811545472287640408'),{status:'strict',N:35})
  assert.deepEqual(lookup('143079155716858678488e-19'),{status:'strict',N:35})
  assert.deepEqual(lookup('14.3079155716858678'),{status:'outside'})
  assert.deepEqual(lookup('14.307915571685867848750407640029997522189522867018959'),
    {status:'candidate',N:35,reason:'endpoint'})
  assert.deepEqual(lookup(refs.beta),{status:'unresolved'})
  for(const text of ['','1e1000','14,3','NaN','14.3 && echo']) assert.throws(()=>lookup(text))
})

test('an outer location can give a candidate but archived endpoints take precedence',()=>{
  const value='14.3079155717064312567632139518241976215011398'
  const data={...refs,windows:[],extra:[]}
  assert.deepEqual(identify(value,data),{status:'candidate',N:62,reason:'location'})
  assert.deepEqual(identify(predict(63,refs).beta_region[0],data),{status:'candidate',N:63,reason:'location'})
  data.extra.push({N:62,
    beta_lower:'[14.3079155717064312567632139518241806019 +/- 3.83e-36]',
    beta_upper:'[14.3079155717064312567632139518242032950 +/- 3.70e-37]'})
  assert.deepEqual(identify(value,data),{status:'strict',N:62})
  assert.deepEqual(identify(predict(62,refs).beta_region[0],data),{status:'outside'})
})

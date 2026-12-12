import test from 'node:test'
import assert from 'node:assert/strict'
import {design,rateBounds} from '../static/chua-torus.js'

// Decimal centers from the width certificate and the N=201 fold enclosure.
const fold='14.30791557170643124847653495374150155741193872178602608286899238076634323564650991750079834169726809820966975391970981950779757978449018502075864913352903033863468979179778898388729505735209642806739459406850269501375279512'
const data={
  beta:'14.30791557170643124847653495374150155741193872178603602416824309402916101072092134989194934168244383215176997937332161314042078',
  lambda:'1.725207255881778576702821955563040777824290383858861843342915246472929285901362582081527045021782704945590522241616254106792363',
  windows:[],extra:[{N:201,x:0,y:'0',z:'0',beta_upper:'['+fold+' +/- 5.82e-103]'}]
}
const row=design(201,false,data)

test('targeting a tenth of the multiplier magnitude gives about a tenth of the full width',()=>{
  const result=rateBounds(row)
  assert.deepEqual(result.percent,['9.9969','10.0031'])
  assert.deepEqual(result.width,['3.265535520e-99','3.266526702e-99'])
  for(const s of ['0.1','.1','0,10','1e-1','10e−2'])
    assert.deepEqual(rateBounds(design(201,true,data),s),result)
  assert.equal(rateBounds(row,'.9999999').percent[1],'100')
  assert.deepEqual(JSON.parse(JSON.stringify(result)),result)
})

test('tiny targets and large indices keep exact positive bounds without inventing a setting',()=>{
  const tiny=rateBounds(row,'1e-12')
  assert.deepEqual(tiny.width,['3.265535520e-110','3.266526702e-110'])
  assert.equal(tiny.setting,null)
  const far=rateBounds(design(1e9,false,data),'0.1')
  assert.deepEqual(far.width,['4.514446406e-473682556','4.515816668e-473682556'])
  assert.equal(far.setting,null)
  assert.equal(rateBounds(design(47,false,data)).setting,null)
})

test('only the certified target range is accepted',()=>{
  for(const s of ['','-1','+1','1','1.00001','1e-13','9.99999999999999999999999e-13','1e-1234567','NaN','1/10','0x1'])
    assert.throws(()=>rateBounds(row,s))
  assert.throws(()=>rateBounds({N:46}))
})

function fixed(text){
  const [digits,e='0']=text.split('e')
  return BigInt(digits.replace('.',''))*10n**BigInt(320+Number(e)-(digits.split('.')[1]?.length||0))
}

test('directed rounding and both endpoints of the allowed drift satisfy the inverse inequalities',()=>{
  const unit=fixed('1'),mid=fixed(fold),error=fixed('5.82e-103')
  const [lo,hi]=row.prediction.width.map(fixed)
  for(const value of ['0.005','0.1','0.33333333333333333333333','0.9999999999999999999']){
    const radius=fixed(value)
    const {width,setting}=rateBounds(row,value)
    assert.ok(fixed(width[0])*unit<=lo*radius)
    assert.ok(fixed(width[1])*unit>=hi*radius)
    const center=fixed(setting.beta),tolerance=fixed(setting.beta_radius)
    assert.ok(tolerance>0n)
    assert.ok(4n*unit**2n*(mid+error-center+tolerance)<lo*(unit+radius)**2n)
    assert.ok(4n*unit**2n*(mid-error-center-tolerance)>hi*(unit-radius)**2n)
  }
})

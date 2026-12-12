import test from 'node:test'
import assert from 'node:assert/strict'
import { compare, invert, mismatch, pairURL, polynomial, shortWord } from '../static/chua-global.js'

const base = {symmetric:false, left:2, right:1, word:'LLR', J:4, outward:'LLLR',
              coefficients:[[-4,1],[0,2],[6,-1]]}

test('central inversion preserves cyclic order, swaps sides and mirrors the polynomial', () => {
  const x = invert(base)
  assert.deepEqual(x,{symmetric:false,left:1,right:2,word:'LRR',J:4,outward:'LRRR',
                      coefficients:[[-6,-1],[0,2],[4,1]]})
  assert.deepEqual(invert(x),base)
  assert.equal(invert({...base,word:'LrLr'}).word,'RlRl')
  assert.equal(invert({...base,word:''}).word,'')
  assert.equal(invert({...base,coefficients:null}).coefficients,null)
  assert.equal(base.word,'LLR')
})

test('invariant precedence and missing certificates', () => {
  const y = {...base,symmetric:true,left:1,word:'LR',J:6,outward:'LRLRLR',coefficients:[[0,1]]}
  assert.equal(mismatch(base,y),'symmetry')
  y.symmetric=false
  assert.equal(mismatch(base,y),'linking')
  y.left=base.left
  assert.equal(mismatch(base,y),'word')
  y.word=base.word
  assert.equal(mismatch(base,y),'J')
  y.J=base.J
  y.outward='LRLR'
  assert.equal(mismatch(base,y),'outward')
  delete y.outward
  delete y.J
  assert.equal(mismatch(base,y),'Jones')
  y.coefficients=null
  assert.equal(mismatch(base,y),null)
})

test('a single consistent inversion must pass every test', () => {
  const data = {words:{A:base, B:invert(base), C:{...invert(base),coefficients:base.coefficients}}}
  assert.equal(compare(data,'A','B').result,'undecided')
  assert.equal(compare(data,'A','B',false).result,'separate')
  const result = compare(data,'A','C')
  assert.equal(result.direct,'linking')
  assert.equal(result.inverted,'Jones')
  assert.equal(result.result,'separate')
  assert.equal(compare(data,'A','A').result,'identical record')
  for (const id of ['','constructor','__proto__','bad']) assert.throws(() => compare(data,id,'A'))
})

test('the verified alias sign is respected in both directions', () => {
  const data = {
    words:{A:base, B:base, C:invert(base), D:base},
    aliases:[{card:'A',word:'B',sign:1},{card:'A',word:'C',sign:-1}]
  }
  for (const mirror of [true,false]) {
    assert.equal(compare(data,'B','A',mirror).result,'same cycle')
    assert.equal(compare(data,'A','D',mirror).result,'undecided')
  }
  assert.equal(compare(data,'C','A').result,'same up to inversion')
  assert.equal(compare(data,'A','C',false).result,'separate')
  // An inverse pair can also have equal available invariants, without the mixed tables.
  const plain = {symmetric:false,left:8,right:8,word:'LLRR'.repeat(4),coefficients:null}
  const opposite = {words:{A:plain,C:invert(plain)},aliases:data.aliases}
  assert.equal(compare(opposite,'C','A',false).result,'undecided')
})

test('representative records and legible exact formulas', () => {
  const k = {left:14,right:14,symmetric:true,coefficients:null}
  const a = {left:10,right:10,symmetric:false,word:'LLRR'.repeat(5)}
  const data = {words:{
    K25:{...k,word:'LLLLLLRRRRLLLLRRRRRRLLLLRRRR'},
    K29:{...k,word:'L'.repeat(14)+'R'.repeat(14)},
    A01:{...a,coefficients:[[0,1]]},
    A04:{...a,coefficients:[[4,1],[8,1],[10,-1],[12,1],[14,-1]]}
  }}
  assert.equal(compare(data,'K25','K29').direct,'word')
  assert.equal(compare(data,'K25','K29').result,'separate')
  assert.equal(compare(data,'A01','A04').inverted,'Jones')
  assert.equal(compare(data,'A01','A04').result,'separate')
  assert.equal(shortWord(data.words.K25.word),'L⁶ R⁴ L⁴ R⁶ L⁴ R⁴')
  assert.equal(shortWord(data.words.K29.word),'L¹⁴ R¹⁴')
  assert.equal(polynomial(data.words.A04.coefficients),'x⁴ + x⁸ − x¹⁰ + x¹² − x¹⁴')
  assert.equal(polynomial(invert(base).coefficients),'−x⁻⁶ + 2 + x⁴')
  assert.equal(polynomial(null),'Unavailable')
})

test('pair links preserve the comparison mode and section', () => {
  const url=pairURL('https://example.org/README.html?mirror=0#other','K25','K29',true)
  assert.equal(url.search+url.hash,'?a=K25&b=K29#global')
  const second=pairURL(url.href,'A02','S08_CRLRRRRR',false)
  assert.equal(second.hash,'#global')
  assert.equal(second.search,'?a=A02&b=S08_CRLRRRRR&mirror=0')
})

import { crossingBounds } from '../static/chua-global.js'
import { slices, leadingTerm } from '../static/chua-global-width.js'

test('outward sequence accepts rotations and inversions without reversing time', () => {
  const rows={A:{J:6,outward:'LLLLRR'},B:{J:6,outward:'LLLRRR'}}
  assert.deepEqual(crossingBounds('rr llrr',rows),{J:6,period:354,peaks:188,switches:12,symmetric:false,candidates:['A']})
  assert.equal(crossingBounds('rrrlll',rows).symmetric,true)
  assert.equal(crossingBounds('lrl',rows).symmetric,false)
  assert.equal(crossingBounds('K75',rows),null)
})

test('union keeps gaps and distinguishes overlap from multiplicity', () => {
  const windows=[[1,4],[2,5],[6,9]].map(([a,b])=>({lower:String(a),upper:String(b),width:String(b-a)}))
  const result=slices({windows})
  assert.deepEqual(result.segments.map(s=>s.count),[1,2,1,0,1])
  assert.deepEqual(leadingTerm(10),['5.653e-19','5.788e-19'])
  assert.throws(()=>leadingTerm(250))
})
import { minSwitches, mixedWitness } from '../static/chua-global.js'
import { finiteWidth, peakPeriods } from '../static/chua-global-width.js'

test('cyclic run restrictions include the seam and the all-one-side rule', () => {
  for (const [word,n] of [['L',null],['LL',null],['LLL',4],['RLR',null],['LLRR',8],
    ['LRRL',8],['LLLLLLLRR',10],['LLRRLLRR',16],['LLLLLLLLL',6]])
    assert.equal(minSwitches(word),n,word)
})

test('inversion swaps whole mixed tables and distinguishes a zero entry', () => {
  const x={...base,mixed:[[[0,6,-1]],[]]}
  const y={...base,mixed:[[],[[0,6,-1]]]}
  assert.equal(mismatch(x,y),'mixed')
  assert.deepEqual(invert(x).mixed,y.mixed)
  assert.deepEqual(mixedWitness(x,y),{key:'0,6',x:-1,y:0,side:'above'})
  assert.deepEqual(mixedWitness(y,x),{key:'0,6',x:0,y:-1,side:'above'})
  assert.equal(mixedWitness(y,y),null)
  assert.equal(mismatch({...base,ratio:0},{...base,ratio:1}),'ratio')
  assert.equal(mismatch({...base,id:'a'},{...base,id:'b',excludes:['a']}),'barrier')
})

test('distinct settings require a path with the right sign',()=>{
  const data={words:{A:base,B:base,C:invert(base)},paths:[{a:'A',b:'B',sign:1},{a:'A',b:'C',sign:-1}]}
  assert.equal(compare(data,'B','A',false).result,'connected')
  assert.equal(compare(data,'C','A',true).result,'connected after inversion')
  assert.equal(compare(data,'A','C',false).result,'separate')
})

test('period and peak inversion keep the two parity branches distinct',()=>{
  for(const p of [53,Infinity,57.5,NaN,1000000001]) assert.throws(()=>finiteWidth(p))
  for(const k of [130,271,NaN,552.5]) assert.deepEqual(peakPeriods(k),[])
  assert.deepEqual(peakPeriods(135),[54])
  assert.deepEqual(peakPeriods(275),[55,110])
  assert.deepEqual(peakPeriods(755),[151,302])
  assert.deepEqual(peakPeriods(280),[112])
  assert.deepEqual(finiteWidth(54),{returns:27,peaks:135,J:108,odd:false,
    width:['5.5145435e-26','5.5177981e-26'],distance:['3.1050019e-14','3.1059289e-14']})
  assert.equal(finiteWidth(55).peaks,finiteWidth(110).peaks)
  assert.equal(finiteWidth(55).odd,true)
  assert.deepEqual(finiteWidth(151).width,['4.8997681e-68','4.9026598e-68'])
  assert.match(finiteWidth(1e9).width[1],/e-433518910$/)
})

import { probe,scanBounds } from '../static/chua-global-width.js'
test('scan query distinguishes a 99-place setting and both uncertain endpoints',()=>{
  const base='14.'+'1'.repeat(98)
  const bounds=[['inside',scanBounds({beta_lower:'['+base+'3 +/- 1e-101]',beta_upper:'['+base+'5 +/- 1e-101]'})]]
  assert.equal(Number(base+'4'),Number(base+'2'))
  assert.deepEqual(probe(bounds,base+'4'),{hits:['inside'],uncertain:[]})
  assert.deepEqual(probe(bounds,base+'2'),{hits:[],uncertain:[]})
  for(const end of ['3','5']) assert.deepEqual(probe(bounds,base+end),{hits:[],uncertain:['inside']})
  assert.deepEqual(probe(bounds,base.replace('.',',')+'4').hits,['inside'])
  for(const s of ['NaN','0','14.70001','1e12345','14.2.3','']) assert.throws(()=>probe(bounds,s))
})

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
  // An inverse pair can also have equal available invariants, as for A02.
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
  assert.deepEqual(crossingBounds('rr llrr',rows),{J:6,period:384,peaks:203,switches:12,symmetric:false,candidates:['A']})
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

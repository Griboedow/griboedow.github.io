import test from 'node:test'
import assert from 'node:assert/strict'
import { mirrorName, position } from '../static/chua-peak-knots.js'
import { determinant } from './inverse.mjs'
import { search } from '../static/chua-design.js'

test('torus and connected sum determinants are unchanged by inversion',()=>{
  for(const [name,det] of [['unknot',1],['T(2,5)',5],['T(3,-7)',1],['T(5,6)',5],['T(4,-9)',9],['T(2,-7) # T(2,7)',49]]) {
    assert.equal(determinant(name),det)
    assert.equal(determinant(mirrorName(name)),det)
    assert.equal(mirrorName(mirrorName(name)),name)
  }
  assert.equal(mirrorName('T(5,-11)'),'T(5,11)')
  assert.throws(()=>determinant('nontrivial'))
})
test('peak plot uses log determinant and excludes unrelated IDs',()=>{
  assert.deepEqual(position('K3',1,10),[44,241])
  assert.deepEqual(position('K201',10000000000,10),[602,26])
  assert.deepEqual(position('K102',100000,10),[323,133.5])
  assert.throws(()=>position('E09',5,4))
  assert.throws(()=>position('K76',0,4))
})
test('record deep links are exact and compose with peak filters',()=>{
  const rows=[{id:'K38',peaks:38},{id:'K3',peaks:3}]
  assert.deepEqual(search(rows,{record:' k38 '}),[rows[0]])
  assert.deepEqual(search(rows,{record:'K3',peaks:'38'}),[])
})

import { compareKnots, invert } from '../static/chua-global.js'
test('a shared knot and a shared layer are separate comparisons',()=>{
  const a={word:'LLRR',alexander:'11',cubic:30}
  assert.equal(compareKnots(a,{...a,word:'LLLRR'}),'Same knot type.')
  assert.equal(compareKnots(a,invert(a)),'Distinct knots related by reflection.')
  assert.equal(compareKnots(a,{...a,alexander:'599'}),'Different knots even up to reflection.')
  assert.equal(compareKnots(a,{}),null)
})

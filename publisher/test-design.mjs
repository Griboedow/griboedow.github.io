import test from 'node:test'
import assert from 'node:assert/strict'
import { compare, invert, search } from '../static/chua-design.js'

const a={id:'A04',x:-1,y:'-0.1234567890123456789',z:'0.3',peaks:25,returns:5,symmetric:false,knot:'T(2,5)',source:'card',radius:'2.18e-8',beta_radius:'5.45e-7',topology:'certified'}
const b={...a,id:'B',radius:null,knot:null,beta_radius:'1e-155',topology:'unknown'}
test('strict decimal tolerance filters without rounding',()=>{
  assert.equal(compare('2.18e-8','.0000000218000000000'),0)
  assert.ok(compare('2.18e-8','0.00000002180000000000001')<0)
  assert.ok(compare('1e-99','1e-155')>0)
  assert.equal(search([a,b],{tol:'2.18e-8'}).length,1)
  assert.equal(search([a,b],{tol:'2.1800000000000001E-8'}).length,0)
  assert.equal(search([a,b],{tol:'1e-156',mode:'beta_radius'}).length,2)
  for(const tol of ['0','NaN','-1','1e','Infinity','1/4']) assert.throws(()=>search([a],{tol}))
})
test('mirror settings, evidence and constraints',()=>{
  const [m]=search([a,b],{knot:'T(2,-5)',returns:'5',sym:'false',proof:'on'})
  assert.equal(m.y,'0.1234567890123456789')
  assert.equal(m.x,1)
  assert.equal(invert(m).knot,a.knot)
  assert.equal(a.knot,'T(2,5)')
  assert.equal(invert({...a,symmetric:true}).x,a.x)
  assert.equal(search([b],{proof:'on'}).length,0)
  assert.equal(search([a,b],{returns:'6'}).length,0)
})

import { dataDescription } from './inverse.mjs'
test('distributions use the exact article revision and must exist',()=>{
  const project={repo:'chua-gpu-atlas',sha:'abcdef1234',files:new Set(['results/chua-design/index.json'])}
  const link=dataDescription(project,'results/chua-design/README.md','Example').distribution[0]
  assert.equal(link.contentUrl,'https://raw.githubusercontent.com/Griboedow/chua-gpu-atlas/abcdef1234/results/chua-design/index.json')
  assert.equal(dataDescription(project,'README.md','Example'),undefined)
  assert.throws(()=>dataDescription(project,'results/chua-width/README.md','Example'))
})

test('certified window filter does not include numerical estimates',()=>{
  const x={...a,window:'[1.245e-9 +/- 1e-14]'}
  assert.deepEqual(search([x,b],{window:'on'}),[x])
  assert.deepEqual(search([x,b],{window:'on',peaks:'100'}),[])
})

test('distinguish precision of beta and availability over the control box',()=>{
  const x={...a,binary64_inside:false,full_box:true,width_floor:'1.01e-88'}
  const y={...b,binary64_inside:true,full_box:false,width_floor:'1.01000000000000000000001e-88'}
  assert.deepEqual(search([x,y],{box:'on'}),[x])
  assert.deepEqual(search([x,y],{binary:'on'}),[y])
  assert.deepEqual(search([x,y],{order:'width_floor'}),[y,x])
})

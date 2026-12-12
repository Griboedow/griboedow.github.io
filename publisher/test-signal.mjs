// Run with node --test publisher/test-signal.mjs from the website root.
import test from 'node:test';
import assert from 'node:assert/strict';
import {estimate, readVoltage} from '../static/chua-signal.js';
import {simulate} from '../static/chua-integrator.js';

const four={alpha:9,beta:14.227785,gamma:0,m0:-8/7,m1:-5/7,x:1,y:.044048,z:-.153682,settle:200,duration:80};
const loss={alpha:10.25,beta:15.9,gamma:.05,m0:-1.12,m1:-.68,x:.7,y:0,z:0,settle:0,duration:80};
for (const [name,p] of Object.entries({four,loss,scroll:{...four,beta:100/7,x:.7,y:0,z:0}})) {
  test('blind fit of simulator CSV, '+name,()=>{
    const csv='t,x,y,z\r\n'+simulate(p).samples.map(row=>row.join(',')).join('\r\n');
    const data=readVoltage(csv);
    assert.equal(data[0].length,2);
    const fit=estimate(data);
    for(const k of ['alpha','beta','gamma','m0','m1']) assert.ok(Math.abs(fit[k]-p[k])<5e-5,k);
    assert.ok(fit.rms<1e-5 && fit.condition<1000);
  });
}

test('flags poor conditioning on a positive-loss outer cycle',()=>{
  const circuit={...four,alpha:8.41,beta:12.23,gamma:.0435,m0:-1.366,m1:-.12,x:-10.65,y:-10.05,z:0,settle:400};
  const fit=estimate(simulate(circuit).samples);
  assert.ok(fit.condition>1000);
});

test('reject invalid CSV, irregular times and unswitched traces',()=>{
  assert.deepEqual(readVoltage('x,"t",y\n-1,.5,0\n+3.e-2,1,1'),[[.5,-1],[1,.03]]);
  for(const text of ['t,y\n0,1','t,x,x\n0,1,2','t,x\n0,','t,x\n0,0xF','x,t\nNaN,1']) assert.throws(()=>readVoltage(text));
  assert.throws(()=>estimate([[0,1]]),/80/);
  const data=Array.from({length:100},(_,i)=>[i,.8]);
  assert.throws(()=>estimate(data),/No crossing/);
  data[3]=[3.1,-2];
  assert.throws(()=>estimate(data),/uniformly/);
});

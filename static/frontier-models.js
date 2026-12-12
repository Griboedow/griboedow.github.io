import {shells, shell} from './frontier-shells.js';
import {flows, flow} from './frontier-flows.js';
import {cables, cable} from './frontier-cables.js';
import {combs, comb} from './frontier-combs.js';

const tau = Math.PI*2;
const format = n => n.toLocaleString('en-US');
const volumeRows = [[0,2],[1,2],[.25,2],[0,9],[1,9],[0,18],[1,18]].map(([q,N],i) =>
  ({id:i+1,name:'q = '+q+'   ·   N = '+N,q,N}));
const rotorRows = [32,48,64,96,128,192,256,512,1024,2048,4096].map(id=>({id,name:'Twist '+id}));

function volume(id,count) {
  const {q,N} = volumeRows[id-1];
  const points = new Float64Array(3*count);
  let seed = 0x4316ef72;
  function word() {
    seed ^= seed<<13; seed ^= seed>>>17; seed ^= seed<<5;
    return seed>>>0;
  }
  const weights = [];
  let length = 1;
  for (let j=1;j<=48;j++) {
    const p = j<=N ? 1/(j+1)**2 : (1-q)/(j+1)**2+q/((N+1)*(j+1));
    weights.push(length*(1+p)/2);
    length *= (1-p)/2;
  }
  function address() {
    let n=0,r=word();
    for(let i=0;i<48;i++) {
      if(i===32) r=word();
      if(r&1) n+=weights[i];
      r>>>=1;
    }
    return n-.5;
  }
  for(let i=0;i<count;i++) {
    const a=word()/4294967296*tau, s=Math.sin(a/2);
    const u=s*address(), v=s*address(), c=Math.cos(7*a), d=Math.sin(7*a);
    const radius=4+1.3*Math.cos(5*a)+u*c-v*d;
    points[3*i]=radius*Math.cos(a);
    points[3*i+1]=radius*Math.sin(a);
    points[3*i+2]=1.3*Math.sin(5*a)+u*d+v*c;
  }
  return points;
}

function rotor(B,count) {
  const points = new Float64Array(3*count);
  let x=.1,y=.2,z=.3;
  for(let i=-2000;i<count;i++) {
    const u=.75+.25*x, v=.25*y, s=Math.sin(B*z), c=Math.cos(B*z);
    x=.25*z; y=c*u-s*v; z=s*u+c*v;
    if(i>=0) {
      points[3*i]=x; points[3*i+1]=y; points[3*i+2]=z;
    }
  }
  return points;
}

// Six binary columns and three base circuits. See frontier-holonomy.
const directions = [[1,1,1,2,5,6],[1,1,2,2,5,5]];
const loopRows = Array.from({length:8},(_,mask)=>{
  const path = [1,2,4].filter(b=>b&mask).map(b=>({1:'X',2:'Y',4:'Z'})[b]).join(' + ');
  const turns = directions.map(group=>group.map(i=>[1,2,4].filter(b=>b&i&mask).length%2));
  return {id:mask+1,name:path?'Loop '+path:'Stay at the base',turns};
});

export const families = {
  shells: {
    label:'Shells',proof:'frontier-projection-shells',first:54,rows:shells, sample:shell, tilt:26,
    category:'Attractor in three dimensions',
    describe: r => ({
      name:r.name,
      result:r.id===1 ?
        'One aperture joins the outside to the inner cavity. Together the two layers form a sphere. Add a second aperture and a handle appears.' :
        'Each aperture after the first adds a handle and removes exactly two fixed points. All 54 designs have the same entropy and two positive Lyapunov exponents.',
      facts:{Apertures:r.id,Genus:r.genus,'Fixed points':format(r.fixed),'Entropy':'log 81'},
      source:'One periodic orbit visits all 279,936 small triangles. This view samples that orbit. Almost every nearby start visits the whole surface densely.'
    })
  },
  linked: {
    label:'Linked flows',proof:'frontier-flow-knots',first:7,rows:flows,sample:flow,tilt:78,
    category:'Section of a smooth flow in 8D',
    describe:r=>({
      name:r.name,
      result:'Each color follows a different attracting set. At one clock phase all the sets lie in the same three-dimensional slice. No sphere in that slice can separate any two.',
      facts:{'Coexisting attractors':r.degrees.length,'Link of core curves':r.winding,'Return degrees':r.degrees.join(', '),'Entropy rates':r.degrees.map(d=>'log '+d).join(', ')},
      source:'The section keeps all three spatial coordinates. Between successive returns the flow moves through eight dimensions. The colors sample basins equally.'
    })
  },
  cables: {
    label:'Cables',proof:'frontier-product-cables',first:27,rows:cables,sample:cable,tilt:68,
    category:'Section of a hyperchaotic map',
    describe:r=>({
      name:r.name,
      result:'The full attractor is connected. Cutting at v = 0 exposes '+(r.components===1?'one component':r.components+' components')+'. The section itself fails forward invariance. Every power of three can occur.',
      facts:{Winding:r.id,'Section components':r.components,'Positive exponents':'log 2, log 3','Entropy':'log 6'},
      source:'The section is sampled with twelve backward digits. Lean verifies the exact component count and the dynamics on the full attractor.'
    })
  },
  combs: {
    label:'Dendrites',proof:'frontier-combs',first:3,rows:combs,sample:comb,tilt:90,
    category:'Global planar attractor',
    describe:r=>({
      name:r.name,
      result:'Cut at the junctions from right to left and count the pieces. The sequence identifies the topology. Yet every possible code gives exactly the same x + y signal from every common start.',
      facts:{'Repeating orders':r.orders.split('').join(' · '),'Total length':'2','Fixed by step n':'4ⁿ − 3ⁿ + 1','Entropy':'log 4'},
      source:'Only finitely many teeth resolve on screen. Zoom towards the tip to see the sequence repeat. Lean checks the claim for every infinite binary sequence.'
    })
  },
  volume: {
    label:'Volume',proof:'frontier-volume',first:1,rows:volumeRows,sample:volume,tilt:57,
    category:'Global attractor in a pinched tube',
    describe:r=>({
      name:r.q===0?'Positive volume':'Zero volume',
      result:'These maps agree through '+r.N+' construction levels. They have identical periodic counts, multipliers away from the pinch and Lyapunov spectra. The physical measure here is '+(r.q===0?'absolutely continuous.':'singular.'),
      facts:{'Euclidean volume':r.q===0?'π':'0','Hausdorff dimension':'3','Logarithmic power':r.q===0?'0':(2*r.q)+' / '+(r.N+1),'Entropy':'log 4'},
      source:'Switch between q = 0 and q = 1 at fixed N. Identical address samples use 48 levels. The volume theorem concerns the limit, beyond the image resolution.'
    })
  },
  rotor: {
    label:'False tunnel',proof:'frontier-rotor',first:32,rows:rotorRows,sample:rotor,tilt:24,
    category:'Orbit in a global trapping region',
    describe:r=>({
      name:'A tunnel in the limit',
      result:'At every finite twist, no loop on the attractor winds around the horizontal axis. At a coarser scale a loop appears. The limiting shape is a solid torus of positive volume.',
      facts:{Twist:r.id,'Winding appears by':'8/B = '+Number((8/r.id).toPrecision(4)),'Volume':'0','Full-shift symbols':'≥ '+Math.floor(2*(r.id/3-1)/Math.PI)},
      source:'A floating-point orbit from (0.1, 0.2, 0.3) after 2,000 discarded steps. The proof bounds the whole attracting set. Orbit density is unknown.'
    })
  },
  loops: {
    label:'Loops', proof:'frontier-holonomy', first:2, rows:loopRows, tilt:0,
    category:'Two spaces with the same spectra',
    describe:r=>({
      name:'Which circles flip?',
      result:'Take a loop along any combination of the three base directions. A gold arrow means a circle returns reversed. In A the first three always flip together. In B only pairs stay together.',
      facts:{'A · reversed':r.turns[0].reduce((a,b)=>a+b,0)+' of 6',
             'B · reversed':r.turns[1].reduce((a,b)=>a+b,0)+' of 6',
             'Fixed points in each':'8,000','Entropy of each':'9 log 3'},
      source:'The two nine-dimensional attractors agree on the period counts and derivative spectra of all cycles. Switch between X + Z and Y + Z to see the reversal counts trade places.'
    })
  },
  basins: {
    label:'Basins',proof:'frontier-islands',first:3,rows:[],category:'Two basins in one rounding cell',
    describe:r=>({
      name:r.entry<0?'Fixed point':'15 components',
      result:'Toggle any coordinate under the graph. Use the exact decimal or its nearest binary64 value. Changing only 0.2 sends the orbit from a fixed point to a separate attracting set.',
      facts:{'Selected start':r.name,'Certified entry':'Step '+Math.abs(r.entry),'Destination':r.entry<0?'Sink':'Cyclic set','Case':'37302686'},
      source:'Gold tracks this start. Cyan tracks '+(r.id===1?'the fully rounded start':'the exact decimals')+'. Distances below 10⁻¹⁵ share a baseline. Each update uses the real map, with rigorous error bounds for the plotted values.'
    })
  },
  integers: {
    label:'Integer maps', proof:'frontier-polynomial', first:574712355, rows:[], tilt:0,
    category:'One integer, several attractors',
    describe:r=>({
      name:r.returns.length+' coexisting attractors',
      result:'Each panel follows a different neighborhood of the same plane map. One return takes k updates. The corresponding attracting set has exactly k connected components.',
      facts:{'Integer parameter':r.id,'Polynomial degree':2*r.returns.length,
             'Component counts':r.returns.map(t=>t.k).join(' · '),'Entropy per set':'≥ (log 2) / (2k)'},
      source:'Each gold curve uses 129 certified values of a rescaled return. The proof checks a full rectangle in each panel. Change the integer to see the returns move between centers.'
    })
  },
  precision: {
    label:'Precision',proof:'frontier-cascade',first:64,rows:[],category:'Certified return diagram',
    describe:r=>({
      name:r.id+' components',
      result:r.id>=35 ?
        'Every parameter in this interval rounds to the same binary64 number as 157 other windows. Each window has its own proved component count.' :
        'One component returns to itself after '+r.id+' steps. The return folds a thin box inside itself and permits two independent choices every '+(2*r.id)+' steps.',
      facts:{'Rounded twist':String(r.b),'Longitudinal scale':r.scale.toExponential(3),'Interval width':'2⁻'+String(7*r.id+79).replace(/[0-9]/g,x=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[x]),'Entropy bound':'≥ (log 2) / '+2*r.id},
      source:'The shaded band bounds every transverse start throughout the exact parameter interval. In gold, 65 high-precision samples at the interval midpoint with transverse coordinates zero.'
    })
  }
};

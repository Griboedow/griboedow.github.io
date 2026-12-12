'use strict';

const element = id => document.getElementById(id);
const { cards, drawings } = JSON.parse(element('reference-orbits').textContent);
const select = element('orbit-select');
const phase = element('phase');
const shift = element('shift');
const space = element('space-curve');
const wave = element('voltage-trace');
const presets = document.querySelectorAll('[data-orbit]');
const play = element('run-phase');
const defaults = [0.49, 0.38];
let [yaw, pitch] = defaults;
let samples, card, points, projection, frame, lastTime, angleStart, positionInPeriod;
const text = (id, value) => { element(id).textContent = value; };
const pretty = value => String(value).replaceAll('-', '−');
const four = value => pretty(value.toFixed(4));
const short = (value, places) => value.slice(0, value.indexOf('.') + places + 1);
const superscript = power => String(power).split('').map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]).join('');
function bound(value) {
  // Retain every significant digit of the decimal upper endpoint.
  const [mantissa, exponent] = value.toLowerCase().split('e');
  return exponent ? mantissa + ' × 10' + superscript(exponent) : value;
}

function table(container, rows) {
  const entries = rows.flatMap(([label, value]) => {
    const term = document.createElement('dt');
    const data = document.createElement('dd');
    term.textContent = label;
    data.textContent = value;
    return [term, data];
  });
  const list = element(container);
  if (list.tagName === 'DL') list.replaceChildren(...entries);
  else {
    const dl = document.createElement('dl');
    dl.append(...entries);
    list.replaceChildren(dl);
  }
}

// Decimal fixed point, 64 places. Each slider position is a rational with
// denominator 100. At 100% use the original frozen prediction verbatim.
const unit = 10n ** 64n;
function decimal(s) {
  const [main, exponent = '0'] = s.toLowerCase().split('e');
  const [whole, fraction = ''] = main.split('.');
  const m = BigInt(whole + fraction);
  const power = BigInt(exponent) - BigInt(fraction.length);
  return power >= 0n ? m * unit * 10n ** power : m * unit / 10n ** -power;
}
function interpolate(jets, percent) {
  const position = percent * jets.length;
  const i = Math.min(Math.floor(position / 100), jets.length - 1);
  const local = BigInt(position - i * 100);
  const value = jets[i].reduceRight((v, c) => v * local / 100n + decimal(c), 0n);
  return String(value / unit) + '.' + String(value % unit).padStart(64, '0');
}

function updatePrediction() {
  const a = Number(shift.value);
  const test = a === 100;
  const datum = a === 0;
  const guess = test ? card.precise : datum ? card.beta : interpolate(card.jets, a);
  const offset = (units, places) => pretty((units * a / 10 ** places).toFixed(places));
  text('portion', a + '%');
  element('offsets').replaceChildren(...['Δα = ' + offset(6,5), 'Δm₀ = ' + offset(-35,7), 'Δm₁ = ' + offset(27,7)].map(label => {
    const span = document.createElement('span');
    span.textContent = label;
    return span;
  }));
  text('estimate-label', datum ? 'Starting β' : 'Predicted β · order ' + card.order);
  text('estimate', short(guess, 15) + '…');
  text('validation', test ? 'Attraction verified. The full decimal below has absolute β error ≤ ' + bound(card.displayError) + '.'
    : datum ? 'Interval check at the starting marker.' : 'Numerical estimate. Use Full test to see the independently verified forecast.');
  element('validation').classList.toggle('checked', test || datum);
  element('full-shift').disabled = test;
  const rows = [
    ['Starting β', short(card.beta, 20) + '…'],
    ['First-order estimate', (Number(card.beta) + card.slopes.reduce((sum, d, i) => sum + d * [.006, -.00035, .00027][i], 0) * a / 100).toFixed(14)],
  ];
  if (test) rows.push(
    ['Order 10 · original test', card.prediction],
    ['Order 10 · error bound', '≤ ' + bound(card.error)],
    ['Order ' + card.order + ' · full decimal', card.precise],
    ['Marker enclosure', card.enclosure],
    ['Order ' + card.order + ' · error bound', '≤ ' + bound(card.preciseError)],
    ['Predicted period at marker', card.predictedPeriod],
    ['Period error bound', '≤ ' + bound(card.periodError)],
    ['Taylor steps', card.jets.length],
  );
  else if (!datum) rows.push(['Taylor estimate', short(guess, 18) + '…']);
  table('compare', rows);
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('orbit', card.id);
  url.searchParams.set('shift', a);
  url.hash = 'explore';
  element('orbit-link').href = url.href;
}

function prepare(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2.5);
  const width = Math.round(w * ratio), height = Math.round(h * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const pen = canvas.getContext('2d', { willReadFrequently:true });
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, w, h);
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  return { pen, w, h };
}
function dot(pen, x, y, radius) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.fillStyle = '#ffbc66';
  pen.fill();
  pen.strokeStyle = '#132e39';
  pen.lineWidth = 1.8;
  pen.stroke();
}

function project() {
  const w = space.clientWidth, h = space.clientHeight;
  const sin = Math.sin, cos = Math.cos;
  function rotate(x,y,z) {
    const u = x*cos(yaw) + y*sin(yaw);
    const d = x*sin(yaw) - y*cos(yaw);
    return [u, d*sin(pitch) - z*cos(pitch), d*cos(pitch) + z*sin(pitch)];
  }
  const view = points.map(([x,y,z]) => rotate(x, 5.75*y, .71*z));
  const bounds = [0,1,2].map(i => {
    const values = view.map(p => p[i]);
    const lo = Math.min(...values), hi = Math.max(...values);
    return [(lo+hi)/2, hi-lo];
  });
  const scale = Math.min((w-40)/bounds[0][1], (h-32)/bounds[1][1]);
  projection = view.map(([u,v,z]) => [w/2 + scale*(u-bounds[0][0]), h/2 + scale*(v-bounds[1][0]), (z-bounds[2][0])/bounds[2][1]]);
  // Draw short segments back to front so a nearer strand occludes a farther one.
  const lines = projection.map((from,i) => {
    const to = projection[(i+1) % projection.length];
    const t = .5 + (from[2]+to[2])/2;
    return {from, to, t, color:'hsl(' + (195-34*t) + ', ' + (55+28*t) + '%, ' + (41+36*t) + '%)'};
  }).sort((a,b) => a.t-b.t);
  const {pen} = prepare(space);
  for (const {from,to,t,color} of lines) {
    pen.beginPath(); pen.moveTo(from[0],from[1]); pen.lineTo(to[0],to[1]);
    pen.lineWidth = 1.25 + 1.05*t;
    pen.strokeStyle = color;
    pen.stroke();
  }
  const origin = [32,h-31];
  pen.font = '12px system-ui';
  for (let i=0;i<3;i++) {
    const [dx,dy] = rotate(+(i===0),+(i===1),+(i===2));
    pen.strokeStyle = '#668b99';
    pen.lineWidth = 1;
    pen.beginPath(); pen.moveTo(...origin); pen.lineTo(origin[0]+dx*19, origin[1]+dy*19); pen.stroke();
    pen.fillStyle = '#a6c3ce';
    pen.fillText('xyz'[i], origin[0]+dx*26-3, origin[1]+dy*26+4);
  }
  space.background = pen.getImageData(0,0,space.width,space.height);
}

function drawWave() {
  const {pen,w,h} = prepare(wave);
  const fy = x => h/2 - x*(h-12)/4.8;
  pen.lineWidth = 1;
  for (const level of [-1,0,1]) {
    pen.strokeStyle = level ? '#41616c' : '#678491';
    pen.setLineDash(level ? [4,5] : []);
    pen.beginPath(); pen.moveTo(0,fy(level)); pen.lineTo(w,fy(level)); pen.stroke();
  }
  pen.setLineDash([]);
  pen.beginPath();
  for (let i=0;i<=points.length;i++) pen.lineTo(w*i/points.length,fy(points[i%points.length][0]));
  pen.strokeStyle = '#91e6d5';
  pen.lineWidth = 1.55;
  pen.stroke();
  wave.background = pen.getImageData(0,0,wave.width,wave.height);
}

function markPhase(at) {
  const n = points.length, j = at*n;
  const i = Math.floor(j), u = j-i;
  const interpolateAt = (p,k) => (1-u)*p[i%n][k] + u*p[(i+1)%n][k];
  const ctx = space.getContext('2d'), pen = wave.getContext('2d');
  ctx.putImageData(space.background,0,0);
  pen.putImageData(wave.background,0,0);
  dot(ctx,interpolateAt(projection,0),interpolateAt(projection,1),5.5);
  const w = wave.clientWidth, h = wave.clientHeight;
  pen.lineWidth = 1.3;
  pen.strokeStyle = '#ffbc66';
  pen.beginPath(); pen.moveTo(w*at,0); pen.lineTo(w*at,h); pen.stroke();
  dot(pen, w*at, h/2-interpolateAt(points,0)*(h-12)/4.8, 4.5);
  text('time-readout', 't = ' + (at*card.period).toFixed(2));
}

function redraw() {
  if (!points || !space.clientWidth) return;
  project(); drawWave(); markPhase(Number(phase.value) / 1000);
}
function pause() {
  cancelAnimationFrame(frame);
  frame = lastTime = null;
  play.textContent = 'Play';
}
function tick(time) {
  const delta = lastTime ? Math.min(time - lastTime, 80) : 0;
  lastTime = time;
  const at = positionInPeriod = (positionInPeriod + delta / Math.max(10000, 360*card.peaks)) % 1;
  phase.value = Math.round(at*1000);
  markPhase(at);
  frame = requestAnimationFrame(tick);
}
function changeCard() {
  pause();
  card = cards.find(c => c.id === select.value);
  points = samples.orbits[card.id].map(p => p.map(n => n/samples.scale));
  for (const b of presets) b.setAttribute('aria-pressed', b.dataset.orbit === card.id);
  text('card-name', card.id + ' · starting orbit');
  const knot = card.knot === 'unknot' ? 'Unknot' : card.knot.includes('#') ? 'Composite knot' : 'Torus knot';
  text('knot-name', knot);
  element('standard-knot').setAttribute('d', drawings[card.knot]);
  const rows = [
    ['Voltage peaks', card.peaks], ['Upward returns', card.returns],
    ['Period T', Number(card.period).toFixed(6)],
    ['Mean voltage', card.symmetric ? '0' : pretty(card.mean.toPrecision(4))], ['Voltage range', four(card.xmin) + ' to ' + four(card.xmax)],
    ['Symmetry', card.symmetric ? 'Half-period' : 'Asymmetric'], ['Return radius ρ', card.radius],
  ];
  if (knot !== 'Unknot') rows.unshift(['Knot type', pretty(card.knot)]);
  table('card-values', rows);
  element('open-card').href = 'docs/chua-layer-cards.html#' + card.id.toLowerCase();
  text('open-card','View ' + card.id + ' in the atlas');
  phase.value = 0;
  [yaw,pitch] = defaults;
  updatePrediction(); filterOrbits(); sensitivity(); redraw();
}
function install(data) {
  samples = data;
  const query = new URL(location.href).searchParams;
  select.value = cards.find(c => c.id === query.get('orbit'))?.id || 'A04';
  const position = query.get('shift');
  if (position && /^([0-9]{1,2}|100)$/.test(position)) shift.value = position;
  select.onchange = changeCard;
  for (const b of presets) b.onclick = () => { select.value = b.dataset.orbit; changeCard(); };
  shift.oninput = updatePrediction;
  element('full-shift').onclick = () => { shift.value = 100; updatePrediction(); };
  phase.oninput = () => { pause(); markPhase(Number(phase.value)/1000); };
  play.onclick = () => { if (frame) pause(); else { positionInPeriod = Number(phase.value) / 1000; play.textContent = 'Pause'; frame = requestAnimationFrame(tick); } };
  element('reset-view').onclick = () => { [yaw,pitch] = defaults; redraw(); };
  space.onpointerdown = e => {
    space.setPointerCapture(e.pointerId);
    angleStart = [yaw,pitch,e.clientX,e.clientY];
  };
  space.onpointermove = e => {
    if (!space.hasPointerCapture(e.pointerId) || !angleStart) return;
    yaw = angleStart[0] + (e.clientX-angleStart[2])*.012;
    pitch = angleStart[1] + (e.clientY-angleStart[3])*.012;
    redraw();
  };
  space.onlostpointercapture = () => { angleStart = null; };
  space.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    yaw += (Number(e.key==='ArrowRight') - Number(e.key==='ArrowLeft'))*.12;
    pitch += (Number(e.key==='ArrowUp') - Number(e.key==='ArrowDown'))*.12;
    redraw();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  element('experiment').hidden = false;
  changeCard();
  new ResizeObserver(redraw).observe(space);
  new ResizeObserver(redraw).observe(wave);
}

const loading = document.querySelector('.orbit-loading');
loading.hidden = false;
fetch('/assets/chua-orbits.json').then(response => {
  if (!response.ok) throw new Error('Orbit data unavailable');
  return response.json();
}).then(data => {
  install(data);
  loading.hidden = true;
}).catch(error => {
  element('experiment').hidden = true;
  loading.textContent = 'Could not load the interactive plots. The illustrated cards and the worked example below are still available.';
  console.error(error);
});

function filterOrbits() {
  const count = element('filter-peaks');
  const symmetry = element('filter-symmetry').value;
  const knot = element('filter-knot').value;
  const found=element('found');
  const matches = cards.filter(c => (!count.value || c.peaks === count.valueAsNumber)
    && (!symmetry || c.symmetric === (symmetry==='yes')) && (!knot || c.knot===knot));
  found.replaceChildren(...matches.map(c=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=c.id+' · '+c.peaks;
    button.title=c.knot;
    button.setAttribute('aria-pressed',select.value===c.id);
    button.onclick=()=>{select.value=c.id;changeCard();element('lookup').open=false;select.focus();};
    return button;
  }));
  if (!matches.length) found.textContent='No matching card among these 34 orbits. Other orbits may exist.';
}
// argparse treats a negative exponent such as -1e-8 as an option.
function offsetText(offset) {
  const [mantissa,exponent]=String(offset).split('e-');
  if (!exponent) return String(offset);
  return (offset<0?'-':'')+'0.'+'0'.repeat(Number(exponent)-1)+mantissa.replace(/[-.]/g,'');
}
function sensitivity() {
  const params=['da','dm','dn'].map(id=>element(id).valueAsNumber);
  const beta=Number(card.beta)+params.reduce((total,x,i)=>total+x*card.slopes[i],0);
  const valid=Number.isFinite(beta) && beta>0 && params[0]>-9;
  element('custom-test').hidden=!valid;
  text('linear',valid ? card.id+' · First-order β ≈ '+beta.toPrecision(16)+' · unchecked'
    : 'Enter three small finite offsets giving positive α and β.');
  if (valid) text('forecast-command','python accuracy.py /tmp/roots.json --id '+card.id+' --direction '+
    params.map(offsetText).join(' '));
}
for (const id of ['filter-peaks','filter-knot','filter-symmetry']) element(id).oninput=filterOrbits;
element('clear-filters').onclick=()=>{
  for (const id of ['filter-peaks','filter-knot','filter-symmetry']) element(id).value='';
  filterOrbits();
};
for(const id of ['da','dm','dn']) element(id).oninput=sensitivity;

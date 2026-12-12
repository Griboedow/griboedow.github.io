import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readSource } from './featured.mjs';
import { families } from '../static/frontier-models.js';

export async function addFrontier(html, project, cache, output) {
  const values = JSON.parse(await readSource(cache, project, 'records/frontier-return-view.json'));
  if (values.length!==188 || values.some((r,i) => r.id!==i+5 || r.values.length!==65 ||
      !r.values.every(Number.isSafeInteger) || !(r.scale>0) || !Number.isFinite(r.b))) {
    throw new Error('Bad interval data for the return diagram');
  }
  await writeFile(join(output,'assets','frontier-returns.json'),JSON.stringify(values)+'\n');
  const outcomes = JSON.parse(await readSource(cache,project,'records/frontier-basins.json'));
  if (outcomes.length!==8 || outcomes.some((r,i)=>r.id!==i+1 || r.values.length!==551 ||
      !r.values.every(Number.isSafeInteger) || !r.entry)) throw new Error('Bad basin graph');
  await writeFile(join(output,'assets','frontier-basins.json'),JSON.stringify(outcomes)+'\n');
  const integers = JSON.parse(await readSource(cache,project,'records/frontier-integers.json'));
  if (!integers.some(r=>r.id===33043) || integers.some(r=>!Number.isSafeInteger(r.id) ||
      r.returns.length<2 || r.returns.length>4 || r.returns.some(circle=>
      circle.values.length!==129 || !circle.values.every(q=>Number.isSafeInteger(q) && Math.abs(q)<=1000000)))) {
    throw new Error('Bad simultaneous polynomial returns');
  }
  await writeFile(join(output,'assets','frontier-integers.json'),JSON.stringify(integers)+'\n');
  const controls = Object.entries(families).map(([field, design]) => {
    if (!project.entries.has('docs/'+design.proof+'.md')) throw new Error('Missing proof for '+field);
    return '<button type="button" aria-pressed="'+(field==='shells')+'" data-study="'+field+'">'+design.label+'</button>';
  }).join('');
  const viewer = [
    '<section class="frontier" id="viewer" aria-label="Interactive attractors and return diagrams" hidden>',
    '<div class="fr-tabs" role="group" aria-label="Choose a study">'+controls+'</div>',
    '<div class="fr-work">',
    '<div class="fr-image">',
    '<div class="fr-selection"><button id="fr-prev" aria-label="Previous example">←</button>',
    '<select aria-label="Choose an example" id="fr-case"></select>',
    '<button id="fr-next" aria-label="Next example">→</button></div>',
    '<canvas id="fr-view" width="720" height="720" tabindex="0" aria-label="Drag to rotate. Use the arrow keys to turn, plus and minus to zoom."></canvas>',
    '<div class="fr-tools" id="fr-tools"><button id="fr-spin" aria-pressed="false">Rotate</button>',
    '<button id="fr-less" aria-label="Zoom out">−</button><button id="fr-more" aria-label="Zoom in">+</button>',
    '<button id="fr-reset">Reset</button><button id="fr-compare" hidden>Compare</button><button id="fr-spot" hidden>Signal</button></div>',
    '<div id="fr-scale" hidden><label for="fr-range">Components</label><input id="fr-range" type="range" min="5" max="192" step="1"><output id="fr-k"></output></div>',
    '<div id="fr-bits" hidden role="group" aria-label="Round each input once to binary64">',
    '<button data-bit="1">0.1</button><button data-bit="2">0.2</button><button data-bit="4">0.3</button></div>',
    '<small id="fr-caption"></small></div>',
    '<section class="fr-notes" aria-live="polite" aria-atomic="true">',
    '<span id="fr-category"></span><h2 id="fr-name"></h2><p id="fr-result"></p><dl id="fr-facts"></dl>',
    '<div id="fr-sampling"></div><div class="fr-links"><a id="fr-proof" href="frontier-projection-shells.html">Read the proof</a>',
    '<a id="fr-permalink" href="#viewer">Link to this view</a></div></section>',
    '</div></section>',
    '<p role="status" id="fr-error" hidden>Interactive samples are unavailable. All proofs and reproduction commands are below.</p>'
  ].join('');
  const anchor = html.indexOf('<h2 ');
  if (anchor<0) throw new Error('Missing proof list after viewer');
  return html.slice(0,anchor)+viewer+html.slice(anchor);
}

export function addLoopTest(html) {
  const anchor = html.indexOf('<h2 ');
  if (anchor<0) throw new Error('Missing loop threshold');
  const controls = `<section class="joint" id="experiment" aria-label="Joint loop test" hidden>
    <div class="jt-head"><strong>Carry the same labels around several loops</strong>
      <label>Threshold <select id="jt-size"><option>2</option><option selected>3</option><option>4</option></select></label></div>
    <div class="jt-field">
      <div class="jt-pair">
        <div><span>Space A</span><strong id="jt-left"></strong><canvas aria-hidden="true" id="jt-even" width="512" height="512"></canvas></div>
        <div><span>Space B</span><strong id="jt-right"></strong><canvas aria-hidden="true" id="jt-odd" width="512" height="512"></canvas></div>
      </div>
      <div id="jt-legend"></div>
      <button id="jt-align" type="button" aria-pressed="false">Match the labels</button>
    </div>
    <div class="jt-actions">
      <div class="jt-head"><strong>Loop directions</strong><label>Return shift <select id="jt-rule">
        <option value="0">Zero</option><option value="1">Last bit</option></select></label></div>
      <div role="group" id="jt-loops" aria-label="Toggle binary loop directions"></div>
      <div class="jt-out" aria-live="polite" aria-atomic="true"><strong id="jt-status"></strong><div id="jt-detail"></div></div>
      <div class="jt-links"><button id="jt-add">Add a direction</button><button id="jt-clear">Clear</button><a id="jt-link" href="#experiment">Link to this test</a></div>
    </div></section>`;
  return html.slice(0,anchor)+controls+html.slice(anchor);
}

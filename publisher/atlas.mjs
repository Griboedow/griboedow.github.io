import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { escape } from './layout.mjs';
import { prefetchSourceFiles } from './sources.mjs';
import { readSource } from './featured.mjs';
import { decode, sample } from '../static/attractor-maps.js';

const labels = {solenoid:'Solenoids', graph:'Rough tori', lace:'Fractal sections'};

export async function addAtlas(html, project, cache, output) {
  const path = 'records/atlas.json';
  if (!project.files.has(path)) throw new Error('Missing attractor registry');
  const registry = JSON.parse(await readSource(cache, project, path));
  const {schema, rows, counts, alternates} = registry;
  if (schema !== 1 || alternates.some(key => !/^[a-z0-9-]+$/.test(key))) throw new Error('Unknown registry');
  const sources = alternates.map(key => 'records/atlas-trials/'+key+'.json');
  const geometryFile = 'records/atlas-geometries.json', referenceFile = 'records/atlas-reference.json';
  await prefetchSourceFiles(cache, project, [...sources,geometryFile,referenceFile]);
  const geometry = JSON.parse(await readSource(cache, project, geometryFile));
  const reference = JSON.parse(await readSource(cache, project, referenceFile));
  const extra = (await Promise.all(sources.map(async file => JSON.parse(await readSource(cache, project, file))))).flat();
  const ids = new Set();
  for (const raw of [...rows,...extra]) {
    const row = decode(raw);
    if (!Object.hasOwn(labels,row.family) || ids.has(row.id) || !/^[a-z0-9-]+$/.test(row.id) ||
        !row.theorem || !row.rate || !row.entropy || !sample(row, 128).every(Number.isFinite)) {
      throw new Error('Bad attractor entry '+row.id);
    }
    ids.add(row.id);
  }
  const proofs = {};
  for (const key of Object.keys(labels)) {
    if (rows.concat(extra).filter(row => row.family === key).length !== counts[key]) throw new Error('Incomplete family '+key);
    proofs[key] = project.entries.get('docs/atlas-'+key+'.md').url;
  }
  const witnesses = new Set(geometry);
  if (geometry.length !== witnesses.size || geometry.some(id=>!ids.has(id)) || rows.some(r=>!witnesses.has(r.id))) {
    throw new Error('Bad geometry representatives');
  }
  for (const row of rows) {
    const coords = sample(row,4096);
    for (const [j,i] of [0,1,100,4095].entries()) {
      for (let k=0;k<3;k++) {
        if (!(Math.abs(coords[3*i+k]-reference[row.id][j][k])<1e-10)) throw new Error('Sample mismatch '+row.id);
      }
    }
  }
  const data = {rows, labels, proofs, counts, geometry};
  await writeFile(join(output,'assets/atlas.json'), JSON.stringify(data));
  await writeFile(join(output,'assets/atlas-trials.json'), JSON.stringify(extra));
  const index = project.entries.get('docs/atlas.md').url;
  const lean = project.entries.get('docs/atlas-models.md').url;
  const audit = project.entries.get('docs/attraction-audit.md').url;
  const controls = Object.entries(labels).map(([key,title]) =>
    `<button type="button" data-family="${key}" aria-pressed="${key==='solenoid'}">${title}</button>`).join('');
  const fallback = Object.keys(labels).map(key => `<a href="${escape(proofs[key])}">${labels[key]}</a>`).join(' · ');
  const view = `<section class="atlas" id="explore" aria-labelledby="atlas-heading">
    <h2 id="atlas-heading">Which shapes really attract?</h2>
    <p class="atlas-lead">Explore ${rows.length} selected examples from ${ids.size.toLocaleString('en-US')} parameter sets. Lean checks attraction, mixing, dense periodic points and positive entropy for each map. The sets include <a href="${escape(index)}#how-many-shapes-are-different">at least ${geometry.length} distinct geometries</a>.</p>
    <div id="atlas-fallback"><p>${fallback}</p></div>
    <div id="atlas-app" hidden>
      <div class="atlas-tabs" role="group" aria-label="Family">${controls}</div>
      <div class="atlas-body">
        <div class="atlas-plot">
          <canvas id="atlas-view" width="800" height="800" tabindex="0" role="img" aria-describedby="atlas-hint"></canvas>
          <div class="atlas-tools"><button id="atlas-spin" type="button" aria-pressed="false">Rotate</button>
            <button id="atlas-reset" type="button">Reset view</button>
            <a id="atlas-share" href="#explore">Case link</a></div>
          <small id="atlas-hint">Drag or use arrow keys to turn the view.</small>
        </div>
        <div class="atlas-info">
          <div class="atlas-switch"><button type="button" id="atlas-prev" aria-label="Previous example">←</button>
          <select aria-label="Example" id="atlas-list"></select><button type="button" id="atlas-next" aria-label="Next example">→</button></div>
          <div aria-live="polite" aria-atomic="true">
            <h3 id="atlas-name"></h3><p id="atlas-theorem"></p>
            <button type="button" id="atlas-pair" hidden></button>
          </div>
          <dl><div><dt>Entropy</dt><dd id="atlas-entropy"></dd></div><div><dt>Contraction ≤</dt><dd id="atlas-rate"></dd></div></dl>
          <a id="atlas-proof" href="${escape(proofs.solenoid)}">Read the proof →</a>
          <p id="atlas-type"></p>
          <label class="atlas-more">Browse <select id="atlas-all" aria-label="Cases to include">
            <option value="named">Selected</option><option value="geometry">Distinct geometries</option><option value="all">All settings</option>
          </select></label><small id="atlas-error" role="status"></small>
        </div>
      </div>
      <div id="atlas-strip" aria-label="Preview nearby cases" role="group"></div>
      <div class="atlas-details"><details><summary>Exact parameters and certificate</summary>
      <p id="atlas-explain"></p><pre id="atlas-params"></pre></details>
      <small id="atlas-date"></small></div>
    </div>
    <nav class="atlas-links" aria-label="Attractor proofs">
      <a href="${escape(index)}">Case tables</a><a href="${escape(proofs.lace)}#one-cube-is-enough">Move one cube</a>
      <a href="${escape(lean)}">Proofs in Lean</a>
      <a href="${escape(audit)}">Earlier portraits and open questions</a></nav>
    </section>`;
  const marker = '<h2 id="portrait-gallery">';
  if (!html.includes(marker)) throw new Error('Gallery anchor missing');
  return html.replace(marker, () => view+marker);
}

export function addCubeDemo(html) {
  const marker='<h2 id="one-cube-is-enough">One cube is enough</h2>';
  if (!html.includes(marker)) throw new Error('Missing cube comparison section');
  return html.replace(marker,marker+`
    <section id="cube-demo" aria-label="One-cube experiment" hidden>
      <p>Each dot represents one cube. A line marks contact through a face. Move the orange cube and watch the number of independent loops as the pattern repeats.</p>
      <div class="cube-views">
        <figure><canvas id="cube-whole" width="800" height="630" aria-label="First-level graph along the three axes" role="img"></canvas><figcaption>All contacts in 3D</figcaption></figure>
        <figure><canvas id="cube-detail" width="800" height="630" role="img"></canvas><figcaption>Central patch at z = 0</figcaption></figure>
      </div>
      <div class="cube-action"><button type="button" id="cube-move">Move the cube one step</button>
        <label for="cube-mesh">Mesh <output id="cube-m" for="cube-mesh"></output>
          <input type="range" min="7" max="101" step="2" value="9" id="cube-mesh">
        </label>
      </div>
      <div aria-live="polite">
        <strong id="cube-state"></strong>
        <div>Independent loops at levels 1 to 4</div><div id="cube-counts"></div>
        <p id="cube-result"></p>
        <div class="cube-bound">Both maps have <b id="cube-k"></b> branches. From any common start, every coordinate differs by at most <b id="cube-bound"></b> at every step.</div>
      </div>
    </section>`);
}

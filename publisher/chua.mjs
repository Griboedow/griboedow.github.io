import { knotDiagrams } from './chua-knots.mjs';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readSource } from './featured.mjs';
import { escape, projectUrl } from './layout.mjs';
import { chuaData } from './chua-data.mjs';
import { prefetchSourceFiles } from './sources.mjs';

// Keep the cards and the error plot readable without an external image host.
export async function chuaFigures(project, cache, output) {
  const plots = [...project.files].filter(p => /^docs\/assets\/chua-layer-cards\/(?:[AESP]\d\d|overview)\.png$/.test(p));
  const charts = ['errors', 'branch'].map(name => 'results/chua-layer-forecast/' + name + '.svg');
  await prefetchSourceFiles(cache, project, [...plots, ...charts]);
  const folder = join(output, 'assets', 'chua');
  await mkdir(folder, {recursive:true});
  for (const plot of plots) {
    const bytes = await readSource(cache, project, plot);
    await writeFile(join(folder, plot.split('/').pop()), bytes);
  }
  // Serve only the geometry and labels emitted by the two plot scripts.
  const allowed = /<\/?(?:svg|title|desc|g|circle|path|rect|text)\b(?:\s+(?:xmlns|width|height|viewBox|role|aria-labelledby|id|font-family|font-size|font-weight|text-anchor|x|y|cx|cy|d|r|rx|fill|stroke|stroke-width|stroke-dasharray|stroke-linecap|stroke-linejoin)="[^"<>]*")*\s*\/?>/g;
  for (const chart of charts) {
    const svg = (await readSource(cache, project, chart)).toString('utf8');
    if (svg.replace(allowed,'').includes('<') || /url\s*\(|&|\\/i.test(svg)) throw new Error('Unexpected Chua plot markup');
    await writeFile(join(folder,chart.split('/').pop()),svg);
  }
  const raw = 'https://raw.githubusercontent.com/Griboedow/' + project.repo + '/' + project.sha + '/';
  return html => charts.reduce((page, path) => page.replaceAll(raw + path, '/assets/chua/' + path.split('/').pop()), html)
    .replaceAll(raw + 'docs/assets/chua-layer-cards/', '/assets/chua/');
}

export function linkCards(html, root) {
  return html.replace(/<h2 id="[aesp]\d\d">([AESP]\d\d)<\/h2>/g, (heading, id) =>
    heading + `<a href="${root}?orbit=${id}&amp;shift=100#explore">Rotate ${id} and predict its next setting</a>`);
}

// Keep the tour, links and numerical example available when scripts are off.
export async function chuaOverview(readme, project, output, cache, figures) {
  const root = projectUrl(project.repo);
  const cards = await chuaData(project, cache, output);
  const drawings = await knotDiagrams(project,cache);
  if (!cards.every(c => Object.hasOwn(drawings, c.knot))) throw new Error('Missing standard knot diagram');
  const options = cards.map(c => `<option value="${escape(c.id)}"${c.id === 'A04' ? ' selected' : ''}>${escape(c.id)} · ${c.peaks} peaks</option>`).join('');
  const choices = [['A04','25 peaks'],['A01','25 peaks'],['P85','85 peaks'],['E09','11 peaks']];
  const presets = choices.map(([id,text]) => `<button type="button" data-orbit="${id}" aria-pressed="${id === 'A04'}">${id} <span>· ${text}</span></button>`).join('');
  const tour = `<section class="orbit-lab" id="explore" aria-label="Interactive Chua orbit and parameter forecast">
  <div class="orbit-intro">
    <strong>Can you tell a knot by counting peaks?</strong> Compare A04 and A01. Each has 25 voltage peaks, yet only A04 is knotted.
    <a href="${root}docs/chua-layer-cards.html#choose-a-family">Browse all 34 cards</a>
  </div>
  <div id="experiment" hidden>
    <div class="scope">
      <div class="scope-nav">
        <label><span>Orbit</span> <select id="orbit-select">${options}</select></label>
        <div class="orbit-choices">${presets}</div>
      </div>
      <details id="lookup">
        <summary>Find an orbit by peak count, symmetry or knot</summary>
        <div class="find-controls">
          <label>Peaks <input id="filter-peaks" type="number" step="1" min="1" inputmode="numeric" placeholder="Any"></label>
          <label>Symmetry <select id="filter-symmetry"><option value="">All</option><option value="yes">Half-period</option><option value="no">Asymmetric</option></select></label>
          <label>Knot <select id="filter-knot"><option value="">All</option>${[...new Set(cards.map(c=>c.knot))].map(k=>`<option>${escape(k)}</option>`).join('')}</select></label>
          <button type="button" id="clear-filters">Reset</button>
        </div>
        <div class="selection" id="found" aria-live="polite"></div>
        <a href="${root}results/chua-peak-search/README.html">Search beyond the 34 illustrated examples</a>
      </details>
      <div class="scope-main">
        <div class="projection">
          <canvas id="space-curve" tabindex="0" role="img" aria-label="Three-dimensional orbit. Drag or use arrow keys to rotate.">Projection of one full period of the orbit.</canvas>
          <div class="view-controls"><span>Drag to rotate</span><button type="button" id="reset-view">Reset view</button></div>
        </div>
        <div class="orbit-card" aria-live="polite">
          <div class="orbit-heading">
            <div><div class="scope-label" id="card-name"></div><strong id="knot-name"></strong></div>
            <svg viewBox="0 0 110 100" role="img" aria-label="Standard knot diagram, distinct from the circuit trajectory"><path id="standard-knot" fill="none" stroke="#ffbc66" stroke-linecap="round" stroke-width="2.4" stroke-linejoin="round"/></svg>
          </div>
          <dl id="card-values"></dl>
          <a id="open-card" href="${root}docs/chua-layer-cards.html#a04">View illustrated card</a>
        </div>
      </div>
      <div class="wave-controls">
        <button id="run-phase" type="button">Play</button>
        <label for="phase">Voltage x(t) · one period</label>
        <span id="time-readout"></span>
      </div>
      <div class="wave-wrap">
        <canvas id="voltage-trace" role="img" aria-label="Voltage x over one period. The dashed lines mark the diode thresholds."></canvas>
        <input type="range" min="0" max="1000" value="0" id="phase" aria-label="Position in the period">
      </div>
    </div>
    <div class="forecast">
      <div class="forecast-head"><strong>Where will the orbit move?</strong><a id="orbit-link" href="#explore">Link to this example</a></div>
      <p>The plots above show the starting orbit. Move the slider to vary α and both diode slopes together. The calculation predicts the β that keeps the selected return multiplier fixed.</p>
      <div class="motion">
        <label for="shift">Circuit change <output id="portion" for="shift">100%</output></label>
        <input type="range" min="0" max="100" step="1" value="100" id="shift">
        <button type="button" id="full-shift">Full test</button>
      </div>
      <div class="parameters" id="offsets"></div>
      <div class="outcome" aria-live="polite">
        <div class="estimate"><span id="estimate-label">Predicted β</span><strong id="estimate"></strong></div>
        <div id="validation"></div>
      </div>
      <details id="sensitivity">
        <summary>Try my own parameter change</summary>
        <p>Enter small changes from α = 9, m₀ = −8/7 and m₁ = −5/7 with γ = 0. This separate estimate uses the local derivatives at the starting orbit. It can miss a narrow window.</p>
        <div class="find-controls">
          <label>Δα <input id="da" type="number" step="any" value="0.006"></label>
          <label>Δm₀ <input id="dm" type="number" step="any" value="-0.00035"></label>
          <label>Δm₁ <input id="dn" type="number" step="any" value="0.00027"></label>
        </div>
        <p id="linear" aria-live="polite"></p>
        <div id="custom-test">
          <a href="${root}results/chua-layer-forecast/README.html#start-with-integer-input-only">Generate the base orbits</a>, then run this independent higher-order check from the same directory.
          <pre id="forecast-command"></pre>
        </div>
      </details>
      <details id="precision">
        <summary>Full precision and method</summary>
        <p>Start at α = 9, m₀ = −8/7, m₁ = −5/7 and γ = 0. The full test adds (0.006, −0.00035, 0.00027) to (α, m₀, m₁). A marker fixes one multiplier of the signed half return for a symmetric orbit or the full return otherwise. The radius ρ measures attraction over a full period.</p>
        <div id="compare"></div>
        <p>The interval checks cover the endpoints. Between them the slider evaluates local Taylor polynomials. The displayed curve uses numerical samples with separate axis scales. The knot name comes from a separate diagram calculation on the member shown in the historical atlas.</p>
        <a href="${root}docs/chua-layer-forecast.html#the-rule">Derivation</a> · <a href="${root}results/chua-layer-forecast/README.html">Data and reproduction</a> · <a href="${root}research/chua_layer_atlas/ISOTOPY.html">Knot certificate</a>
      </details>
    </div>
  </div>
  <p class="orbit-loading" hidden role="status">Loading orbit samples…</p>
  <script type="application/json" id="reference-orbits">${JSON.stringify({cards,drawings}).replaceAll('<','\\u003c')}</script>
  </section>`;
  const start = /<p><a href="[^"]*#explore">[^<]*<\/a>[^<]*<a [^\n]*?<\/p>/;
  const gallery = /<h2 id="reading-the-atlas">[\s\S]*?<\/h2>\s*<p>[\s\S]*?<\/p>/;
  const links = `<nav class="lab-links" aria-label="Read the study"><a class="sim-cta" href="${root}results/chua-torus/README.html#torus">Choose a knot</a><a href="${root}results/chua-growth/EXPONENTIAL.html#growth">Decode a knot</a><a href="${root}results/chua-design/README.html#design">Find an orbit</a><a href="${root}results/chua-signal/README.html#signal">Analyze voltage</a><a href="${root}results/chua-genealogy/README.html#genealogy">Compare families</a><a href="${root}docs/chua-simulator.html">Simulate my circuit</a><a href="#a-test-with-85-peaks">Worked example</a><a href="${root}docs/chua-layer-forecast.html">How it works</a><a href="${root}research/chua_layer_atlas/BRANCH.html">Why a forecast stops</a><a href="#reproducibility">Run the code</a></nav>`;
  // The cover links to a live version of the same orbit on GitHub.
  const cover = /<p><a href="[^"]*orbit=A04[^"]*"><img [^>]+><\/a><\/p>/;
  const article = readme.replace(cover, '').replace(start, () => links + tour).replace(gallery, intro => intro + figures);
  if (!article.includes(tour) || !article.includes(figures)) throw new Error('Missing Chua tour or atlas placement in README');
  return article;
}

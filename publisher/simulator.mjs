// The introduction and the guide remain accessible without browser scripts.
function field(name, label, value, title) {
  return `<label><span>${label}</span><input type="text" name="${name}" value="${value}" aria-label="${title}" title="${title}" autocomplete="off" spellcheck="false" maxlength="40" required></label>`;
}
const preset = (name, label) => `<button type="button" data-preset="${name}">${label}</button>`;
const panel = `<section id="simulate" aria-label="Chua circuit simulation">
<noscript>Enable JavaScript to run the simulator. The experiments and Python example below work as a reading guide.</noscript>
<div id="sim-ui" hidden>
<form id="settings">
<div class="examples"><span>Try</span>${preset('scroll','Double scroll')}${preset('four','Four peaks')}${preset('right','Right lobe')}${preset('left','Left lobe')}${preset('outer','Outer cycle')}</div>
<fieldset><legend>Circuit</legend>
<div class="inputs">
${field('alpha','α','9','Alpha, capacitance ratio')}${field('beta','β','100/7','Beta, current feedback')}${field('gamma','γ','0','Gamma, inductor loss')}${field('m0','m₀','-8/7','Inner diode slope')}${field('m1','m₁','-5/7','Outer diode slope')}
</div></fieldset>
<fieldset><legend>Initial state and time</legend>
<div class="inputs">
${field('x','x₀','0.7','Initial first voltage')}${field('y','y₀','0','Initial second voltage')}${field('z','z₀','0','Initial inductor current')}${field('settle','Discard','200','Transient time, 0 to 5000')}${field('duration','Show','80','Displayed time, 1 to 1000')}
</div></fieldset>
<div class="actions"><button type="submit" id="run">Run simulation</button><button type="button" id="invert">Invert start</button>
<a href="chua-faq.html#circuit-parameters">Parameter guide</a></div>
<small>Use decimals or fractions such as −8/7. Times are dimensionless.</small>
</form>
<p id="progress" role="status"></p>
<div id="simulation" hidden>
<div class="display">
<div class="plots-top"><strong id="headline"></strong><label>Axes <select id="axes"><option value="xy">x, y</option><option value="xz">x, z</option><option value="yz">y, z</option><option value="3d">3D</option></select></label></div>
<div id="traces">
<canvas id="portrait" role="img" aria-label="Phase portrait"></canvas>
<div class="legend"><span>Voltage x(t)</span><span id="probe"></span></div>
<canvas id="signal" role="img" aria-label="Voltage versus time"></canvas>
<input type="range" id="cursor" min="0" max="1" value="0" step="1" aria-label="Inspect a moment on both plots">
<div class="legend"><span id="start-time"></span><span id="end-time"></span></div>
</div></div>
<div id="diagnostics">
<div id="readings"></div>
<p id="interpretation"></p>
<details id="fixed"><summary>Equilibria and linear stability</summary><div id="equilibria"></div></details>
<details id="replay" hidden><summary>Check this orbit and identify its knot in Python</summary>
<p>Run from the repository root in an activated Python 3.12 environment. The trial crossing comes from the trace. If the check succeeds, compare the period and section counts with the plot. A failed check is inconclusive.</p>
<pre id="commands"></pre><a href="#check-a-candidate-orbit">How to interpret the check</a></details>
<div class="actions"><a id="share" href="#simulate">Link to this run</a><button type="button" id="save">Download CSV</button><a href="../results/chua-signal/README.html#signal">Analyze a CSV</a><a href="chua-faq.html#running-a-simulation">Help with the result</a></div>
</div></div></div></section>`;

export function simulator(article) {
  const pattern = /<p><a href="[^"]*#simulate">[^<]*<\/a>[^\n]*?<\/p>/;
  if (!pattern.test(article)) throw new Error('Missing simulator introduction');
  return article.replace(pattern, () => panel);
}

// Build ordinary links so the full question list also works without scripts.
export function questions(article) {
  const marker = '<h2 id="circuit-parameters">';
  const links = [...article.matchAll(/<h3 id="([^"]+)">([^<]+)<\/h3>/g)];
  if (links.length < 20 || !article.includes(marker)) throw new Error('Missing Chua questions');
  const list = links.map(([,id,title])=>`<li><a href="#${id}">${title}</a></li>`).join('');
  return article.replace(marker, () => `<details id="question-index"><summary>All ${links.length} questions</summary><ol>${list}</ol></details>` + marker);
}

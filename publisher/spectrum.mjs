import { levelAt, prefixAt, plotPoint } from '../static/spectrum.js';

function curve(t) {
  const ticks = [200, 210, 220, 230, 240, 250].map(value =>
    `<text x="${plotPoint(value)[0]}" y="190" text-anchor="middle">${(value / 100).toFixed(1)}</text>`);
  const points = Array.from({ length: 101 }, (_, i) =>
    plotPoint(200 + i / 2).map(v => v.toFixed(2)).join(',')).join(' ');
  const [x, y] = plotPoint(t);
  return `<svg id="level-curve" viewBox="0 0 340 226" role="img"
    aria-label="For response dimensions above 2 the dimension of the ratio set decreases from a limit of two thirds to zero at 2.5.">
    <text x="14" y="21" class="lv-axis">Dimension of the ratio set (x)</text>
    <path d="M42 36H319M42 103H319M42 170H319" stroke="#42616b" fill="none"/>
    <g text-anchor="end"><text x="32" y="41">2/3</text><text x="32" y="108">1/3</text><text x="32" y="175">0</text></g>
    ${ticks.join('')}
    <text x="180" y="214" text-anchor="middle" class="lv-axis">Response dimension (t)</text>
    <polyline points="${points}" stroke="#83e1c8" stroke-width="2.7" fill="none"/>
    <circle cx="42" cy="36" r="3.7" stroke="#83e1c8" stroke-width="2" fill="#112f3a"/>
    <path id="level-guide" d="M42 ${y}H${x}V170" stroke="#ffc588" stroke-width="1.5" stroke-dasharray="4 4" fill="none"/>
    <circle id="level-dot" cx="${x}" cy="${y}" r="6" fill="#ffbc75" stroke="#112f3a" stroke-width="2"/>
  </svg>`;
}

export function addSpectrum(html) {
  const anchor = html.search(/<h2\b[^>]*>9\.1\b/);
  if (anchor < 0) throw new Error('Missing Section 9.1 for the spectrum reader');
  const level = levelAt(230);
  const initial = prefixAt(level, 0);
  const bits = initial.digits.map((bit, i) =>
    `<span class="lv-${level.kinds[i].kind}">${bit}</span>`).join('');
  const choices = [210, 220, 230, 250].map(t =>
    `<button type="button" data-level="${t}">${(t / 100).toFixed(2)}</button>`).join('');
  const bound = (part, value) =>
    `<span class="lv-fraction"><span id="level-${part}">${value}</span><span class="lv-sr"> / </span><span data-denominator>${initial.denominator}</span></span>`;
  const reader = `<section id="levels" aria-labelledby="level-title">
    <div class="lv-top">
      <div class="lv-heading"><h2 id="level-title">Explore the spectrum</h2><a href="#thm-full-spectrum">Theorem 9.2</a></div>
      <div class="lv-pair">
        <div class="lv-dial">
          <div class="lv-row"><label for="level-target">Response dimension <i>t</i></label>
            <output id="level-t" for="level-target">2.30</output></div>
          <div data-interactive hidden>
            <input id="level-target" type="range" min="2.01" max="2.50" step="0.01" value="2.30">
            <div class="lv-presets" role="group" aria-label="Example dimensions">${choices}</div>
          </div>
          <div class="lv-math">α = 2/3 <span aria-hidden="true">·</span> x = 2/(t − 1) − 4/3</div>
          <div class="lv-row"><span>Ratio set dimension <i>x</i></span>
            <span class="lv-number"><strong id="level-x">${level.fraction}</strong> <span id="level-approx">≈ ${level.x.toFixed(4)}</span></span></div>
          <p id="level-summary">The long-run fraction of free digits equals the dimension of this level.</p>
        </div>
        ${curve(level.t)}
      </div>
    </div>
    <div class="lv-bottom">
      <div class="lv-heading">
        <h3>Binary digits of λ − 1</h3>
        <label data-interactive hidden>Show <select id="level-depth"><option value="12">12 bits</option><option value="24" selected>24 bits</option><option value="36">36 bits</option></select></label>
      </div>
      <div class="lv-legend">
        <span class="lv-fixed">Fixed</span><span class="lv-control">Control</span><span class="lv-free">Free</span>
        <strong id="level-free">${level.free} of ${level.depth} bits free</strong>
      </div>
      <div id="level-bits" role="group" aria-label="Fractional digits in order">${bits}</div>
      <p id="level-fallback">This 24-bit example shows the first of ${level.count} possible prefixes for <i>t</i> = 2.30.</p>
      <div class="lv-navigate" data-interactive hidden>
        <div>Flip a free bit to choose a prefix.<br><button type="button" id="level-alternate" hidden>Switch between the two control codes</button></div>
        <div class="lv-step"><button type="button" id="level-previous" aria-label="Previous prefix">←</button>
          <span id="level-rank">1 of ${level.count}</span>
          <button type="button" id="level-next" aria-label="Next prefix">→</button>
        </div>
      </div>
      <div id="level-interval" aria-label="Strict frequency ratio bounds">
        ${bound('lo', initial.lower)} <span>&lt; λ &lt;</span> ${bound('hi', initial.upper)}
      </div>
      <div id="level-announcement" class="lv-sr" role="status" aria-atomic="true"></div>
      <p class="lv-note">Each interval contains uncountably many irrational ratios with the chosen dimension. The bounds come from a finite prefix. The dimension follows from the infinite construction in <a href="#thm-full-spectrum">the proof</a>.</p>
    </div>
  </section>`;
  return html.slice(0, anchor) + reader + html.slice(anchor);
}

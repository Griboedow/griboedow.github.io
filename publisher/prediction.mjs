import { chart, rates } from '../static/prediction.js';

export function addPrediction(html) {
  const pos = html.indexOf('<p><a id="thm-prediction"');
  if (pos < 0) throw new Error('Missing prediction theorem');
  const h = 8*Math.PI/9;
  const [full,gap]=rates(h);
  const panel = `<section id="prediction-rate" aria-labelledby="pr-title">
    <h2 id="pr-title">When slower sampling helps</h2>
    <p>Compare the two signals in (25.1). The vertical axis gives the limiting <i>m</i>-th root of the optimal error. Lower means faster improvement per reading. At the same sample count, larger steps cover more time.</p>
    <div class="pr-chart">
      <div class="pr-values">
        <div>Full band<output id="pr-full" for="pr-step">${full.toFixed(6)}</output></div>
        <div>Central gap<output id="pr-gap" for="pr-step">${gap.toFixed(6)}</output></div>
      </div>
      <svg id="pr-plot" viewBox="0 0 510 248" role="img" aria-label="Prediction rate versus sample spacing. The dashed full-band curve reaches one at π/2. With the gap, the solid curve dips until 8π/9 and reaches one at π.">${chart(800,true)}</svg>
    </div>
    <div class="pr-bar"><label for="pr-step">Sample spacing <i>h</i></label><output id="pr-h" for="pr-step">${h.toFixed(4)}</output></div>
    <input type="range" id="pr-step" min="405" max="990" value="800" step="1">
    <div class="pr-bar"><div class="pr-presets">
      <button type="button" data-spacing="450">π/2</button><button type="button" data-spacing="800">8π/9</button><button type="button" data-spacing="900">π</button>
    </div><label><input id="pr-zoom" type="checkbox" checked> Zoom near 1</label></div>
    <p id="pr-note" role="status">Only the signal with a frequency gap still permits exponentially accurate forecasts.</p>
  </section>`;
  return html.slice(0,pos)+panel+html.slice(pos);
}

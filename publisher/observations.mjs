export function addObservationTest(html, page) {
  const pos = html.indexOf('<h2 ');
  if (pos<0) throw new Error('Missing observation proof');
  const pair = page==='three';
  const family=page==='five';
  const markup = family ? `
    <div class="ob-pickers">
      <label>Types<select id="ob-prime"><option>3</option><option selected>5</option><option>7</option></select></label>
      <label>Threshold<select id="ob-order"><option>2</option><option selected>3</option><option>4</option><option>5</option><option>6</option></select></label>
    </div>
    <div class="ob-panel">
      <div id="ob-classes"></div>
      <div class="ob-legend" id="ob-legend"></div>
    </div>
    <div class="ob-foot">
      <div class="ob-buttons"><button id="ob-less">Remove a loop</button><button id="ob-more">Add a loop</button></div>
      <div id="ob-result" role="status" aria-atomic="true"></div>
      <div class="ob-note">This tests the finite permutations. For the hyperbolic realization the prime must also exceed a constant depending on the base.</div>
    </div>` : pair ? `
    <div class="ob-pickers">
      <label>First loop<select id="ob-one"></select></label>
      <label>Second loop<select id="ob-two"></select></label>
    </div>
    <div class="ob-panel">
      <div class="ob-charts">
        <div><span>Points</span><strong id="ob-p"></strong><div id="ob-pic-p"></div></div>
        <div><span>Lines</span><strong id="ob-l"></strong><div id="ob-pic-l"></div></div>
      </div>
      <div class="ob-legend" id="ob-legend">Follow each central label to its two returns. Bright rows stay fixed on both trips.</div>
    </div>
    <div class="ob-foot">
      <div id="ob-result" role="status" aria-atomic="true"></div>
      <div class="ob-buttons"><button id="ob-reveal"></button><button id="ob-next">Random pair</button></div>
      <div class="ob-presets"><span>Try</span><button data-loops="A,B">Different counts</button>
        <button data-loops="A,C">Hidden difference</button><button data-loops="A,A">A match</button></div>
    </div>` : `
    <div class="ob-pickers"><strong>Change the sampling times</strong><span id="ob-length"></span></div>
    <div class="ob-panel">
      <div id="ob-graph" aria-hidden="true"></div>
      <div id="ob-ticks" role="group" aria-label="Toggle sample times"></div>
      <div id="ob-legend" class="ob-legend"></div>
    </div>
    <div class="ob-foot">
      <div class="ob-buttons" id="ob-patterns"><button>11 regular</button><button>Shift last</button><button>12 regular</button><button>Skip two</button><button>14 regular</button></div>
      <div id="ob-result" role="status" aria-atomic="true"></div>
      <div class="ob-note">The scale range is prescribed before choosing the field. A short enough window chosen afterwards has a different guarantee.</div>
    </div>`;
  const block = `<section class="obs" id="experiment" data-mode="${family?'family':pair?'pair':'time'}" aria-label="${family?'Probe the family':pair?'Joint relabeling':'Sampling times'}" hidden>${markup}
    <div class="ob-links"><a id="ob-link" href="#experiment">Link to this test</a></div>
  </section>`;
  return html.slice(0,pos)+block+html.slice(pos);
}

import {geometry, sample} from '../static/twins.js';

export function addTwins(html) {
  const pos=html.indexOf('<p><a id="thm-twin"');
  if (pos<0) throw new Error('Missing twin theorem');
  const g=geometry(4);
  const [u,v]=sample(g.cells,.375);
  const panel=(name,split)=>`<div class="tw-panel">
    <strong>${name.toUpperCase()} · ${split?'Shift by π/4':'No shift'}</strong>
    <svg viewBox="-128 -128 256 256" role="img" aria-label="${split?'Two line segments meet at the origin':'The paired coordinates visit each cell in the right two quadrants'}">
      <g transform="scale(98,-98)" stroke-linejoin="round" fill="none">
        <path stroke="#375666" stroke-width=".01" d="M-1 -1H1V1H-1ZM-1 0H1M0-1V1"/>
        <path id="tw-area-${name}" stroke="#78b8af" stroke-width="${split ? .035 : .016}" d="${split?g.split:g.together}"/>
        <path id="tw-path-${name}" stroke="#ffbf79" stroke-width="${split ? .04 : .02}" d="${split?g.first:g.second}"/>
        <circle id="tw-dot-${name}" cx="${u}" cy="${split?0:v}" r=".056" fill="#fffffa" stroke="#923613" stroke-width=".021"/>
      </g>
      <g fill="#cfe5df" text-anchor="middle" font-size="15">
        <text y="-107">V</text><text x="113" y="5">U</text>
        <text x="-99" y="117">−1</text><text x="99" y="117">1</text>
      </g>
    </svg>
    <output id="tw-coord-${name}" for="tw-time tw-depth">(${u.toFixed(3)}, ${(split?0:v).toFixed(3)})</output>
    <span>${split?'Two segments':'Two squares in the limit'}</span>
  </div>`;
  const reader=`<section id="phase-twins" aria-labelledby="tw-title">
    <h2 id="tw-title">What a phase shift hides</h2>
    <p>At λ = √2, keep the first clock fixed. Watch U and V move one at a time or together. Both signals have identical Fourier magnitudes.</p>
    <div class="tw-grid">${panel('a',true)}${panel('b',false)}</div>
    <div data-controls hidden>
      <div class="tw-row"><label for="tw-time">Along the orange path</label>
        <output id="tw-time-out" for="tw-time">0.375</output></div>
      <input type="range" min="0" max="1000" value="375" step="1" id="tw-time">
      <div class="tw-row"><label for="tw-depth">Hilbert grid</label>
        <select id="tw-depth">${[2,3,4,5,6].map(n=>`<option value="${n}" ${n===4?'selected':''}>${2**n} × ${2**n}</option>`).join('')}</select>
        <span><b id="tw-size">256</b> cells visited in B</span>
      </div>
    </div>
    <p>The white dots follow the first pass, 0 ≤ r ≤ π/16. Green shows the rest of the trace. Every finite drawing is a polygonal approximation. Only the limiting path fills a square.</p>
    <p>Let the first clock move too. <a href="#eq-twin-jet">Equation (15.2)</a> maps the two segments to sheets and the square to a solid in the three circuit coordinates.</p>
  </section>`;
  return html.slice(0,pos)+reader+html.slice(pos);
}

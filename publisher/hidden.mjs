const choice=(id,label,options)=>`<label>${label}<select id="hx-${id}">${options.map(([value,caption])=>`<option value="${value}"${id==='k' && value===4?' selected':''}>${caption}</option>`).join('')}</select></label>`;
const slider=(id,label,min,max,value,step=1)=>`<label class="hx-slider" for="hx-${id}">${label}<output id="hx-${id}-val" for="hx-${id}"></output><input type="range" min="${min}" max="${max}" step="${step}" value="${value}" id="hx-${id}" aria-label="${label}"></label>`;
const button=(id,label)=>`<button type="button" id="hx-${id}">${label}</button>`;
const experiments={
  alias:{
    title:'Two waves, one set of samples',
    lead:'The white dots are readings taken one time unit apart. Move the extra reading between dots to test whether both waves still fit.',
    controls:slider('time','Extra reading at time t',0,4,1.5,.01),
    actions:button('grid','On the grid')+button('mid','Max gap')+button('tie','Off-grid tie')+button('waves','Hide waves'),
    detail:'These are the noiseless cosines for a common starting angle of −3π/4. The fast wave makes one extra turn per time unit. The angular frequencies differ by 2π, so all integer readings agree.'
  },
  information:{
    title:'Paying for a history, guessing the type',
    lead:'Change the length and precision of a recording. Then compare the odds of identifying a binary type and the complete hidden state from noisy pulses.',
    controls:slider('duration','Duration',0,60,24)+slider('depth','Precision',1,20,8)+slider('order','Model order k',2,7,3)+slider('flip','Bit flip rate',0,50,10),
    actions:button('clean','Perfect pulses')+button('coin','Random replies')+button('reset','Reset'),
    detail:'The bit budget shows the leading terms for one bit of entropy per time unit and dimension 2.5. It omits a construction-dependent constant. The pulse experiment assumes a known base state, equally likely labels and independent flips. The last type entry uses majority on one share. All other probabilities are optimal.'
  },
  actuator:{
    title:'Locate a point with three angle readings',
    lead:'A sensor reports only the cosine of the direction from the origin. Move a point twice by the same vertical step in this projection. Can you recover its starting coordinates?',
    controls:slider('x','Start x',-3,3,1.6,.1)+slider('y','Start y',-3,3,-1.8,.1)+slider('step','Step a',-2,2,1.2,.1),
    actions:button('reflect','Reflect x')+button('zero','No step')+button('reset','Reset'),
    detail:'The arrows show the horizontal projection of two pulses in the limit of vanishing time gaps. The third coordinate is invisible here. The second difference Δ²r of r = 1/h² − 1 gives 2a²/x². The inverse uses unrounded readings. Try x = 0 or a = 0 to see where it fails.'
  },
  kick:{
    title:'Find the hidden state',
    lead:'All fourteen states cross at x = 0, y = 2. They give the same first reading after a push. Use the rest of the readings to recover the height.',
    controls:slider('push','Horizontal push',-50,50,12)+choice('step','Round Δu₂',[[0,'Off'],[10,'0.001'],[100,'0.01'],[500,'0.05']]),
    actions:button('new','Change state')+button('zero','No push')+button('reset','Reset'),
    detail:'P and L label the two attractors. Bright labels match the observed increment. This model uses illustrative heights and the exact inverse in decoded coordinates. Only Δu₂ is rounded.'
  },
  pulses:{
    title:'How many pulses give away the answer?',
    lead:'One of two systems is hidden. Each pulse returns a bit. Watch how many complete response sequences still fit the observations.',
    controls:choice('k','Required pulses',[3,4,5,6,7].map(k=>[k,k]))+button('next','Send a pulse'),
    actions:button('back','Undo')+button('new','New trial'),
    detail:'Each row counts distinct possible bit sequences for one type. Responses follow the exact binary schedule. The last bit fixes the parity. The proof also covers adaptive experiments.'
  },
  cubic:{
    title:'Separate four possible angles',
    lead:'Wait for phase π/4. The four physical angles give the same squared radius. Move the state horizontally and compare readings immediately.',
    controls:slider('push','Push / radius',-200,200,75),
    actions:button('zero','No push')+button('reset','Reset'),
    detail:'Each dot shows the new squared radius divided by the original value. The center line is 1. This is the algebraic response at the selected phase, independent of the coefficient choice.'
  },
  noise:{
    title:'Read a distance from fluctuations',
    lead:'Two states share the same angle and noise strength. Compare how fast their signals accumulate quadratic variation.',
    controls:slider('angle','Azimuth',0,180,60)+slider('sigma','Noise strength',1,20,10)+slider('radius','Second radius',5,40,20),
    actions:button('same','Equal radii')+button('reset','Reset'),
    detail:'The bars give the exact local rate σ² sin²(θ) / r² on a common scale. This is a measurement in the limit of fine sampling. A finite record carries additional estimation error.'
  }
};
export function addHidden(html,page) {
  const pos=html.indexOf('<h2 ');
  if(pos<0) throw new Error('Missing study section for '+page);
  const x=experiments[page];
  return html.slice(0,pos)+`<section class="hx" id="experiment" data-study="${page}" aria-labelledby="hx-title" hidden>
    <div class="hx-head"><strong id="hx-title">${x.title}</strong><div>${x.lead}</div></div>
    <div class="hx-controls">${x.controls}</div>
    <div class="hx-plot" id="hx-plot"></div>
    <div class="hx-foot"><div id="hx-summary" role="status" aria-atomic="true"></div>
    <div class="hx-actions">${x.actions}</div>
    <div class="hx-detail">${x.detail}</div></div>
  </section>`+html.slice(pos);
}

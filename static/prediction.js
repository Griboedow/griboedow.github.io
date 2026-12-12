// Section 25. The two formulas give root limits for the specified profiles.
export function rates(h) {
  if (!Number.isFinite(h) || h < 0) throw new RangeError('Invalid sample spacing');
  const pi = Math.PI;
  const full = h < pi/2 ? Math.sin(h) : 1;
  let gap = 1;
  if (h < pi/2) gap = Math.sqrt(Math.sin(9*h/8)*Math.sin(7*h/8));
  else if (h <= 8*pi/9) gap = Math.cos(h/8);
  else if (h < pi) gap = -Math.cos(h);
  return [full, gap];
}

export function chart(step, zoom) {
  const x0 = zoom ? 405 : 0, x1 = 990;
  const y0 = zoom ? .90 : 0;
  const x = t => 65+428*(t-x0)/(x1-x0);
  const y = r => 24+186*(1-r)/(1-y0);
  const point = (t,i) => [x(t),y(rates(Math.PI*t/900)[i])].map(v=>v.toFixed(2)).join(',');
  const curve = i => Array.from({length:x1-x0+1},(_,n)=>point(x0+n,i)).join(' ');
  const tracks = [0,1].map((i)=>'<polyline points="'+curve(i)+'" fill="none" stroke="'+(i?'#ffbf74':'#82e1d7')+'" stroke-width="3.3" '+(i?'':'stroke-dasharray="7 4"')+'/>').join('');
  const grid = (zoom?[.90,.925,.95,.975,1]:[0,.25,.5,.75,1]).map(r =>
    '<path d="M65 '+y(r)+'H493" stroke="#41606a"/><text x="57" y="'+(y(r)+5)+'" text-anchor="end">'+Number(r.toFixed(3))+'</text>').join('');
  const ticks = [[225,'π/4'],[450,'π/2'],[675,'3π/4'],[800,'8π/9'],[900,'π']]
    .filter(([t])=>t>=x0 && (zoom || t!==675))
    .map(([t,name])=>'<path d="M'+x(t)+' 24V214" stroke="#41606a"/><text x="'+x(t)+'" y="234" text-anchor="middle">'+name+'</text>').join('');
  const v = rates(Math.PI*step/900);
  return '<g font-size="15" fill="#dbeeed">'+grid+ticks+'</g>'+tracks+
    '<path d="M'+x(step)+' 12V213" stroke="white" opacity=".8"/>'+
    v.map((r,i)=>'<circle cx="'+x(step)+'" cy="'+y(r)+'" r="'+(i?4.6:7)+'" fill="'+(i?'#ffbf74':'#82e1d7')+'" stroke="#162b36" stroke-width="1.5"/>').join('');
}

if (typeof document !== 'undefined') {
  const $ = id=>document.getElementById('pr-'+id);
  function update() {
    const zoom = $('zoom').checked;
    $('step').min = zoom ? '405' : '1';
    const step = Number($('step').value), h = Math.PI*step/900;
    const [full,gap]=rates(h);
    $('h').textContent = h.toFixed(4);
    $('step').setAttribute('aria-valuetext',h.toFixed(4));
    $('full').textContent = full.toFixed(6);
    $('gap').textContent = gap.toFixed(6);
    $('plot').innerHTML = chart(step,zoom);
    $('note').textContent = step>=900 ? 'Both limits are one. Errors still tend to zero, at a subexponential rate.' :
      step>=450 ? 'Only the signal with a frequency gap still permits exponentially accurate forecasts.' :
      'Both signals permit exponentially accurate forecasts at this spacing.';
  }
  $('step').addEventListener('input',update);
  $('zoom').addEventListener('change',update);
  document.querySelectorAll('#prediction-rate [data-spacing]').forEach(button=>{
    button.addEventListener('click',()=>{$('step').value=button.dataset.spacing; update();});
  });
  update();
}

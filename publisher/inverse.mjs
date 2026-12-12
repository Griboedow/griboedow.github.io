import { compare } from '../static/chua-global.js';
import { slices, probe, scanBounds } from '../static/chua-global-width.js';
import { readSource } from './featured.mjs';
import { prefetchSourceFiles } from './sources.mjs';

// Cross-check the browser decisions against the independently generated
// Python totals from this same research revision before publishing.
function verifyPairs(data, audit) {
  const ids = Object.keys(data.words);
  for (const [mode,mirror] of [['selected_members',false],['up_to_inversion',true]]) {
    const totals = {pairs:0, separated:0, same:0, inverse:0, connected:0, connected_inverse:0, undecided:0};
    const keys = {separate:'separated','same cycle':'same','same up to inversion':'inverse',connected:'connected','connected after inversion':'connected_inverse',undecided:'undecided'};
    for (let i=0; i<ids.length; i++) {
      for (let j=i+1; j<ids.length; j++) {
        const {result} = compare(data,ids[i],ids[j],mirror);
        totals[keys[result]]++;
        totals.pairs++;
      }
    }
    if (!Object.keys(totals).every(k=>totals[k]===audit[mode][k]))
      throw new Error('Chua layer comparisons disagree with ' + mode);
  }
}

const tools = {global:'index.json', 'global-width':'arcs.json', design:'index.json', genealogy:'graph.json', signal:null};

export async function embedInverse(html, path, project, cache) {
  const name = /^results\/chua-(design|genealogy|signal|global|global-width)\/README\.md$/.exec(path)?.[1];
  if (!name) return html;
  let markup = '<div id="' + name + '"></div>';
  if(name==='global-width') markup=`<div id="global-width">
    <p id="windows">The <a href="../chua-global/SCAN.html">scan proof</a> covers 517 windows with certified widths and settings.</p>
    <p id="scan">For example, β = 14.31101908580433116096602669590494 gives <a href="../chua-quartet/README.html">four coexisting cycles</a> on the classical scan.</p>
  </div>`;
  if (tools[name]) {
    const file = path.replace('README.md',tools[name]);
    const ranges=['results/chua-design/index.json','results/chua-global/scan.json'];
    const settings = 'results/chua-finite-width/settings.json';
    const audit = 'results/chua-global/comparison.json';
    const extension='results/chua-global/extended.json';
    await prefetchSourceFiles(cache,project,name==='global' ? [file,audit,extension,...ranges] : name==='global-width' ? [file,settings,...ranges] : [file]);
    let data = JSON.parse((await readSource(cache,project,file)).toString('utf8'));
    if (name==='global' || name==='global-width') {
      const intervals={}
      const list=JSON.parse((await readSource(cache,project,ranges[0])).toString('utf8'));
      const audit=JSON.parse((await readSource(cache,project,ranges[1])).toString('utf8'))
      if(list.length!==538 || audit.supplement.length!==3 || audit.windows!==514) throw Error('Incomplete scan')
      list.push(...audit.supplement)
      const bounds=list.filter(r=>r.id===r.window_chart).map(r=>[r.id,scanBounds(r)])
      if(bounds.length!==517) throw Error('Expected 517 distinct classical windows')
      for(const [a,b] of audit.combined.strict_containment) {
        const {hits,uncertain}=probe(bounds,list.find(r=>r.id===a).short_beta)
        if(uncertain.length||hits.length!==2||!hits.includes(a)||!hits.includes(b))
          throw Error('Invalid coexistence example '+a)
      }
      for(const row of list) {
        const {id,beta_lower,beta_upper,window,short_beta,center_beta,center_radius,min_places,neutral,
          binary64_inside,full_box,window_chart,window_proof,peaks,returns,symmetric}=row
        if(Object.hasOwn(intervals,id)||![beta_lower,beta_upper,window].every(v=>typeof v==='string' && v.startsWith('[')))
          throw Error('Bad classical interval '+id);
        for(const value of [short_beta,center_beta,row.beta,row.rounded_beta]) {
          if(!probe(bounds,value).hits.includes(window_chart)) throw Error('Unverified interior setting '+id)
        }
        intervals[id]={id,beta_lower,beta_upper,window,short_beta,center_beta,center_radius,min_places,
          neutral,binary64_inside,full_box,window_chart,window_proof,peaks,returns,symmetric}
      }
      if(name==='global') data.windowIDs=Object.keys(intervals);
      else markup += '<script type="application/json" id="classical-windows">'+JSON.stringify(intervals).replaceAll('<','\\u003c')+'</script>';
    }
    if (name==='global') {
      verifyPairs(data,JSON.parse((await readSource(cache,project,audit)).toString('utf8')));
      const items=Object.values(data.words);
      if (items.length!==538 || data.aliases.length!==19 || data.paths.length!==5 ||
          items.some(r=>r.J<3 || r.outward!==r.word || r.J!==r.outward.length || !Number.isInteger(r.J)))
        throw new Error('Invalid Chua layer comparison data');
      const ext=JSON.parse((await readSource(cache,project,extension)).toString('utf8'));
      Object.assign(data.words,ext.words)
      if(Object.keys(data.words).length!==541) throw Error('Missing CR pairs')
      verifyPairs(data,ext);
    }
    if (name==='global-width') {
      const intervals=JSON.parse((await readSource(cache,project,settings)).toString('utf8'));
      if (Object.keys(intervals).join(',')!=='54,55,110,151,302') throw Error('Missing strict intervals');
      markup += '<script type="application/json" id="width-intervals">' + JSON.stringify(intervals).replaceAll('<','\\u003c') + '</script>';
      if (data.map(row=>slices(row).windows.length).join(',')!=='1,2,3,3')
        throw new Error('Unexpected E09 window counts');
      for (const row of data) {
        const {segments}=slices(row);
        for (const key of ['union','sum_width','at_least_two']) {
          const value=segments.reduce((total,s) => total+(s.right-s.left)*
            (key==='sum_width' ? s.count : Number(s.count>=(key==='union'?1:2))),0);
          const center=parseFloat(row.coverage[key].replace(/^\[/,''));
          if (!(Math.abs(center-value)<1e-13)) throw new Error('Incorrect E09 window measure');
        }
      }
    }
    if (name==='design' && (data.length!==538 || new Set(data.map(r=>r.id)).size!==data.length))
      throw new Error('Incomplete Chua inverse design index');
    markup += '<script type="application/json" id="' + name + '-data">' +
      JSON.stringify(data).replaceAll('<','\\u003c') + '</script>';
  }
  if (!html.includes('</p>')) throw new Error('Missing lead paragraph in ' + path);
  return html.replace('</p>', () => '</p>' + markup);
}

// Cite the very same revision that supplied the page, including its data.
const distributions = {
  global:['Global components of attracting cycles in Chua’s circuit','index.json','aliases.json','comparison.json','extended.json','scan.json','tile.json','mass.json'],
  quartet:['Verified four-cycle coexistence in Chua’s circuit','coexistence.json'],
  classical:['Chua stability boundaries and oscillation counts','windows.json','counts.json','full.json','global-counts.json'],
  doubled:['Period doubling and symmetry restoration in Chua’s circuit','classical.json','adjacency.json','intermediate.json','intermediate-links.json','partners.json','unknots.json','cables.json'],
  'last-cards':['Classical stability intervals of E02 and E09','classical.json'],
  'finite-width':['Certified beta settings for the single-excursion family','settings.json'],
  'symmetric':['Isolating charts for symmetric Chua orbits','barriers.json'],
  'global-width':['Stability window widths and overlaps for the E09 family','arcs.json','onsets.json','connections.json'],
  partner:['Marked crossings of Chua cycles and their inversion partners','partner.json'],
  self:['Lifted knot diagram invariants for symmetric Chua cycles','ratios.json'],
  join:['Connections and isolating boundaries for attracting Chua orbits','paths.json','onsets.json','barriers.json','widths.json','classical.json'],
  'extended-knots':['Jones polynomials of certified Chua orbits','jones.json','peaks.json'],
  stopping:['Global exclusions and bounds on Chua circuit oscillations','cover.csv','visits.csv'],
  separation:['Crossings, linking words and Jones polynomials for 538 Chua records','words.json'],
  rotation:['Interval checks of the period bound in Chua’s circuit','cover.csv'],
  design:['Chua circuit settings by peak count, symmetry and knot','index.json'],
  width:['Stability windows for 115 Chua periodic orbits','verified.json','markers.json','peaks.json','word-checks.json'],
  contrast:['Two 75-peak Chua orbits and their bifurcations','contrast.json','fox75.json','birth.json','k10.json'],
  genealogy:['Chua orbit families and voltage extrema','graph.json'],
  signal:['Single-channel Chua parameter estimation benchmark','benchmark.csv'],
  census:['Interval exclusion of stable one- and two-peak Chua cycles','cover.csv'],
  robust:['Certified tolerance boxes for Chua periodic orbits','boxes.json','more.json'],
  lab:['Calibration test of published Chua voltage plots','record.json','columns.csv']
};

export function dataDescription(project,path,description) {
  const match=/^results\/chua-([a-z-]+)\/README\.md$/.exec(path);
  if (project.repo!=='chua-gpu-atlas' || !match || !Object.hasOwn(distributions,match[1])) return;
  const [name,...files]=distributions[match[1]];
  return {
    '@type':'Dataset', name, description, version:project.sha, isAccessibleForFree:true,
    creator:{'@type':'Person',name:'Nikolai Kochkin'},
    distribution:files.map(file=>{
      const key=path.replace('README.md',file);
      if (!project.files.has(key)) throw new Error('Missing dataset file ' + key);
      return {'@type':'DataDownload',name:file,encodingFormat:file.endsWith('.csv')?'text/csv':'application/json',
        contentUrl:'https://raw.githubusercontent.com/Griboedow/'+project.repo+'/'+project.sha+'/'+key};
    })
  };
}

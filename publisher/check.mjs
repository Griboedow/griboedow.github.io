import { rates } from '../static/prediction.js';
import { hilbert, sample as twinSample } from '../static/twins.js';
import { crossing, responses, compatible, cubicResponse, variation, waves, informationCost, recoverPoint, angleReadings } from '../static/hidden-model.js';
import { compare, loops, schedule, witness, familyTest } from '../static/observation-model.js';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sanitizeHtml from 'sanitize-html';
import { catalogUrl, documentUrl, projectUrl, names, site } from './layout.mjs';
import { featured } from './featured.mjs';
import { grid } from '../static/cube-pair.js';
import { basis, directions, testLoops } from '../static/marked-model.js';
import { families } from '../static/frontier-models.js';
import { portraitSource } from './project-figures.mjs';

// Check the deployed layout without fetching an external host or modifying dist.
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const files = new Set();
async function walk(directory = '') {
  for (const entry of await readdir(join(dist, directory), { withFileTypes: true })) {
    const path = directory ? directory + '/' + entry.name : entry.name;
    if (entry.isDirectory()) await walk(path);
    else files.add(path);
  }
}
await walk();

const problems = new Set();
const authoredAnchors = new Set();
function fileAt(url) {
  const path = decodeURIComponent(url.pathname).slice(1);
  return path === '' || path.endsWith('/') ? path + 'index.html' : path;
}

const sitemap = await readFile(join(dist, 'sitemap.xml'), 'utf8');
const revision = JSON.parse(await readFile(join(dist, 'publication.json'), 'utf8'));
const chaosOverview = projectUrl('chaos-attractor-lab');
const chaosImageBase = 'https://raw.githubusercontent.com/Griboedow/chaos-attractor-lab/' + revision.sources['chaos-attractor-lab'] + '/';
const readmePortraits = new Map();
const legacyReadmes = new Map(Object.keys(names).map(repo => [projectUrl(repo) + 'README.html', projectUrl(repo)]));
legacyReadmes.set(projectUrl('chua-cantor-spectrum')+'README.ru.html',projectUrl('chua-cantor-spectrum')+'docs/README.html');
const pages = new Map();
const mappedFiles = new Set();
for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const url = new URL(match[1].replace(/&amp;/g, '&'));
  const file = fileAt(url);
  if (url.origin !== site || url.search || url.hash || mappedFiles.has(file) || !files.has(file)) {
    throw new Error('Invalid, duplicate or missing sitemap target: ' + url.href);
  }
  mappedFiles.add(file);
  pages.set(url.pathname, { url, ids: new Set(), links: [], figureLinks: [], previewImages: 0, catalogFragments: [] });
}
for (const file of files) {
  if (/\.html$/i.test(file) && !mappedFiles.has(file) &&
      !legacyReadmes.has('/' + file) && file !== '404.html' && !/^google[\da-f]+\.html$/i.test(file)) {
    problems.add('HTML page missing from sitemap: ' + file);
  }
}

let equations = 0;
for (const page of pages.values()) {
  const html = await readFile(join(dist, fileAt(page.url)), 'utf8');
  const canonical = [];
  const styles = [];
  let hasTitle = false;
  let hasDescription = false;
  let hasHeading = false;
  let hasMath = false;
  let hasMathML = false;
  let hasHomeIntro = false;
  let hasCardDescription = false;
  let inArticle = false;
  let inProjectFigures = false;
  // Use the HTML parser already used by the publisher to decode URL entities
  // and ignore apparent markup inside code, social descriptions, or text.
  sanitizeHtml(html, {
    allowedTags: [], allowedAttributes: {},
    onOpenTag(tag, a) {
      if (page.url.pathname === '/') {
        if (tag === 'p' && a.class === 'intro') {
          hasHomeIntro = true;
          if (page.ids.has('projects')) problems.add('Homepage introduction follows the project list');
        }
        if (a.id === 'projects' && !hasHomeIntro) problems.add('Project list precedes the homepage introduction');
        if (tag === 'li') hasCardDescription = false;
        if (tag === 'p' && a.class === 'project-description') hasCardDescription = true;
        if (tag === 'a' && (a.href?.startsWith('/research/') || a.href === '/#projects') &&
            (!page.ids.has('projects') || !hasCardDescription)) {
          problems.add('A homepage project link precedes its description: ' + a.href);
        }
      }
      if (tag === 'article' && a.class?.split(/\s+/).includes('paper')) inArticle = true;
      if (inArticle && tag === 'nav' && a.class?.split(/\s+/).includes('project-figures')) inProjectFigures = true;
      if (inProjectFigures && tag === 'a' && a.href) page.figureLinks.push(a.href);
      if (inProjectFigures && tag === 'img' && a.src) page.previewImages++;
      if (page.url.pathname === chaosOverview && inArticle && !inProjectFigures && tag === 'img') {
        const source = portraitSource(a.src, chaosImageBase);
        if (source && !readmePortraits.has(source.key)) readmePortraits.set(source.key, a.id);
      }
      if (a['data-legacy-catalog-fragments'] !== undefined) {
        page.legacyCatalog = { url: a['data-catalog-url'], fragments: new Set(a['data-legacy-catalog-fragments'].split(/\s+/)) };
      }
      if (tag === 'section' && a.class?.split(/\s+/).includes('catalog-group') && a.id) {
        page.catalogFragments.push(a.id, a['aria-labelledby']);
      }
      if (tag === 'title') hasTitle = true;
      if (tag === 'h1') hasHeading = true;
      if (tag === 'meta' && a.name === 'description' && a.content?.trim()) hasDescription = true;
      if (tag === 'meta' && a.name === 'robots' && /\b(noindex|none)\b/i.test(a.content)) {
        problems.add('Sitemap page blocks indexing: ' + page.url.pathname);
      }
      if (tag === 'link' && a.rel === 'canonical') canonical.push(a.href);
      if (tag === 'link' && a.rel === 'stylesheet') styles.push(a.href);
      if (tag === 'math') hasMathML = true;
      if (tag === 'span' && a.class?.split(/\s+/).includes('katex')) {
        equations++;
        hasMath = true;
      }
      if (a.id) page.ids.add(a.id);
      if (tag === 'a' && a.name) page.ids.add(a.name);
      for (const value of [a.href, a.src, a.poster, a['data-viewer-file'], tag === 'meta' && a.property === 'og:image' && a.content]) {
        if (value) page.links.push({ value, authored: inArticle });
      }
    },
    onCloseTag(tag) {
      if (tag === 'article') inArticle = false;
      if (tag === 'nav') inProjectFigures = false;
    },
  });
  if (canonical.length !== 1 || canonical[0] !== page.url.href) problems.add('Canonical mismatch: ' + page.url.pathname);
  if (!hasTitle || !hasDescription || !hasHeading) problems.add('Missing title, description or H1: ' + page.url.pathname);
  if (hasMath && (!hasMathML || !styles.includes('/assets/katex/katex.min.css'))) {
    problems.add('MathML or formula stylesheet missing: ' + page.url.pathname);
  }
}

function checkLink(value, from, authored = false) {
  let url;
  let target;
  try {
    url = new URL(value, from);
    if (url.origin !== site) return;
    target = fileAt(url);
  } catch {
    problems.add('Invalid URL in ' + from.pathname + ': ' + value);
    return;
  }
  if (!files.has(target)) {
    problems.add('Missing file linked from ' + from.pathname + ': ' + url.pathname);
    return;
  }
  const destination = pages.get(url.pathname);
  if (url.hash && destination) {
    let id;
    try { id = decodeURIComponent(url.hash.slice(1)).split(':~:text=')[0]; }
    catch { problems.add('Invalid fragment encoding in ' + from.pathname + ': ' + url.hash); return; }
    if (id && id !== 'top' && !destination.ids.has(id)) {
      const message = from.pathname + ' → ' + url.pathname + url.hash;
      (authored ? authoredAnchors : problems).add('Missing fragment: ' + message);
    }
  }
}
for (const page of pages.values()) {
  for (const { value, authored } of page.links) checkLink(value, page.url, authored);
}
for (const file of files) {
  if (!file.endsWith('.css')) continue;
  const css = await readFile(join(dist, file), 'utf8');
  for (const [, value] of css.matchAll(/url\(\s*["']?([^'")\s]+)["']?\s*\)/g)) {
    checkLink(value, new URL('/' + file, site));
  }
}
const home = pages.get('/');
const spectrum = projectUrl('chua-cantor-spectrum');
const contents = spectrum + 'docs/README.html';
const chapters = [...pages.keys()].filter(path => path.startsWith(spectrum) && /\/docs\/\d+-[^/]+\.html$/.test(path));
const linksTo = (from, to) => from?.links.some(({value}) => new URL(value, from.url).href === site + to);
if (!linksTo(home, contents) || !linksTo(home, spectrum + 'docs/21-delays.html') ||
    !linksTo(pages.get(spectrum), contents) || chapters.length < 25 ||
    chapters.some(path => !linksTo(pages.get(contents), path) || !linksTo(pages.get(path), contents))) {
  problems.add('Incomplete Chua frequency spectrum article navigation');
}
const forecastPage = spectrum+'docs/25-prediction.html';
if (!linksTo(home,forecastPage+'#prediction-rate') ||
    !['prediction-rate','pr-plot','pr-h','pr-zoom','pr-step','pr-full','pr-gap'].every(id=>pages.get(forecastPage)?.ids.has(id)) ||
    !files.has('prediction.js') || !files.has('assets/prediction.css') ||
    rates(Math.PI/2)[0] !== 1 || rates(Math.PI)[1] !== 1 ||
    Math.abs(rates(.25)[1]-.2454230519)>1e-10 || rates(8*Math.PI/9)[1]>=rates(Math.PI/2)[1]) {
  problems.add('Missing prediction reader or invalid forecast rates');
}
const twinPage = spectrum+'docs/15-twins.html';
if (!linksTo(home,twinPage+'#phase-twins') ||
    !['phase-twins','tw-time','tw-depth','tw-area-b','tw-dot-a','tw-dot-b'].every(id=>pages.get(twinPage)?.ids.has(id)) ||
    !files.has('twins.js') || !files.has('assets/twins.css')) {
  problems.add('Missing phase comparison or homepage shortcut');
}
for (const depth of [2,3,4,5,6]) {
  const cells = hilbert(depth);
  const positions = new Set(cells.map(([x,y])=>Math.floor(x*2**depth)+','+Math.floor(y*2**depth)));
  if (positions.size !== 4**depth || cells.length !== positions.size ||
      twinSample(cells,0).join()!=='0,0' || twinSample(cells,1).join()!=='1,0' ||
      cells.some(([x,y],i) => {
        const [u,v] = twinSample(cells,(i+0.5)/cells.length);
        return x!==u || y!==v || x<0 || x>1 || y<0 || y>1 ||
          (i && Math.abs(x-cells[i-1][0])+Math.abs(y-cells[i-1][1])!==2**(-depth));
      })) problems.add('Hilbert cell traversal failed at depth '+depth);
}
const spectrumPage = spectrum+'docs/09-spectrum.html';
if (!linksTo(home, spectrumPage+'#levels') ||
    !['levels','level-target','level-interval','level-depth','level-next','level-curve'].every(id=>pages.get(spectrumPage)?.ids.has(id)) ||
    !files.has('spectrum.js') || !files.has('assets/spectrum.css')) {
  problems.add('Missing spectrum reader or homepage shortcut');
}
const chaos = pages.get(chaosOverview);
const audit = chaosOverview + 'docs/attraction-audit.html';
const shapeLab = chaosOverview + 'docs/frontier.html';
const observability = chaosOverview+'docs/frontier-observability.html';
const guide = pages.get(observability);
if (!guide || !linksTo(chaos,observability) || !linksTo(pages.get(shapeLab),observability) ||
    !['alias','information','actuator'].every(key=>linksTo(guide,chaosOverview+'docs/frontier-'+key+'.html#experiment'))) {
  problems.add('Missing observability guide or experiment links');
}
for(const [page,...controls] of [
  ['kick','step'],['pulses','next'],['cubic','push'],['noise','radius'],
  ['alias','time','waves','grid','mid','tie'],['information','depth','duration','order','flip','clean','coin'],
  ['actuator','x','y','step','reflect','zero']
]){
  const view=pages.get(chaosOverview+'docs/frontier-'+page+'.html');
  if (!['experiment','hx-plot','hx-summary',...controls.map(id=>'hx-'+id)].every(id=>view?.ids.has(id)) ||
      !linksTo(view,'/hidden.js') || !linksTo(view,'/assets/hidden.css') ||
      !['hidden.js','hidden-model.js','assets/hidden.css'].every(f=>files.has(f))) {
    problems.add('Incomplete hidden state experiment for '+page);
  }
}
for (let t=0;t<=4;t++){
  if (waves(t).gap>1e-12 || Math.abs(waves(t+.5).gap-2*(t%2))>1e-12)
    problems.add('Bad grid alias or halfway sample');
}
for (const x of [-3,-.1,0,.1,1.6,3]) for (const y of [-3,-1.8,0,3]) for (const a of [-2,-.1,0,.1,1.2,2]){
  const h=angleReadings(x,y,a).map(r=>r.h);
  const p=recoverPoint(h,a);
  if (!x || !a ? p!==null : !p || Math.hypot(p.x-x,p.y-y)>1e-9)
    problems.add('Incorrect three-angle inversion');
}
for (let k=2;k<=7;k++){
  const clean=informationCost(24,8,k,0);
  const random=informationCost(24,8,k,.5);
  const noisy=informationCost(24,8,k,.1);
  const b=k*(k+3)/2;
  const [first,second,third,fourth]=noisy.trials;
  if (clean.total!==44+b || clean.trials[1].type!==1 || clean.trials[1].label!==2**(k+1-b) ||
      random.trials.some(r=>r.type!==.5 || r.label!==2**(-b)) ||
      first.type!==.5 || second.type!==third.type || fourth.type<=third.type ||
      (k===3 && Math.abs(second.type-.7048)>1e-12) ||
      (k===2 && Math.abs(fourth.type-.80208)>1e-12))
    problems.add('Bad trajectory budget or noisy pulse probability');
}
for(const t of [-50,-1,0,1,50]) for(let i=0;i<14;i++){
  const result=crossing(t,i);
  if(result.matches.length!==(t?1:14) || (t && Math.abs(result.height-result.states[i].height)>1e-12))
    problems.add('Bad crossing inverse');
}
for(let k=2;k<=6;k++) for(let type=0;type<2;type++){
  const words=Array.from({length:2**k},(_,i)=>responses(k,type,i));
  for(let n=0;n<=k+1;n++) for(let i=0;i<2**n;i++){
    const prefix=Array.from({length:n},(_,j)=>(i>>j)&1);
    const count=words.filter(w=>prefix.every((b,j)=>w[j]===b)).length;
    if(count!==compatible(k,prefix)[type]) problems.add('Incorrect pulse threshold');
  }
}
for(const t of [-200,-1,0,1,200]){
  const values=cubicResponse(t).map(s=>s.value).sort((a,b)=>a-b);
  const gap=Math.min(...values.slice(1).map((v,i)=>v-values[i]));
  if(Math.abs(gap-Math.abs(t/1000)*(Math.sqrt(6)-Math.sqrt(2))/2)>1e-12)
    problems.add('Incorrect cubic separation');
}
if(variation(90,2,1)!==0.25 || variation(0,1,1)!==0 || crossing(1,9,500).matches.length!==14)
  problems.add('Incorrect noise or resolution experiment');
for (const [page,ids] of [['five',['ob-order','ob-prime','ob-classes','ob-more']],['three',['ob-one','ob-two','ob-pic-l','ob-pic-p','ob-reveal']],['twelve',['ob-patterns','ob-ticks','ob-graph']]]) {
  const view=pages.get(chaosOverview+'docs/frontier-'+page+'.html');
  if (!['experiment','ob-link','ob-result',...ids].every(id=>view?.ids.has(id)) ||
      !['observations.js','observation-model.js','assets/observations.css'].every(f=>files.has(f))) {
    problems.add('Incomplete observation experiment for '+page);
  }
}
for (const p of [3,5,7]) for (let k=2;k<=6;k++) {
  for (let n=0;n<=k+1;n++) {
    const {blocks,survivors,degree}=familyTest(p,k,n);
    if (blocks.length!==(n<k?1:n===k?2:p) || blocks.flat().length!==p ||
        (n===0 && survivors!==degree) || (n===k && survivors!==(p**k).toLocaleString('en-US'))) {
      problems.add('Incorrect family distinction');
    }
  }
}
const pairCounts=[0,0,0];
for (const a of loops) for (const b of loops) {
  const test=compare(a,b);
  pairCounts[test.count?0:test.points.length===test.lines.length?1:2]++;
}
if (loops.length!==168 || pairCounts.join()!=='4116,19656,4452') problems.add('Incorrect seven-sheet pair classification');
const [probeA,probeB,probeC]=['A','B','C'].map(name=>loops.find(g=>g.name===name));
const joint=compare(probeA,probeB);
const found=compare(...witness(probeA,probeC));
if (joint.points.length!==3 || joint.lines.length!==1 || found.points.length===found.lines.length) {
  problems.add('Incorrect simultaneous fixed counts or word witness');
}
const ticks=n=>Array.from({length:n},(_,i)=>i);
const special=[...ticks(10),11,13];
if (schedule(ticks(11)).fixed || !schedule(ticks(12)).fixed || schedule(ticks(13)).interval ||
    !schedule(ticks(14)).unknown || !schedule(special).interval || schedule(special).unknown ||
    !schedule([...ticks(12),13]).unknown || special.some(x=>!schedule(special.filter(t=>t!==x)).fixed)) {
  problems.add('Incorrect position sensor schedules');
}
const markedPage=pages.get(chaosOverview+'docs/frontier-marked.html');
if (!['experiment','jt-loops','jt-status','jt-even','jt-odd','jt-link'].every(id=>markedPage?.ids.has(id)) ||
    !['marked.js','marked-model.js','assets/marked.css'].every(f=>files.has(f))) {
  problems.add('Incomplete joint transport experiment');
}
for (const k of [2,3,4]) {
  const count=1<<k;
  const probes=basis(k);
  for (const shift of [0,1]) {
    const complete=testLoops(k,probes,shift);
    if(complete.rank!==k || complete.witness || complete.survivors[shift]!==count ||
       complete.survivors[1-shift]!==0 || complete.sheets!==[16,256,8192][k-2]) {
      problems.add('Incorrect outcome for a basis of loops');
    }
    for (const v of directions(k)) {
      const partial=testLoops(k,probes.slice(0,-1).concat(v),shift);
      if (v<count/2 ? (partial.rank!==k-1 || partial.witness!==count/2 ||
          partial.survivors[0]!==partial.survivors[1] || !partial.aligned ||
          partial.aligned.some((kept,i)=>kept!==partial.tiles[0][i])) : partial.survivors[shift]!==count) {
        problems.add('Incorrect outcome for a dependent or completing loop');
      }
    }
  }
}
const labPage = pages.get(shapeLab);
const labLinks = new Set(chaos.links.map(({value})=>new URL(value,site+chaosOverview).href)
  .filter(url=>url.startsWith(site+shapeLab+'?family=') && url.endsWith('#viewer')));
if (!['viewer','fr-proof','fr-range','fr-view','fr-bits'].every(id=>labPage?.ids.has(id)) ||
    !['frontier.js','frontier-models.js','assets/frontier.css','assets/frontier-returns.json',
      'assets/frontier-basins.json','assets/frontier-integers.json'].every(f=>files.has(f))) {
  problems.add('Incomplete shape lab or missing portrait links');
}
for(const [field,cases] of Object.entries({shells:[1,54], linked:[1,7], cables:[5,27], combs:[1,2],
                                          volume:[1,2], rotor:[32,256], loops:[2]})) {
  for (const id of cases) {
    const link=site+shapeLab+'?family='+field+'&case='+id+'#viewer';
    if (!labLinks.has(link)) problems.add('Missing shape link '+link);
  }
}
for(const [field,design] of Object.entries(families)) {
  const rows = design.rows.length ? design.rows :
    JSON.parse(await readFile(join(dist,'assets/frontier-'+(field==='precision'?'returns':field)+'.json'),'utf8'));
  const ids = new Set(rows.map(r=>r.id));
  if (!pages.has(chaosOverview+'docs/'+design.proof+'.html') || !ids.has(design.first) || ids.size!==rows.length) {
    problems.add('Invalid shape lab settings for '+field);
  }
  for(const row of rows) {
    if (!design.describe(row).name) problems.add('Missing shape name for '+field+' '+row.id);
    if (field==='loops') {
      const counts=row.turns.map(t=>t.reduce((a,b)=>a+b,0));
      if(counts[0]!==[0,4,2,6,2,4,2,4][row.id-1] || counts[1]!==[0,4,2,6,2,2,4,4][row.id-1]) {
        problems.add('Wrong reversal counts for loop '+row.id);
      }
    }
    if (!design.sample) continue;
    const xyz = design.sample(row.id,1536);
    if (xyz.length!==4608 || !xyz.every(Number.isFinite) || xyz.every(n=>n===xyz[0])) {
      problems.add('Invalid coordinates for '+field+' '+row.id);
    }
  }
}
const cases = JSON.parse(await readFile(join(dist,'assets/atlas.json'),'utf8'));
const trials = JSON.parse(await readFile(join(dist,'assets/atlas-trials.json'),'utf8'));
const published = new Set(cases.rows.concat(trials).map(row=>row.id));
const cubePage=pages.get(chaosOverview+'docs/atlas-lace.html');
if (!cubePage?.ids.has('cube-demo') || !files.has('cube-pair.js') || !chaos.ids.has('atlas-pair')) {
  problems.add('Missing one-cube comparison');
}
const pairs=cases.rows.filter(row=>row.family==='lace');
for(const [i,row] of pairs.entries()) {
  const twin=pairs[i^1];
  if (!twin || row.bounds.dimension!==twin.bounds.dimension || row.entropy!==twin.entropy ||
      row.rate!==twin.rate || Boolean(row.bounds.cycles)===Boolean(twin.bounds.cycles)) {
    problems.add('Invalid section pair '+row.id);
  }
}
for(let m=7;m<=101;m+=2) {
  const a=grid(m,false), b=grid(m,true);
  if(a.rank!==0 || b.rank!==1 || a.points.length!==3*m-1 || a.points.length!==b.points.length ||
     JSON.stringify(a.points.slice(0,-1))!==JSON.stringify(b.points.slice(0,-1)) ||
     a.points.at(-1).join()!=='2,1,0' || b.points.at(-1).join()!=='1,1,0') {
    problems.add('Wrong one-cube pair at mesh '+m);
  }
}
const caseLinks = pages.get(chaosOverview+'docs/atlas.html')?.links ?? [];
for (const row of cases.rows) {
  const jump = chaosOverview+'?case='+row.id+'#explore';
  if (!caseLinks.some(({value})=>new URL(value,site+chaosOverview).href===site+jump)) {
    problems.add('Missing example link '+jump);
  }
}
if (!home.links.some(item=>item.value===chaosOverview+'#explore') ||
    !['explore','atlas-view','atlas-list','atlas-all','atlas-proof','atlas-strip'].every(id=>chaos.ids.has(id)) ||
    !['atlas.js','attractor-maps.js','assets/atlas.css','assets/portrait-filter.css'].every(f=>files.has(f)) ||
    !pages.get(audit)?.ids.has('audit-search') || !files.has('audit.js') || !chaos.links.some(link=>link.value===audit) ||
    published.size!==Object.values(cases.counts).reduce((a,b)=>a+b,0) ||
    cases.geometry.some(id=>!published.has(id))) {
  problems.add('Incomplete attractor explorer or case evidence');
}
const chua = projectUrl('chua-gpu-atlas');
const tour = pages.get(chua);
const gallery = pages.get(chua + 'docs/chua-layer-cards.html');
const examples = new Set(gallery?.links.map(({value}) => value)
  .filter(href => href.startsWith(chua + '?orbit=') && href.endsWith('&shift=100#explore')));
if (!tour?.ids.has('explore') || !tour.ids.has('reference-orbits') || examples.size !== 34 ||
    !files.has('assets/chua-orbits.json') || !home?.links.some(({value}) => value === chua + '#explore')) {
  problems.add('The Chua forecast must link to all 34 examples and be reachable from the homepage');
}
const lab = chua + 'docs/chua-simulator.html';
const questions = chua + 'docs/chua-faq.html';
if (!pages.get(lab)?.ids.has('simulate') || !pages.get(lab)?.ids.has('commands') ||
    !pages.get(questions)?.ids.has('question-index') || !home.links.some(({value})=>value===lab) ||
    !tour.ids.has('lookup') || !tour.ids.has('sensitivity') ||
    !['integrator','equilibria','worker','simulator'].every(id=>files.has('chua-'+id+'.js'))) {
  problems.add('The simulator, FAQ and orbit controls must be reachable and complete');
}
const front = await readFile(join(dist,fileAt(new URL(chua,site))), 'utf8');
const chuaLayerIntro = front.indexOf('id="from-one-orbit-to-a-layer"');
const layerFigure = front.indexOf('src="/assets/chua/chua-layer.svg"');
const examplesStart = front.indexOf('id="reading-the-atlas"');
if (chuaLayerIntro < 0 || layerFigure <= chuaLayerIntro || examplesStart <= layerFigure || front.indexOf('id="explore"') <= examplesStart) {
  problems.add('The atlas should introduce layers before the interactive examples');
}
const schema = JSON.parse(front.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1] || '{}');
if (schema.url !== site + chua || !schema.headline || !schema.description) {
  problems.add('Missing Chua structured metadata or canonical URL');
}
for (const { repo, path } of featured.filter(card => card.viewerLink)) {
  const report = documentUrl(repo, path);
  const link = report + '#interactive';
  if (!pages.get(report)?.ids.has('interactive') ||
      ![home, pages.get(projectUrl(repo))].every(page => page?.links.some(({ value }) => value === link))) {
    problems.add('Missing direct interactive atlas link or viewer: ' + link);
  }
}
for (const repo of Object.keys(names)) {
  const project = projectUrl(repo);
  const catalog = catalogUrl(repo);
  const overview = pages.get(project);
  const directory = pages.get(catalog);
  const links = new Set(directory?.links.map(link => link.value));
  const documents = [...pages.keys()].filter(path => path !== catalog && path.startsWith(project));
  const source = 'https://github.com/Griboedow/' + repo + '/blob/' + revision.sources[repo] + '/README.md';
  if (!home?.links.some(link => link.value === project)) problems.add('Homepage omits project overview: ' + project);
  if (!overview?.links.some(link => link.value === source) || !overview.previewImages ||
      !overview.figureLinks.some(link => link.startsWith(project) && pages.has(link.split('#')[0]))) {
    problems.add('Project overview is missing its source README or figures: ' + project);
  }
  if (project === chaosOverview) {
    const destinations = new Set((overview?.figureLinks || [])
      .filter(link => link.startsWith(project + '#'))
      .map(link => decodeURIComponent(link.slice(project.length + 1))));
    const ids = [...(overview?.ids || [])];
    if (ids.indexOf('contents') < 0 || ids.indexOf('portrait-gallery') <= ids.indexOf('contents') ||
        !readmePortraits.size || destinations.size !== readmePortraits.size ||
        [...readmePortraits.values()].some(id => !id || !destinations.has(id))) {
      problems.add('Chaos overview needs its contents followed by a gallery linking to every original portrait');
    }
  }
  if (!overview?.links.some(link => link.value === catalog) || !directory?.ids.has('catalog-search') || documents.length < 2) {
    problems.add('Missing navigable project catalog or studies: ' + catalog);
  }
  if (overview?.legacyCatalog?.url !== catalog || directory?.catalogFragments.some(id =>
    !overview.ids.has(id) && !overview.legacyCatalog.fragments.has(id))) {
    problems.add('Missing legacy catalog fragment routing: ' + project);
  }
  for (const path of documents) {
    if (!links.has(path)) problems.add('Catalog omits ' + path);
    if (path !== project && !pages.get(path).links.some(link => link.value === project)) {
      problems.add('Study has no link to the project overview: ' + path);
    }
  }
}
for (const [alias, project] of legacyReadmes) {
  if (pages.has(alias)) problems.add('Legacy README alias in sitemap: ' + alias);
  const html = await readFile(join(dist, alias.slice(1)), 'utf8');
  let noindex = false;
  let fallback = false;
  let canonical = false;
  sanitizeHtml(html, {
    allowedTags: [], allowedAttributes: {},
    onOpenTag(tag, attrs) {
      if (tag === 'meta' && attrs.name === 'robots' && /\b(?:noindex|none)\b/i.test(attrs.content)) noindex = true;
      if (tag === 'link' && attrs.rel === 'canonical' && attrs.href === site + project) canonical = true;
      if (tag === 'a' && attrs.href && new URL(attrs.href, site + alias).href === site + project) fallback = true;
    },
  });
  if (!noindex || !canonical || !fallback) {
    problems.add('Legacy README missing indexing exclusion, canonical URL or fallback to project overview: ' + alias);
  }
}
const robots = await readFile(join(dist, 'robots.txt'), 'utf8');
if (!robots.includes('Sitemap: ' + site + '/sitemap.xml')) problems.add('Missing sitemap in robots.txt');
if (!equations) problems.add('No rendered equations found in the research collection');
if (authoredAnchors.size) {
  console.warn(`${authoredAnchors.size} unresolved source fragment links:`);
  console.warn([...authoredAnchors].slice(0, 10).join('\n'));
}
if (problems.size) throw new Error([...problems].slice(0, 25).join('\n') + `\n${problems.size} issue(s)`);
console.log(`Verified ${pages.size} sitemap pages, all project catalogs and local files, and ${equations} rendered equations.`);

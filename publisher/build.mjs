import { addPrediction } from './prediction.mjs';
import { getAnalyticsConfig } from './analytics.mjs';
import { privacyBody } from './privacy.mjs';
import { addHidden } from './hidden.mjs';
import { addObservationTest } from './observations.mjs';
import { addFrontier, addLoopTest } from './frontier.mjs';
import { auditIndex } from './portrait-evidence.mjs';
import { embedInverse, dataDescription } from './inverse.mjs';
import { simulator, questions } from './simulator.mjs';
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sanitizeHtml from 'sanitize-html';
import { addTwins } from './twins.mjs';
import { addSpectrum } from './spectrum.mjs';
import { loadSources } from './sources.mjs';
import { renderMarkdown, extractTitle } from './content.mjs';
import { createFeaturedImages, createThumbnail, readSource } from './featured.mjs';
import { addAtlas, addCubeDemo } from './atlas.mjs';
import { withProjectFigures } from './project-figures.mjs';
import { chuaFigures, linkCards } from './chua.mjs';
import { loadSupplements } from './supplements.mjs';
import { createArchiveLinkResolver } from './archive-links.mjs';
import { renderCatalog, catalogSupplements } from './catalog.mjs';
import { layout, home, names, site, escape, documentUrl, projectUrl, catalogUrl, chaosBrand, setSiteBrand } from './layout.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const analytics = getAnalyticsConfig();
const cache = resolve(process.env.SOURCE_CACHE || join(root, '.cache'));
const projects = await loadSources(cache);
const output = await mkdtemp(join(root, '.build-'));
const byName = new Map(projects.map(p => ['griboedow/' + p.repo, p]));
const urls = new Set();
const slug = name => byName.get(name.toLowerCase());

async function page(url, html) {
  if (urls.has(url)) throw new Error('Duplicate page URL ' + url);
  urls.add(url);
  const path = join(output, decodeURIComponent(url), url.endsWith('/') ? 'index.html' : '');
  await mkdir(dirname(path), {recursive:true});
  await writeFile(path, html);
}

function summary(html, fallback) {
  const first = Array.from(html.matchAll(/<p>([\s\S]*?)<\/p>/g), m => m[1])
    .find(p => !p.includes('class="katex') && !p.includes('<img') && p.replace(/<[^>]+>/g,'').length >= 65);
  if (!first) return fallback;
  const text = sanitizeHtml(first, {allowedTags:[], allowedAttributes:{}})
    .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
  return text.length > 180 ? text.slice(0,177).replace(/\s+\S*$/,'') + '…' : text;
}

// Keep the full-size figure local for the article, translations and social previews.
async function publishSpectrum(project) {
  const path = 'figures/spectrum.png';
  const url = projectUrl(project.repo) + path;
  const target = join(output, url);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, await readSource(cache, project, path));
  project.attachments = new Map([[path, url]]);
  project.articleUrl = project.entries.get('docs/README.md').url;
  const descriptions = {
    'README.md': 'Turn one clock to select knotted tori and a Cantor set of solid responses in a forced Chua circuit.',
    'docs/README.md': 'Twenty-five chapters on forced Chua trajectories, from sharp dimension spectra and knotted tori to finite delay laws and optimal prediction.',
    'docs/01-system.md': 'Two clocks drive a stable Chua circuit. We derive the steady solution and explain when the phase image equals the trajectory closure.',
    'docs/02-cantor.md': 'An explicit input makes the response dimension equal to 5/2 on a Cantor set and 2 at all other irrational frequency ratios.',
    'docs/03-bound.md': 'Fourier estimates bound the Hausdorff and packing dimensions of the frequency ratios that can produce a large response dimension.',
    'docs/04-random.md': 'A single Fourier series realizes a prescribed response dimension simultaneously on an entire compact set of exceptional frequency ratios.',
    'docs/05-crossover.md': 'How fine a resolution and how long an observation distinguish an exceptional frequency ratio from a nearby one?',
    'docs/06-audit.md': 'Two published Chua examples have exact dimension two. We explain why fitting five scales can still give a slope close to 2.51.',
    'docs/08-compact.md': 'Optimize a dimension guarantee on an arbitrary compact set. Two Cantor sets with the same Hausdorff and packing dimensions give different answers.',
    'docs/09-spectrum.md': 'Choose a response dimension and explore frequency intervals giving this level in one fixed Chua circuit. A proof shows how all sharp Cantor levels coexist.',
    'docs/10-explicit.md': 'A deterministic algorithm selects the Fourier coefficients for one Cantor set or a full spectrum. It can extend prescribed finite experiments.',
    'docs/11-switching.md': 'An explicit input preserves the dimension jump from 2 to 2.5 through four transverse crossings per cycle in the nonlinear Chua circuit.',
    'docs/12-observation.md': 'Distance to the Cantor set gives a joint covering law. Continued fractions of the frequency ratio control the time needed to fill a steady response.',
    'docs/13-volume.md': 'Positive volume can occur at precisely any prescribed countable set of ratios at the critical one-half Hölder exponent.',
    'docs/14-interior.md': 'One input gives continuous time densities and open balls on an irrational Cantor set of the largest possible Hausdorff dimension.',
    'docs/15-twins.md': 'Explore two signals with identical Fourier magnitudes and different interiors. A countable family hides the choices even from third-order data.',
    'docs/16-two-tones.md': 'Two sine waves in the switching circuit give a scalar reduction, a narrow necessary time window for a jump and two regimes with exact dimension two.',
    'docs/17-knots.md': 'A single trigonometric polynomial selects any finite ordered list of knotted tori by varying one frequency. A rougher input can also fill a ball.',
    'docs/18-rigidity.md': 'A genuinely two-angle drive can collapse the phase image to a curve at most once. A smooth example produces infinitely many shrinking loops.',
    'docs/19-critical.md': 'A Cantor set reaches the sharp dimension in every cylinder with jointly continuous time densities. The same open ball works across a whole cylinder.',
    'docs/20-velocity.md': 'In two published experiments, changing a velocity delay from one tenth to one ninth of a turn changes the dimension from 7/3 to 5/2.',
    'docs/21-delays.md': 'An analytic voltage driven by two angles has smooth joint laws for every finite set of distinct samples. Its infinite past determines the angles.',
    'docs/22-memory.md': 'A bank of fading memories gives an infinite-dimensional topological torus with smooth laws for every finite set of independent linear observations.',
    'docs/23-records.md': 'Two inputs can agree exactly on every measured interval while producing different asymptotic dimensions at the experimental frequency itself.',
    'docs/24-criterion.md': 'Packing dimension zero characterizes compact sets of irrational frequency ratios that admit smooth delay laws at every finite length.',
    'docs/25-prediction.md': 'Compare two sampling rates and compute the sharp error exponent of the best nonlinear predictor for a two-clock voltage with pure point spectrum.',
    'docs/07-references.md': 'Related work on almost periodic trajectories, exceptional frequency ratios and dimension distortion, with references for the initial constructions.',
  };
  for (const [path, description] of Object.entries(descriptions)) project.entries.get(path).description = description;
}

function isPublication(path) {
  // These are repository instructions, legal notices, and an explicitly vendored reference.
  return !/(^|\/)(?:AGENTS|THIRD_PARTY_NOTICES)\.md$/i.test(path)
    && path !== 'results/attractor-novelty/reference/README-atlas-upstream.md';
}

function projectNav(project, view, catalogIds = '') {
  const name = escape(project.title);
  const overview = projectUrl(project.repo);
  const catalog = catalogUrl(project.repo);
  const origin = view === 'overview' ? '<span aria-current="page">Project overview</span>' : `<a href="${overview}">${name}</a>`;
  const directory = view === 'catalog' ? '<span aria-current="page">All studies</span>' : `<a href="${catalog}">All studies</a>`;
  const quick = project.repo === 'chua-gpu-atlas' ?
    `<a href="${overview}docs/README.html">Study guide</a>
     <a href="${overview}#from-one-orbit-to-a-layer">What is a layer?</a>
     <a href="${overview}results/chua-global/README.html#global">Compare layers</a>
     <a href="${overview}results/chua-global-width/README.html#global-width">Widths</a>
     <a href="${overview}docs/chua-simulator.html">Simulator</a>
     <a href="${overview}docs/chua-faq.html">FAQ</a>`
    : project.repo === 'chaos-attractor-lab' ? `<a href="${overview}docs/frontier.html#viewer">Shape lab</a><a href="${overview}docs/frontier-observability.html">Observability</a><a href="${overview}#explore">Atlas</a><a href="${overview}docs/atlas.html">Proofs</a><a href="${overview}docs/attraction-audit.html">Case audit</a>` : '';
  const legacy = view === 'overview' ? ` data-legacy-catalog-fragments="${escape(catalogIds)}" data-catalog-url="${catalog}"` : '';
  return `<nav class="crumbs project-nav" aria-label="Project navigation"${legacy}>${origin}
    <span aria-hidden="true">/</span>${directory}${quick}</nav>`;
}

function legacyReadme(project, url=projectUrl(project.repo)) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${escape(project.title)}</title><link rel="canonical" href="${site}${url}"><meta name="robots" content="noindex">
<script>location.replace(${JSON.stringify(url)} + location.search + location.hash)</script>
<meta http-equiv="refresh" content="0;url=${url}"></head>
<body><p><a href="${url}">${escape(project.title)}</a></p></body></html>\n`;
}

for (const p of projects) {
  p.title = names[p.repo];
  p.directories = new Set(['']);
  for (const path of p.files) {
    let cut = path.indexOf('/');
    while (cut !== -1) {
      p.directories.add(path.slice(0,cut));
      cut = path.indexOf('/',cut + 1);
    }
  }
  p.entries = new Map();
  p.resolveArchiveLink = createArchiveLinkResolver(p);
  for (const [path, source] of p.documents) {
    if (!isPublication(path)) continue;
    const title = extractTitle(source, path);
    p.entries.set(path, {path, title, url:documentUrl(p.repo,path)});
  }
  p.supplements = catalogSupplements(p, p.files);
  for (const {path, title} of p.supplements) {
    p.entries.set(path, {path, title, url:documentUrl(p.repo,path), format:'HTML report'});
  }
}

const resolveAttachment = (repo, path) => slug(repo)?.attachments?.get(path);
const resolvePage = (repo, path) => slug(repo)?.entries.get(path)?.url;
const pathType = (repo,path) => {
  const p = slug(repo);
  return p?.files.has(path) ? 'blob' : p?.directories.has(path) ? 'tree' : undefined;
};

try {
  await cp(join(root,'static'), output, {recursive:true});
  const assets = join(output,'assets');
  const katex = join(root,'node_modules/katex');
  await cp(join(katex,'dist/fonts'),join(assets,'katex/fonts'),{recursive:true});
  await cp(join(katex,'dist/katex.min.css'),join(assets,'katex/katex.min.css'));
  await cp(join(katex,'LICENSE'),join(assets,'katex/LICENSE'));
  await mkdir(join(assets,'fonts'),{recursive:true});
  for (const [font, styles] of [['dm-sans',['normal']],['stix-two-text',['normal','italic']]]) {
    const source = join(root,'node_modules/@fontsource-variable',font);
    for (const style of styles) {
      const file = font + '-latin-wght-' + style + '.woff2';
      await cp(join(source,'files',file),join(assets,'fonts',file));
    }
    await cp(join(source,'LICENSE'),join(assets,'fonts',font + '-LICENSE.txt'));
  }
  await publishSpectrum(slug('Griboedow/chua-cantor-spectrum'));
  const chuaStudies = slug('Griboedow/chua-gpu-atlas').entries;
  const descriptions = {
    'global/README':'Compare any two of 541 Chua orbit records. See which orbits share a layer, what separates them, and how to check the proof.',
    'growth/EXPONENTIAL':'Decode a message from a Chua knot. Exponentially many attracting knot types share a voltage word, peak count and switch count, with disjoint windows in beta.',
    'growth/README':'Count attracting Chua orbits by factorizations of the return count and distinguish satellite knots by their companion and winding number.',
    'growth/CAPACITY':'How many messages can linking numbers distinguish? Count the distinct readings of Chua knot codes and construct a word for any reading by rank.',
    'growth/CODES':'Recover a binary message from linking numbers by counting reversals of strand order in a quadratic return map.',
    'growth/LIFTS':'How linking in a cyclic cover identifies the return code of an attracting satellite knot in Chua’s circuit.',
    'growth/MARKER':'Read a bit of a Chua knot from two linking numbers. Count periodic orbits with the same number of upward returns.',
    'growth/TILES':'Use variable length codes to distinguish attracting knots in Chua’s circuit by linking numbers.',
    'growth/GAPS':'Why the stability windows of a family of encoded periodic orbits in Chua’s circuit are separated.',
    'growth/FOLD':'Derive the width of a stability window from derivatives at the saddle-node for long periodic orbits near a Chua homoclinic tangency.',
    'growth/LIMITS':'A set of Hausdorff dimension one where every neighborhood contains exponentially many attracting Chua knots as the crossing budget increases.',
    'growth/UPPER':'Unconditional upper bounds on the number of Chua layers and coexisting attracting cycles at a bounded number of outward passages.',
    'computable/README':'Construct a computable Chua parameter with infinitely many coexisting attracting knots by nested rational intervals.',
    'effective/README':'Find attracting Chua orbits with prescribed stability margins and tune the contraction of a torus knot per period.',
    'knot-range/README':'Recover diagrams from Chua trajectories and bound braid index, genus, crossing number and linking number using the voltage peak count.',
    'torus/README':'Choose a torus knot for Chua’s circuit. Predict its stability window, peak count and genus, and get verified settings and initial states for both mirrors.',
    'torus-coexistence/README':'A fixed Chua circuit can support infinitely many attracting periodic orbits with distinct knots and nonzero pairwise linking. Read the proof and dimension bounds.',
    'torus-coexistence/SATELLITES':'How infinitely many attracting Chua orbits wind around a common saddle torus knot at a single parameter.',
    'torus-coexistence/LOCALIZATION':'Localizing infinitely many sinks near a quadratic homoclinic tangency of the Chua return map.',
    'torus-width/README':'Predict the stability width in beta from the genus of a Chua torus knot. Uniform bounds and a reproducible interval proof for every N from 47 onward.',
    'torus-width/BASIN':'Construct a Chua circuit parameter and an initial box in the basin of a specified attracting torus knot by interval shooting.',
    'torus-windows/README':'Find both stability endpoints, decimal settings and verified initial conditions for Chua torus knots with 20 to 305 voltage peaks.',
    'torus-saddle/README':'Verify a quadratic homoclinic tangency of the asymmetric periodic orbit in the classical three-segment Chua circuit.',
    'torus-order/README':'Certified section order bounds for arbitrarily long Chua periodic orbits and their torus knot diagrams.',
    'torus-diagrams/README':'Derive the torus knot of a periodic Chua orbit from two crossing orders. Reproduce the braid reduction and polygon checks.',
    'torus-geometry/README':'Prove the sign of the twist in a Poincaré section and reconstruct a braid of Chua orbits in physical space.',
    'torus-twist/README':'Estimate writhe and Seifert circles for periodic orbits that spend many turns near a saddle.',
    'peak-knots/README':'Explore 541 Chua orbits, 118 knot types and their mirrors. Compare knot invariants and reconstruct exact diagrams in Regina.',
    'quartet/README':'Four stable periodic orbits coexist in Chua’s circuit. Two have five voltage peaks and two have 38. Test the exact setting and its tolerance.',
    'global/SCAN':'Find exact decimal settings, tolerance bounds, coexisting orbits and shared endpoints in 517 certified Chua stability windows.',
    'classical/README':'Follow stability boundaries of attracting Chua orbits as the three other controls change. Reproduce the interval proofs.',
    'doubled/README':'Learn how to tell symmetry breaking from period doubling at a common endpoint of two stability windows.',
    'global/ITINERARY':'Read the diode switching sequence from a voltage trace. Test cyclic words and exclude grazing on entire layers of Chua’s circuit.',
    'global-width/README':'Calculate a Chua stability window from a peak count or period. Find coexisting cycles at an exact beta across 517 verified windows.',
    'finite-width/README':'Predict the width of periodic windows in Chua’s circuit with less than 0.03% relative error for one family from signed period 54 onward.',
    'symmetric/README':'Explore 186 distinct layers represented by 201 symmetric Chua cycles. Interval continuation separates orbits with the same knot and voltage word.',
    'partner/README':'A crossing test for an orbit and its opposite distinguishes asymmetric Chua layers from a single period of the voltage signal.',
    'self/README':'Distinguish periodic orbits in Chua’s circuit by lifting their knot diagrams to a cyclic cover and solving color equations.',
    'join/WIDTHS':'Compute both stability boundaries of an attracting Chua cycle as the other three circuit parameters change. Includes proofs and downloadable code.',
    'stopping/README':'A periodic sink in the Chua atlas needs at least three peaks and four switches. See the sharp bounds, sign restrictions and interval proof.'
  };
  for (const [path,description] of Object.entries(descriptions)) {
    chuaStudies.get('results/chua-'+path+'.md').description=description;
  }
  const illustrations = await createFeaturedImages(projects, output, cache);
  const markProject = slug('griboedow/chaos-attractor-lab');
  if (markProject) {
    const raster = join(output, 'assets', 'chaos-brand-source.webp');
    // Crop the lab's original Case 45941 portrait to the fan, excluding the title and white margins.
    await createThumbnail(markProject, 'docs/assets/portraits/forms-20261122-fan.png', raster, cache, 96,
      [0.3135, 0.145, 0.666, 0.909]);
    const icon = chaosBrand('data:image/webp;base64,' + (await readFile(raster)).toString('base64'));
    setSiteBrand(icon);
    await writeFile(join(output, 'assets', 'chaos-brand.svg'), icon);
    await rm(raster);
  }
  const context = {resolvePage, resolveAttachment, pathType, repoSha:name=>slug(name)?.sha, distDirectory:output};
  for (const p of projects) {
    const reports = await loadSupplements(p, cache, p.supplements, context);
    for (const report of reports) Object.assign(p.entries.get(report.path), report);
  }
  const sentences = new Intl.Segmenter('en', {granularity:'sentence'});
  for (const p of projects) {
    const catalog = catalogUrl(p.repo);
    const localFigures = p.repo === 'chua-gpu-atlas' ? await chuaFigures(p, cache, output) : null;
    const list = [...p.entries.values()];
    const catalogBody = renderCatalog(p,list);
    const catalogIds = [...catalogBody.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]).join(' ');
    await page(catalog,layout({repo:p.repo,title:p.title + ' research catalog',description:'Browse all published studies, results and project documentation from ' + p.title + '.',url:catalog,body:'<div class="frame catalog-frame">' + projectNav(p,'catalog') + catalogBody + '</div>'}));
    for (const entry of p.entries.values()) {
      const {path,title,url} = entry;
      let html = entry.html ?? renderMarkdown(p.documents.get(path), {repo:p.repo, path, sha:p.sha, resolveArchiveLink:p.resolveArchiveLink, ...context});
      if (p.repo === 'chua-cantor-spectrum' && path === 'docs/09-spectrum.md') html = addSpectrum(html);
      if (p.repo === 'chua-cantor-spectrum' && path === 'docs/15-twins.md') html = addTwins(html);
      if (p.repo === 'chua-cantor-spectrum' && path === 'docs/25-prediction.md') html = addPrediction(html);
      if (localFigures && !entry.html) {
        html = await embedInverse(localFigures(html), path, p, cache);
        if (path === 'docs/chua-faq.md') html = questions(html);
        if (path === 'docs/chua-simulator.md') html = simulator(html);
        if (path === 'docs/chua-layer-cards.md') html = linkCards(html, projectUrl(p.repo));
      }
      const encoded = path.split('/').map(encodeURIComponent).join('/');
      const origin = 'https://github.com/Griboedow/' + p.repo;
      const overview = path === 'README.md';
      const article = /<h1[ >]/.test(html) ? html : '<h1>' + escape(title) + '</h1>' + html;
      let content = overview ? await withProjectFigures(article,p,output,cache,illustrations) : article;
      if (overview && p.repo === 'chaos-attractor-lab') content = await addAtlas(content,p,cache,output);
      if (p.repo === 'chaos-attractor-lab' && path === 'docs/frontier.md') content = await addFrontier(content,p,cache,output);
      if (p.repo === 'chaos-attractor-lab' && path === 'docs/frontier-marked.md') content = addLoopTest(content);
      if (p.repo === 'chaos-attractor-lab') {
        const test = /^docs\/frontier-(five|three|twelve)\.md$/.exec(path);
        if (test) content = addObservationTest(content,test[1]);
        const hidden = /^docs\/frontier-(kick|pulses|cubic|noise|alias|information|actuator)\.md$/.exec(path);
        if (hidden) content = addHidden(content,hidden[1]);
      }
      if (p.repo === 'chaos-attractor-lab' && path === 'docs/atlas-lace.md') content = addCubeDemo(content);
      if (p.repo === 'chaos-attractor-lab' && path === 'docs/attraction-audit.md') content = await auditIndex(content,p,cache);
      const body = `<div class="frame article-frame">${projectNav(p,overview ? 'overview' : 'study',catalogIds)}
      <article class="paper${p.repo === 'chua-gpu-atlas' ? ' chua-paper' : ''}">${content}</article>
      <aside class="provenance"><strong>Source</strong><div><a href="${origin}/blob/${p.sha}/${encoded}">${escape(path)}</a>
      <span> · revision ${p.sha.slice(0,7)}</span></div><a href="${overview ? catalog : projectUrl(p.repo)}">${overview ? 'All studies' : escape(p.title)}</a></aside></div>`;
      // Skip the opening line of related links in shape lab manuscripts.
      const prose = p.repo === 'chaos-attractor-lab' && path.startsWith('docs/frontier-')
        ? html.replace(/<p>(?:<a [^>]+>[^<]+<\/a>\s*·\s*)+<a [^>]+>[^<]+<\/a><\/p>/g, '')
        : html;
      const description = entry.description || summary(prose,title + ' — ' + p.title);
      if (overview) p.cardDescription = sentences.segment(description).containing(0).segment.trim();
      if (overview && p.repo === 'chua-gpu-atlas') p.cardDescription = description;
      await page(url,layout({repo:p.repo,title,description,url,dataset:dataDescription(p,path,description),type:overview ? 'website' : 'article',math:html.includes('class="katex'),projectOverview:overview,body}));
      if (overview) await writeFile(join(output,'research',p.repo,'README.html'),legacyReadme(p));
      if (overview && p.repo === 'chua-cantor-spectrum') {
        await writeFile(join(output,'research',p.repo,'README.ru.html'),legacyReadme(p,projectUrl(p.repo)+'docs/README.html'));
      }
    }
  }
  await page('/',home(projects,illustrations));
  await page('/privacy.html',layout({title:'Privacy and visitor analytics',description:'What the research site measures and how to opt out of visitor analytics.',url:'/privacy.html',body:privacyBody(analytics)}));
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...urls].sort().map(url=>'  <url><loc>' + site + escape(url) + '</loc></url>').join('\n') + '\n</urlset>\n';
  await writeFile(join(output,'sitemap.xml'),sitemap);
  await writeFile(join(output,'robots.txt'),'User-agent: *\nAllow: /\n\nSitemap: ' + site + '/sitemap.xml\n');
  const revision = {publisher:process.env.GITHUB_SHA || 'local',sources:Object.fromEntries(projects.map(p=>[p.repo,p.sha]))};
  await writeFile(join(output,'publication.json'), JSON.stringify(revision,null,2) + '\n');
  await writeFile(join(output,'analytics-status.json'), JSON.stringify(analytics,null,2) + '\n');
  await writeFile(join(output,'404.html'),layout({title:'Page not found',description:'Find a research project in the catalog.',url:'/404.html',index:false,body:'<section class="frame missing"><h1>Page not found</h1><a href="/#projects">Browse the research projects</a></section>'}));
  await rm(join(root,'dist'), {recursive:true,force:true});
  await rename(output,join(root,'dist'));
  console.log(projects.map(p=>p.title + ': ' + (p.entries.size - p.supplements.length) + ' Markdown pages, ' + p.supplements.length + ' HTML reports').join('\n'));
  console.log(urls.size + ' URLs in sitemap.');
  console.log(analytics.enabled ? 'Umami analytics configured for the production origin.' : 'Umami analytics disabled: no website ID configured.');
} catch (error) {
  await rm(output,{recursive:true,force:true});
  throw error;
}

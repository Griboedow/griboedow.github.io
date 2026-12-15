import { readFileSync } from 'node:fs';
import { analyticsScript } from './analytics.mjs';

export const site = 'https://griboedow.github.io';
const siteName = 'Nikolai Kochkin’s Personal Projects';
let orbit = readFileSync(new URL('../static/assets/ikeda-mark.svg', import.meta.url), 'utf8').trim();
export function setSiteBrand(svg) { orbit = svg; }
export function chaosBrand(portrait) {
  // Reveal the original lab portrait through a brightness matte, not a tracing.
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><desc>Scalloped cavity fan from pulsed optical feedback, Chaos Attractor Lab, Case 45941.</desc><style>.orbit-tint{flood-color:#075d62}@media(prefers-color-scheme:dark){.orbit-tint{flood-color:#75e4c4}}</style><filter id="orbit-matte" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -4.5 -1 0 0 5.31" result="matte"/><feComposite in="matte" in2="SourceAlpha" operator="in" result="clippedMatte"/><feFlood class="orbit-tint" flood-color="#075d62" result="ink"/><feComposite in="ink" in2="clippedMatte" operator="in"/></filter><image x="0" y="1" width="64" height="62" href="' + portrait + '" filter="url(#orbit-matte)"/></svg>';
}

export function escape(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

export const names = {
  'chua-gpu-atlas': 'Chua GPU Atlas',
  'chaos-attractor-lab': 'Chaos Attractor Lab',
  'chua-cantor-spectrum': 'Chua Cantor Spectrum',
  'math-models': 'Mathematical Models',
  'seti-on-a-shoestring': 'SETI on a Shoestring'
};

export function projectUrl(repo) { return '/research/' + repo + '/'; }

export function catalogUrl(repo) { return projectUrl(repo) + 'catalog/'; }

export function documentUrl(repo, path) {
  if (path === 'README.md') return projectUrl(repo);
  return projectUrl(repo) + path.split('/').map(encodeURIComponent).join('/').replace(/\.(md|markdown)$/i, '.html');
}

export function layout({ title, description, url, body, math = false, type = 'website', image, index = true, repo, dataset, projectOverview = false }) {
  // Some imported research pages carry a legacy spelling in visible bylines.
  const preferred = value => String(value).replace(/\bNikolay Kochkin\b/g, 'Nikolai Kochkin');
  title = preferred(title);
  description = preferred(description);
  body = preferred(body);
  const siteIcon = 'data:image/svg+xml,' + encodeURIComponent(orbit);
  const brandMark = orbit.replace('<svg ', '<svg class="brand-mark brand-mark--fan" width="38" height="38" aria-hidden="true" focusable="false" ');
  const topic = url.endsWith('/chua-faq.html') ? ' · Equations, parameters and chaos'
    : url.endsWith('/chua-simulator.html') ? ' · Double scroll and periodic orbits'
    : repo === 'chua-gpu-atlas' && projectOverview ? ' · Periodic orbits, windows and knots' : '';
  const fullTitle = url === '/' ? siteName : title + topic + ' · Nikolai Kochkin';
  const chaos = repo === 'chaos-attractor-lab';
  if (chaos && projectOverview && !image) image = '/assets/chaos-two-ring-orbit.webp';
  const chua = repo === 'chua-gpu-atlas';
  const spectrum = repo === 'chua-cantor-spectrum';
  const language = 'en';
  if (spectrum && !image) image = projectUrl(repo) + 'figures/spectrum.png';
  const inverse = chua && (/\/results\/chua-growth\/(?:EXPONENTIAL|CAPACITY)\.html$/.test(url) ? 'growth' : /\/results\/chua-(design|signal|genealogy|global|global-width|peak-knots|torus)\/README\.html$/.exec(url)?.[1]);
  const simulator = chua && url.endsWith('/chua-simulator.html');
  const faq = chua && url.endsWith('/chua-faq.html');
  if (chua && !image && (projectOverview || simulator || inverse || faq || url.includes('chua-layer-forecast'))) {
    image = '/assets/chua-periodic-orbit-layers.webp';
  }
  const metadata = (chua || chaos || spectrum) && index ? {
    '@context':'https://schema.org', '@type':type === 'article' ? 'TechArticle' : 'WebPage',
    name:title, headline:title, description, url:site + url, inLanguage:language,
    ...(image && { image:site + image }),
    author:{ '@type':'Person', name:'Nikolai Kochkin', url:site + '/' },
    isPartOf:{ '@type':'WebSite', name:siteName, url:site + '/' },
    about:{ '@type':'Thing', name:chua || spectrum ? 'Chua’s circuit' : 'Attractors in dynamical systems' },
    ...(dataset && { mainEntity:{...dataset,url:site+url} }),
    ...(simulator && { mainEntity: {
      '@type':'WebApplication', name:'Chua’s circuit simulator',
      url:site + url, applicationCategory:'EducationalApplication', operatingSystem:'Any',
      browserRequirements:'JavaScript and Web Workers', isAccessibleForFree:true
    } }),
    ...(projectOverview && { hasPart:{ '@type':'SoftwareSourceCode', name:names[repo], codeRepository:'https://github.com/Griboedow/' + repo } }),
  } : null;
  return `<!doctype html>
<html lang="${language}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${escape(fullTitle)}</title>
<meta name="description" content="${escape(description)}">
${index ? '<link rel="canonical" href="' + site + escape(url) + '">' : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${escape(fullTitle)}"><meta property="og:description" content="${escape(description)}">
<meta property="og:site_name" content="${escape(siteName)}">
<meta property="og:type" content="${type}"><meta property="og:url" content="${site}${escape(url)}">
${image ? '<meta property="og:image" content="' + site + escape(image) + '">' : ''}
${metadata ? '<script type="application/ld+json">' + JSON.stringify(metadata).replaceAll('<','\\u003c') + '</script>' : ''}
<link rel="icon" type="image/svg+xml" href="${siteIcon}">
<link rel="stylesheet" href="/assets/site.css">
${inverse ? '<link rel="stylesheet" href="/assets/' + inverse + '.css"><script type="module" src="/chua-' + inverse + '.js"></script>' : ''}
${simulator ? '<link rel="stylesheet" href="/assets/simulator.css"><script type="module" src="/chua-simulator.js"></script>' : ''}
${chaos && (projectOverview || url.endsWith('/docs/attraction-audit.html')) ? '<link rel="stylesheet" href="/assets/portrait-filter.css">' : ''}
${chaos && url.endsWith('/docs/attraction-audit.html') ? '<script type="module" src="/audit.js"></script>' : ''}
${chaos && url.endsWith('/docs/atlas-lace.html') ? '<link rel="stylesheet" href="/assets/atlas.css"><script type="module" src="/cube-pair.js"></script>' : ''}
${chaos && url.endsWith('/docs/frontier.html') ? '<link rel="stylesheet" href="/assets/frontier.css"><script type="module" src="/frontier.js"></script>' : ''}
${chaos && url.endsWith('/docs/frontier-marked.html') ? '<link rel="stylesheet" href="/assets/marked.css"><script type="module" src="/marked.js"></script>' : ''}
${chaos && /\/docs\/frontier-(kick|pulses|cubic|noise|alias|information|actuator)\.html$/.test(url) ? '<link rel="stylesheet" href="/assets/hidden.css"><script type="module" src="/hidden.js"></script>' : ''}
${chaos && /\/docs\/frontier-(five|three|twelve)\.html$/.test(url) ? '<link rel="stylesheet" href="/assets/observations.css"><script type="module" src="/observations.js"></script>' : ''}
${chaos && projectOverview ? '<link rel="stylesheet" href="/assets/atlas.css"><script type="module" src="/atlas.js"></script>' : ''}
${chua && projectOverview ? '<link rel="stylesheet" href="/assets/chua.css"><script defer src="/chua.js"></script>' : ''}
${url === '/' ? '<link rel="stylesheet" href="/assets/home-projects.css">' : ''}
${projectOverview ? '<link rel="stylesheet" href="/assets/project-figures.css"><script defer src="/legacy-catalog.js"></script>' : ''}
${spectrum && url.endsWith('/docs/15-twins.html') ? '<link rel="stylesheet" href="/assets/twins.css"><script type="module" src="/twins.js"></script>' : ''}
${spectrum && url.endsWith('/docs/25-prediction.html') ? '<link rel="stylesheet" href="/assets/prediction.css"><script type="module" src="/prediction.js"></script>' : ''}
${spectrum && url.endsWith('/docs/09-spectrum.html') ? '<link rel="stylesheet" href="/assets/spectrum.css"><script type="module" src="/spectrum.js"></script>' : ''}
${math ? '<link rel="stylesheet" href="/assets/katex/katex.min.css">' : ''}
${analyticsScript({ url, repo, index })}
</head><body${spectrum ? ' class="spectrum-study"' : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="mast"><div class="frame"><a href="/" class="brand">${brandMark}${escape(siteName)}</a>
<nav aria-label="Main">${url === '/' ? '' : '<a href="/#projects">Projects</a>'}<a href="https://github.com/Griboedow${repo ? '/' + escape(repo) : ''}">GitHub</a></nav></div></header>
<main id="main">${body}</main>
<footer class="foot"><div class="frame"><span>Nikolai Kochkin · Personal Projects</span><a href="/privacy.html">Privacy</a><a href="https://github.com/Griboedow/griboedow.github.io">Site source</a></div></footer>
</body></html>\n`;
}

export function home(projects, illustrations) {
  const cards = projects.map(project => {
    const art = illustrations.find(item => item.repo === project.repo);
    const overview = projectUrl(project.repo);
    const thumb = art ? `<img class="project-thumb" src="${escape(art.image)}" width="${art.width}" height="${art.height}" alt="${escape(art.alt)}" style="background-color:${escape(art.background)}">` : '';
    const label = art?.overviewSection?.label || art?.viewerLink;
    const destination = art?.overviewSection ? overview + '#' + art.overviewSection.fragment : art?.url;
    const simulator = project.repo === 'chua-gpu-atlas' ? `<a class="project-shortcut" href="${overview}docs/chua-simulator.html">Simulate a circuit</a><a class="project-shortcut" href="${overview}results/chua-torus/README.html#torus">Choose a knot</a><a class="project-shortcut" href="${overview}results/chua-design/README.html#design">Design an orbit</a><a class="project-shortcut" href="${overview}results/chua-global/README.html#global">Compare layers</a>` : '';
    const shortcut = label ? `<a class="project-shortcut" href="${escape(destination)}">${escape(label)}</a>` : '';
    const study = art?.studyLabel ? `<a class="project-shortcut" href="${escape(art.url)}">${escape(art.studyLabel)}</a>` : '';
    const article = project.articleUrl ? `<a class="project-shortcut" href="${overview}docs/09-spectrum.html#levels">Explore levels</a><a class="project-shortcut" href="${overview}docs/15-twins.html#phase-twins">Phase twins</a><a class="project-shortcut" href="${overview}docs/25-prediction.html#prediction-rate">Prediction rate</a><a class="project-shortcut" href="${escape(project.articleUrl)}">Full article</a>` : '';
    return `<li>${thumb}<div class="project-body"><h2>${escape(project.title)}</h2><p class="project-description">${escape(project.cardDescription)}</p>
      <div class="project-links"><a class="project-overview" href="${overview}" aria-label="${escape(project.title)} project overview">Project overview</a>${simulator}${shortcut}${article}${study}</div></div></li>`;
  }).join('');
  const body = `<div class="hero-wrap home-attractor-backdrop"><section class="frame home-intro" aria-label="About this site">
    <div class="hero-copy"><p class="intro">I keep notes here on things I’ve tinkered with, so someone asking the same questions can find them through a Google search.</p>
    <p class="intro">I do this for fun. I’d love to spot a pattern nobody’s seen before or try an experiment nobody’s run. If any of this helps you or gives you an idea of your own, I’ll be glad.</p>
    <p class="intro">Take the results with a grain of salt. I did most of this work with Codex, using the most capable model I had access to at the time. Please double-check anything you build on.</p></div>
    </section></div>
    <nav class="project-choices frame" id="projects" aria-labelledby="projects-heading"><h1 id="projects-heading">Projects</h1><ul>${cards}</ul></nav>`;
  return layout({title:siteName,description:'Nikolai Kochkin’s personal research notes on chaotic attractors, Chua’s circuit, 3D-printed mechanisms and the search for extraterrestrial technology.',url:'/',image:illustrations[0]?.image,body});
}

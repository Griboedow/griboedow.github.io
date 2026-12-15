import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { checkAnalytics, inspectAnalyticsHtml } from './check-analytics.mjs';
import { repositories as projects } from './sources.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const fixtureId = '12345678-1234-4234-8234-123456789abc';
const origin = 'https://griboedow.github.io';

const renderScript = `
  import { layout, home } from './publisher/layout.mjs';
  import { getAnalyticsConfig } from './publisher/analytics.mjs';
  const projects = ${JSON.stringify(projects)};
  const pages = [{url:'/',project:'site',kind:'home',html:home([],[])}];
  for (const repo of projects) {
    for (const [kind, suffix] of [['overview',''],['catalog','catalog/'],['article','docs/important-study.html'],['supplement','results/atlas/report.html']]) {
      const url = '/research/' + repo + '/' + suffix;
      pages.push({ url, project:repo, kind, html:layout({
        title:'Research & evidence', description:'An analytics integration fixture.',
        url, repo, projectOverview:kind === 'overview',
        body:'<article><h1>Research</h1><p>Readable without analytics.</p><pre>&lt;script src="/analytics.js"&gt;&lt;/script&gt;</pre></article>'
      }) });
    }
  }
  for (const options of [
    {url:'/404.html',index:false},
    {url:'/privacy.html'},
    {url:'/research/chua-gpu-atlas/docs/private-preview.html',repo:'chua-gpu-atlas',index:false},
    {url:'/research/chua-gpu-atlas/README.html',repo:'chua-gpu-atlas'},
    {url:'/research/chua-cantor-spectrum/README.ru.html',repo:'chua-cantor-spectrum'},
    {url:'/unrelated.html'},
    {url:'/research/unknown-project/docs/study.html',repo:'unknown-project'}
  ]) pages.push({...options,kind:'excluded',html:layout({...options,title:'Excluded',description:'Not tracked.',body:'<h1>Excluded</h1>'})});
  console.log(JSON.stringify({config:getAnalyticsConfig(),pages}));
`;

function render(websiteId) {
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', renderScript], {
    cwd: root,
    env: { ...process.env, UMAMI_WEBSITE_ID: websiteId },
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  }));
}

test('one shared loader covers the homepage and every current research section', () => {
  const { config, pages } = render(fixtureId);
  assert.deepEqual(config, { provider:'umami', enabled:true, websiteId:fixtureId, productionOrigin:origin });
  for (const page of pages.filter(page => page.kind !== 'excluded')) {
    const parsed = inspectAnalyticsHtml(page.html);
    assert.equal(parsed.loaders.length, 1, `${page.kind}: ${page.url}`);
    assert.equal(parsed.trackers.length, 0, 'The third-party SDK must be behind the local privacy gate.');
    const loader = parsed.loaders[0];
    assert.ok(loader.inHead && Object.hasOwn(loader, 'defer'), 'Analytics must not block page rendering.');
    assert.equal(loader['data-website-id'], fixtureId);
    assert.equal(loader['data-page-path'], page.url);
    assert.equal(loader['data-project'], page.project);
    assert.deepEqual(parsed.canonicals, [origin + page.url]);
    assert.ok(page.html.includes('<main id="main">'), 'The content remains available before analytics loads.');
  }
});

test('404, privacy, noindex previews, redirect aliases and unknown paths are not tracked', () => {
  for (const page of render(fixtureId).pages.filter(page => page.kind === 'excluded')) {
    const parsed = inspectAnalyticsHtml(page.html);
    assert.deepEqual(parsed.loaders, [], page.url);
    assert.deepEqual(parsed.trackers, [], page.url);
  }
});

test('an explicit empty ID disables every template, including all research pages', () => {
  const { config, pages } = render('');
  assert.deepEqual(config, { provider:'umami', enabled:false, websiteId:null, productionOrigin:origin });
  for (const page of pages) {
    const parsed = inspectAnalyticsHtml(page.html);
    assert.deepEqual(parsed.loaders, [], page.url);
    assert.deepEqual(parsed.trackers, [], page.url);
  }
});

test('invalid configured IDs fail the integration instead of producing broken or injectable tracking code', () => {
  for (const websiteId of ['not-a-uuid', '00000000-0000-0000-0000-000000000000', '\"><script src="https://example.org/evil.js"></script>']) {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', renderScript], {
      cwd:root, env:{...process.env,UMAMI_WEBSITE_ID:websiteId}, encoding:'utf8',
    });
    assert.notEqual(result.status, 0, 'Invalid ID was accepted: ' + websiteId);
    assert.match(result.stderr, /(?:website|uuid|umami|analytics)/i);
  }
});

async function fixtureBuild(websiteId) {
  const directory = await mkdtemp(join(tmpdir(), 'research-analytics-'));
  const rendered = render(websiteId);
  const published = rendered.pages.filter(page => page.kind !== 'excluded');
  // Privacy is published in the sitemap but deliberately receives no tracker.
  published.push(rendered.pages.find(page => page.url === '/privacy.html'));
  for (const page of published) {
    const file = page.url.endsWith('/') ? page.url.slice(1) + 'index.html' : page.url.slice(1);
    await mkdir(dirname(join(directory, file)), {recursive:true});
    await writeFile(join(directory, file), page.html);
  }
  await writeFile(join(directory, '404.html'), rendered.pages.find(page => page.url === '/404.html').html);
  for (const project of projects) {
    const path = '/research/' + project + '/';
    await writeFile(join(directory, path, 'README.html'), `<!doctype html><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${path}"><link rel="canonical" href="${origin}${path}">`);
  }
  await writeFile(join(directory, 'sitemap.xml'), '<urlset>' + published.map(page => `<url><loc>${origin}${page.url}</loc></url>`).join('') + '</urlset>');
  await writeFile(join(directory, 'analytics-status.json'), JSON.stringify(rendered.config));
  await writeFile(join(directory, 'analytics.js'), '/* the real build copies the browser loader here */');
  return directory;
}

test('the distribution gate validates configured and disabled builds, including aliases outside the sitemap', async () => {
  for (const websiteId of [fixtureId, '']) {
    const directory = await fixtureBuild(websiteId);
    try {
      const report = await checkAnalytics(directory);
      assert.equal(report.enabled, Boolean(websiteId));
      assert.equal(report.coverage.site, 1);
      for (const project of projects) assert.equal(report.coverage[project], 4);
      assert.equal(report.checked, 3 + 5 * projects.length);
    } finally {
      await rm(directory, {recursive:true,force:true});
    }
  }
});

test('the distribution gate rejects a missing script, duplicate beacon and mismatched project attribution', async () => {
  const mutations = [
    html => html.replace(/<script\b[^>]*\bsrc="\/analytics\.js"[^>]*><\/script>/, ''),
    html => html.replace('</head>', '<script src="https://cloud.umami.is/script.js" data-website-id="' + fixtureId + '"></script></head>'),
    html => html.replace('data-project="chua-gpu-atlas"', 'data-project="math-models"'),
  ];
  for (const mutate of mutations) {
    const directory = await fixtureBuild(fixtureId);
    try {
      const page = render(fixtureId).pages.find(page => page.project === 'chua-gpu-atlas' && page.kind === 'article');
      await writeFile(join(directory, page.url.slice(1)), mutate(page.html));
      await assert.rejects(() => checkAnalytics(directory));
    } finally {
      await rm(directory, {recursive:true,force:true});
    }
  }
});

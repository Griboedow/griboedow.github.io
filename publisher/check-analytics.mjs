import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sanitizeHtml from 'sanitize-html';
import { repositories } from './sources.mjs';

const origin = 'https://griboedow.github.io';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const defaultDirectory = fileURLToPath(new URL('../dist/', import.meta.url));

// Parse rendered HTML rather than matching strings that may appear in an article's
// code samples, JSON-LD or escaped prose.
export function inspectAnalyticsHtml(html) {
  const result = { loaders: [], trackers: [], canonicals: [], noindex: false, redirect: false };
  let inHead = false;
  sanitizeHtml(html, {
    allowedTags: [],
    allowedAttributes: {},
    onOpenTag(tag, attributes) {
      if (tag === 'head') inHead = true;
      if (tag === 'link' && attributes.rel === 'canonical') result.canonicals.push(attributes.href);
      if (tag === 'meta' && attributes.name?.toLowerCase() === 'robots' &&
          /\b(?:noindex|none)\b/i.test(attributes.content || '')) result.noindex = true;
      if (tag === 'meta' && attributes['http-equiv']?.toLowerCase() === 'refresh') result.redirect = true;
      if (tag === 'script' && attributes.src === '/analytics.js') {
        result.loaders.push({ ...attributes, inHead });
      }
      if ((tag === 'script' && attributes.src !== '/analytics.js' &&
          (attributes['data-website-id'] || /(?:cloud|gateway)\.umami\.is/i.test(attributes.src || ''))) ||
          ((tag === 'img' || tag === 'iframe') && /(?:cloud|gateway)\.umami\.is/i.test(attributes.src || ''))) {
        result.trackers.push({ tag, ...attributes });
      }
    },
    onCloseTag(tag) {
      if (tag === 'head') inHead = false;
    },
  });
  return result;
}

function htmlFileForPath(pathname) {
  const path = decodeURIComponent(pathname).slice(1);
  return path === '' || path.endsWith('/') ? path + 'index.html' : path;
}

function projectForPath(pathname) {
  if (pathname === '/') return 'site';
  const match = /^\/research\/([^/]+)\//.exec(pathname);
  return match && repositories.includes(match[1]) ? match[1] : null;
}

async function htmlFiles(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(join(directory, prefix), { withFileTypes: true })) {
    const path = prefix ? prefix + '/' + entry.name : entry.name;
    if (entry.isDirectory()) files.push(...await htmlFiles(directory, path));
    else if (entry.isFile() && /\.html$/i.test(path)) files.push(path);
  }
  return files;
}

/** Verify the complete build, including redirects omitted from the sitemap. */
export async function checkAnalytics(directory = defaultDirectory) {
  const root = resolve(directory);
  const status = JSON.parse(await readFile(join(root, 'analytics-status.json'), 'utf8'));
  assert.equal(status.provider, 'umami', 'The public analytics status must identify Umami.');
  assert.equal(status.productionOrigin, origin, 'Analytics must target the production origin.');
  assert.equal(typeof status.enabled, 'boolean', 'Analytics status must explicitly say whether it is enabled.');
  if (status.enabled) {
    assert.ok(typeof status.websiteId === 'string' && uuid.test(status.websiteId), 'An enabled build needs a website UUID.');
    assert.notEqual(status.websiteId, '00000000-0000-0000-0000-000000000000', 'A nil website UUID is not configured.');
  } else {
    assert.equal(status.websiteId, null, 'A disabled build must not advertise a configured website ID.');
  }

  const sitemap = await readFile(join(root, 'sitemap.xml'), 'utf8');
  const published = new Map();
  for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = new URL(match[1].replace(/&amp;/g, '&'));
    assert.equal(url.origin, origin, 'Sitemap entries must use the production origin.');
    assert.equal(url.search + url.hash, '', 'Published canonical URLs must not contain queries or hashes.');
    const file = htmlFileForPath(url.pathname);
    assert.ok(!published.has(file), 'A page must have only one canonical URL: ' + file);
    published.set(file, url.pathname);
  }

  const coverage = Object.fromEntries(['site', ...repositories].map(project => [project, 0]));
  let excluded = 0;
  let checked = 0;
  for (const file of await htmlFiles(root)) {
    const html = await readFile(join(root, file), 'utf8');
    const parsed = inspectAnalyticsHtml(html);
    assert.equal(parsed.trackers.length, 0, 'An external tracker bypasses the privacy gate: ' + file);
    const canonicalPath = published.get(file);
    const project = canonicalPath && projectForPath(canonicalPath);
    const eligible = Boolean(project && canonicalPath !== '/privacy.html' && canonicalPath !== '/404.html' &&
      !parsed.noindex && !parsed.redirect && !/^\/research\/[^/]+\/README(?:\.ru)?\.html$/.test(canonicalPath));

    if (!status.enabled || !eligible) {
      assert.equal(parsed.loaders.length, 0, 'Analytics must be absent on this page: ' + file);
      excluded++;
    } else {
      assert.equal(parsed.loaders.length, 1, 'Expected exactly one analytics loader: ' + file);
      const loader = parsed.loaders[0];
      assert.ok(loader.inHead, 'The deferred loader belongs in the shared head: ' + file);
      assert.ok(Object.hasOwn(loader, 'defer'), 'The loader must not block rendering: ' + file);
      assert.equal(loader['data-website-id'], status.websiteId, 'Website ID differs from the status: ' + file);
      assert.equal(loader['data-page-path'], canonicalPath, 'Tracked path differs from the canonical URL: ' + file);
      assert.equal(loader['data-project'], project, 'Incorrect project attribution: ' + file);
      assert.deepEqual(parsed.canonicals, [origin + canonicalPath], 'The tracked page must have one matching canonical URL: ' + file);
    }
    if (eligible) coverage[project]++;
    checked++;
  }

  for (const [file] of published) {
    const localPath = resolve(root, file);
    assert.ok(relative(root, localPath) !== '..' && !relative(root, localPath).startsWith('../'), 'Invalid sitemap path.');
    await readFile(localPath);
  }
  assert.equal(coverage.site, 1, 'The homepage must be covered.');
  for (const project of repositories) {
    assert.ok(coverage[project] >= 3, 'Expected overview, catalog and study coverage for ' + project);
  }
  assert.ok(excluded >= 1, 'Expected at least the untracked 404 or verification pages.');
  const loader = await readFile(join(root, 'analytics.js'), 'utf8');
  assert.ok(loader.length > 0, 'The analytics loader must be copied into the output.');
  return { enabled: status.enabled, checked, excluded, coverage };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await checkAnalytics(process.argv[2] || defaultDirectory);
  console.log(`Verified analytics ${result.enabled ? 'enabled' : 'disabled'} across ${result.checked} HTML files; ${result.excluded} pages without a tracker.`);
  console.log(Object.entries(result.coverage).map(([project, count]) => `${project}: ${count} eligible page(s)`).join('\n'));
}

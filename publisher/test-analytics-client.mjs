import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { repositories } from './sources.mjs';

const source = await readFile(new URL('../static/analytics.js', import.meta.url), 'utf8');
const origin = 'https://griboedow.github.io';
const website = '12345678-1234-4234-8234-123456789abc';
const project = 'chua-gpu-atlas';
const path = '/research/chua-gpu-atlas/docs/chua-simulator.html';

// Exercise the actual classic script in a browser-shaped VM. Forbidden storage
// properties throw, so a successful load also proves our loader did not read or
// write them. Browser/network contract coverage is in test-analytics-browser.mjs.
function page(options = {}) {
  const attributes = {
    'data-website-id': website,
    'data-page-path': path,
    'data-project': project,
    ...options.attributes,
  };
  const inserted = [];
  const document = {
    currentScript: { getAttribute: name => attributes[name] ?? null },
    title: options.title ?? 'Chua circuit simulator · Research notes',
    referrer: options.referrer ?? 'https://www.google.com/search?q=private+query#private',
    head: { appendChild: element => { inserted.push(element); } },
    createElement(tag) {
      assert.equal(tag, 'script');
      const attrs = {};
      return { attrs, setAttribute: (name, value) => { attrs[name] = value; } };
    },
  };
  const navigator = { ...options.navigator };
  const location = new URL(options.url ?? origin + path);
  const window = { document, navigator, location, ...options.window };
  for (const [owner, key] of [[document, 'cookie'], [window, 'localStorage'], [window, 'sessionStorage'], [window, 'indexedDB']]) {
    Object.defineProperty(owner, key, {
      get() { throw new Error('Forbidden storage read: ' + key); },
      set() { throw new Error('Forbidden storage write: ' + key); },
    });
  }
  const context = vm.createContext({ window, document, navigator, location, URL, URLSearchParams, Promise });
  const run = () => vm.runInContext(source, context, { filename: 'analytics.js', timeout: 1000 });
  run();
  return { window, document, navigator, location, inserted, run, hook: window.researchAnalyticsBeforeSend };
}

const plain = value => JSON.parse(JSON.stringify(value));

test('production loads an asynchronous credential-free SDK with all privacy controls', () => {
  const state = page();
  assert.equal(state.inserted.length, 1);
  const tracker = state.inserted[0];
  assert.equal(tracker.src, 'https://cloud.umami.is/script.js');
  assert.equal(tracker.async, true);
  assert.equal(tracker.crossOrigin, 'anonymous');
  assert.equal(tracker.referrerPolicy, 'no-referrer');
  assert.deepEqual(tracker.attrs, {
    'data-website-id': website,
    'data-domains': 'griboedow.github.io',
    'data-auto-track': 'false',
    'data-do-not-track': 'true',
    'data-exclude-search': 'true',
    'data-exclude-hash': 'true',
    'data-fetch-credentials': 'omit',
    'data-before-send': 'researchAnalyticsBeforeSend',
    'data-tag': project,
  });
  assert.equal(typeof state.hook, 'function');
});

test('the homepage and every registered research project are accepted', () => {
  for (const name of repositories) {
    const canonical = '/research/' + name + '/';
    const state = page({ url: origin + canonical, attributes: { 'data-project': name, 'data-page-path': canonical } });
    assert.equal(state.inserted.length, 1, name);
    assert.equal(state.hook('event', {}).tag, name);
  }
  const home = page({ url: origin + '/index.html', attributes: { 'data-project': 'site', 'data-page-path': '/' } });
  assert.equal(home.inserted.length, 1);
  assert.equal(home.hook('event', {}).url, '/');
});

test('a newly registered project needs no second client-side whitelist', () => {
  const future = 'future-study-2027';
  assert.ok(!repositories.includes(future), 'exercise a project absent from the current publisher list');
  for (const canonical of ['/research/' + future + '/', '/research/' + future + '/docs/first-result.html']) {
    const state = page({ url: origin + canonical, attributes: { 'data-project': future, 'data-page-path': canonical } });
    assert.equal(state.inserted.length, 1);
    const payload = state.hook('event', {});
    assert.equal(payload.tag, future);
    assert.equal(payload.url, canonical);
  }
});

test('invalid project slugs cannot authorize matching-looking paths', () => {
  for (const name of [null, '', 'Future-study', 'future_study', '-future', 'a'.repeat(65), '../future', 'future/other', 'future?x', 'future#x', 'future%2Fother']) {
    const canonical = '/research/' + name + '/';
    const state = page({ attributes: { 'data-project': name, 'data-page-path': canonical } });
    assert.equal(state.inserted.length, 0, String(name));
  }
});

test('the SDK is never loaded for preview, insecure, unrelated or file origins', () => {
  for (const url of [
    'http://localhost:8000' + path,
    'http://127.0.0.1:8000' + path,
    'https://preview.example' + path,
    'http://griboedow.github.io' + path,
    'https://griboedow.github.io:444' + path,
    'https://griboedow.github.io.example' + path,
    'file:///tmp/index.html',
  ]) {
    const state = page({ url });
    assert.equal(state.inserted.length, 0, url);
    assert.equal(state.hook, undefined, url);
  }
});

test('missing, malformed and empty website IDs cannot start collection', () => {
  for (const id of [null, '', 'not-a-uuid', 'YOUR-WEBSITE-ID', '00000000-0000-0000-0000-000000000000', website + ' ', '<script>']) {
    const state = page({ attributes: { 'data-website-id': id } });
    assert.equal(state.inserted.length, 0, String(id));
  }
});

test('canonical paths must be eligible pages belonging to their declared project', () => {
  const invalid = [
    { 'data-page-path': null },
    { 'data-page-path': '/privacy.html', 'data-project': 'site' },
    { 'data-page-path': '/404.html', 'data-project': 'site' },
    { 'data-page-path': '/research/math-models/', 'data-project': project },
    { 'data-page-path': '/research/' + project + '/README.html' },
    { 'data-page-path': '/research/' + project + '/README.ru.html' },
    { 'data-page-path': '/research/' + project + '/figure.png' },
    { 'data-page-path': path + '?email=private' },
    { 'data-page-path': path + '#private' },
    { 'data-page-path': '//evil.example/' },
    { 'data-page-path': 'https://evil.example/' },
    { 'data-page-path': '/research/' + project + '/../math-models/' },
    { 'data-page-path': '/research/' + project + '/%2e%2e/math-models/' },
  ];
  for (const attributes of invalid) assert.equal(page({ attributes }).inserted.length, 0, JSON.stringify(attributes));
});

test('DNT and GPC prevent even the external SDK request', () => {
  for (const options of [
    { navigator: { doNotTrack: '1' } },
    { navigator: { doNotTrack: 1 } },
    { navigator: { doNotTrack: 'yes' } },
    { navigator: { msDoNotTrack: '1' } },
    { window: { doNotTrack: 'yes' } },
    { navigator: { globalPrivacyControl: true } },
  ]) {
    const state = page(options);
    assert.equal(state.inserted.length, 0, JSON.stringify(options));
    assert.equal(state.hook, undefined);
  }
  assert.equal(page({ navigator: { doNotTrack: '0', globalPrivacyControl: false } }).inserted.length, 1);
});

test('a page-level opt-out works without persistent storage', () => {
  for (const query of ['?analytics=off', '?analytics=OFF', '?analytics=on&analytics=off', '?other=1&analytics=off#test']) {
    assert.equal(page({ url: origin + path + query }).inserted.length, 0, query);
  }
  assert.equal(page({ url: origin + path + '?analytics=on' }).inserted.length, 1);
  assert.equal(page({ url: origin + path }).inserted.length, 1);
});

test('one pageview contains only the six allowed fields and does not mutate the SDK payload', () => {
  const state = page({ url: origin + path + '?email=person%40example.org&token=secret#sensitive' });
  const payload = Object.freeze({
    website: 'untrusted', hostname: 'other.example', url: '/wrong?token=secret#secret',
    title: 'Untrusted dynamic title', referrer: 'https://evil.example/private',
    language: 'private', screen: 'private', id: 'private-user-id',
    data: { email: 'person@example.org' }, salt: 'user-id', futureField: 'private',
  });
  assert.deepEqual(plain(state.hook('event', payload)), {
    website, hostname: 'griboedow.github.io', url: path,
    title: 'Chua circuit simulator · Research notes', referrer: 'https://www.google.com', tag: project,
  });
  assert.equal(payload.url, '/wrong?token=secret#secret');
  assert.equal(payload.data.email, 'person@example.org');
});

test('public campaign labels survive while arbitrary queries and fragments are dropped', () => {
  const state = page({
    url: origin + path + '?utm_campaign=Layer-Atlas_2026&utm_source=Telegram&utm_medium=Social&email=private&alpha=12.3#k38',
  });
  assert.equal(state.hook('event', {}).url,
    path + '?utm_source=telegram&utm_medium=social&utm_campaign=layer-atlas_2026');
});

test('ambiguous and non-slug campaign values are discarded', () => {
  for (const query of [
    '?utm_source=person%40example.org',
    '?utm_source=https%3A%2F%2Fprivate.example%2Fpath',
    '?utm_source=%3Dprivate',
    '?utm_source=%2Bprivate',
    '?utm_source=-private',
    '?utm_source=a+b',
    '?utm_source=',
    '?utm_source=' + 'a'.repeat(65),
    '?utm_source=telegram&utm_source=private',
    '?utm_term=private&utm_content=private&gclid=private',
  ]) assert.equal(page({ url: origin + path + query }).hook('event', {}).url, path, query);
  assert.equal(page({ url: origin + path + '?utm_source=' + 'a'.repeat(64) }).hook('event', {}).url,
    path + '?utm_source=' + 'a'.repeat(64));
});

test('referral collection keeps only an external HTTP(S) origin', () => {
  for (const [referrer, expected] of [
    ['', ''],
    ['not a URL', ''],
    [origin + '/research/math-models/?private=yes#secret', ''],
    ['http://griboedow.github.io/old-path', ''],
    ['https://www.google.com/search?q=private#secret', 'https://www.google.com'],
    ['https://user:password@referrer.example/private?q=secret', 'https://referrer.example'],
    ['http://referrer.example/path', 'http://referrer.example'],
    ['javascript:private()', ''],
    ['file:///private.txt', ''],
    ['data:text/html,private', ''],
  ]) assert.equal(page({ referrer }).hook('event', {}).referrer, expected, referrer);
});

test('custom events, identities, error reports and invalid payloads cannot be forwarded', () => {
  const state = page();
  for (const [type, payload] of [
    ['identify', {}], ['error', {}], ['performance', {}], ['replay', {}],
    ['event', null], ['event', undefined], ['event', 'private'], ['event', []],
    ['event', { name: 'click' }], ['event', { name: '' }], ['event', { name: undefined }],
  ]) assert.equal(state.hook(type, payload), false);
  assert.equal(state.hook('event', {}).url, path, 'rejected events do not consume the genuine pageview');
});

test('duplicate script execution and duplicate load notifications do not double count', () => {
  const state = page();
  const firstHook = state.hook;
  state.run();
  assert.equal(state.inserted.length, 1);
  assert.equal(state.window.researchAnalyticsBeforeSend, firstHook);
  let count = 0;
  state.window.umami = { track() { count++; return Promise.resolve(); } };
  state.inserted[0].onload();
  state.inserted[0].onload();
  assert.equal(count, 1);
});

test('the before-send hook admits only one unnamed pageview per document', () => {
  const state = page();
  assert.equal(state.hook('event', {}).url, path);
  assert.equal(state.hook('event', {}), false);
});

test('a pre-existing tracker or hook is not overwritten', () => {
  for (const existing of [() => 'existing', 'existing', false, null, undefined]) {
    const state = page({ window: { researchAnalyticsBeforeSend: existing } });
    assert.equal(state.inserted.length, 0);
    assert.equal(state.window.researchAnalyticsBeforeSend, existing);
  }
  const existing = { track() {} };
  const state = page({ window: { umami: existing } });
  assert.equal(state.inserted.length, 0);
  assert.equal(state.window.umami, existing);
});

test('privacy changes during SDK loading prevent the pageview', () => {
  const state = page();
  let count = 0;
  state.window.umami = { track() { count++; } };
  state.navigator.globalPrivacyControl = true;
  state.inserted[0].onload();
  assert.equal(count, 0);
  assert.equal(state.hook('event', {}), false);
});

test('the hook rechecks current opt-out and origin before every possible send', () => {
  const optedOut = page();
  optedOut.location.search = '?analytics=off';
  assert.equal(optedOut.hook('event', {}), false);
  const moved = page();
  moved.window.location = new URL('https://preview.example' + path);
  assert.equal(moved.hook('event', {}), false);
});

test('in-page URL changes cannot create views or alter the original attribution', () => {
  const state = page({ url: origin + path + '?utm_source=telegram' });
  state.location.search = '?alpha=12&utm_source=other&email=private';
  state.location.hash = '#changed';
  state.document.title = 'Later private title';
  state.document.referrer = 'https://other.example/private';
  const result = state.hook('event', {});
  assert.equal(result.url, path + '?utm_source=telegram');
  assert.equal(result.title, 'Chua circuit simulator · Research notes');
  assert.equal(result.referrer, 'https://www.google.com');
  assert.equal(state.hook('event', {}), false);
});

test('an absent or blocked SDK is harmless and causes no retry', () => {
  const missing = page();
  assert.doesNotThrow(() => missing.inserted[0].onload());
  assert.equal(missing.inserted.length, 1);
  const blocked = page();
  let count = 0;
  blocked.window.umami = { track() { count++; } };
  blocked.inserted[0].onerror();
  blocked.inserted[0].onload();
  blocked.run();
  assert.equal(count, 0);
  assert.equal(blocked.inserted.length, 1);
});

test('both synchronous and asynchronous collection failures stay isolated', async () => {
  for (const track of [
    () => { throw new Error('blocked'); },
    () => Promise.reject(new Error('offline')),
  ]) {
    const state = page();
    state.window.umami = { track };
    assert.doesNotThrow(() => state.inserted[0].onload());
    await Promise.resolve();
    assert.equal(state.document.title, 'Chua circuit simulator · Research notes');
    assert.equal(state.inserted.length, 1);
  }
});

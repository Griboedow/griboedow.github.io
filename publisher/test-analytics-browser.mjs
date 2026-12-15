import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://griboedow.github.io';
const fixtureId = '12345678-1234-4234-8234-123456789abc';
const sdkUrl = 'https://cloud.umami.is/script.js';
const collectUrl = 'https://gateway.umami.is/api/send';
const firstPath = '/research/chua-gpu-atlas/docs/important-study.html';
const secondPath = '/research/chaos-attractor-lab/docs/another-study.html';
let browser;
let loaderSource;

const body = `<article><h1>Readable research</h1><p>Equations and evidence remain available.</p>
  <button id="next-setting" type="button">Change parameter</button><output id="layer-count">8</output>
  <a href="${secondPath}">Next study</a></article>
  <script>document.getElementById('next-setting').addEventListener('click', () => {
    history.replaceState({}, '', '?layers=9#phase');
    document.getElementById('layer-count').textContent = '9';
  });</script>`;

function renderPages(enabled) {
  const script = `
    import { layout } from './publisher/layout.mjs';
    const body = ${JSON.stringify(body)};
    const pages = {};
    for (const [url,repo] of ${JSON.stringify([[firstPath,'chua-gpu-atlas'],[secondPath,'chaos-attractor-lab']])}) {
      pages[url] = layout({title:'Readable research',description:'Integration fixture.',url,repo,body});
    }
    console.log(JSON.stringify(pages));
  `;
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module','-e',script], {
    cwd:root,env:{...process.env,UMAMI_WEBSITE_ID:enabled ? fixtureId : ''},encoding:'utf8',
  }));
}

// A deliberately separate SDK boundary: it implements the documented Umami
// attributes and calls beforeSend on an over-complete payload. Production
// collectors are always intercepted. An optional official SDK smoke test below
// uses the same browser and network boundaries without this substitute.
const sdkFixture = `(() => {
  const script = document.currentScript;
  const attr = name => script.getAttribute('data-' + name);
  const state = window.__umamiFixture = { calls:0, requests:[] };
  const track = () => {
    state.calls++;
    const original = {
      website:attr('website-id'),hostname:location.hostname,
      url:location.pathname + (attr('exclude-search') === 'true' ? '' : location.search) + (attr('exclude-hash') === 'true' ? '' : location.hash),
      title:document.title,referrer:document.referrer,tag:attr('tag'),
      screen:'1920x1080',language:'en',id:'unwanted-identifier',
      data:{email:'must-not-be-sent@example.org'}
    };
    const hook = window[attr('before-send')];
    const payload = typeof hook === 'function' ? hook('event',original) : original;
    if (!payload) return Promise.resolve();
    const request = fetch('${collectUrl}', {
      method:'POST',headers:{'Content-Type':'application/json'},
      credentials:attr('fetch-credentials') || 'omit',
      body:JSON.stringify({type:'event',payload})
    }).then(response => response.json());
    state.requests.push(request);
    return request;
  };
  window.umami = {track};
  if (attr('auto-track') !== 'false') {
    track();
    const originalReplace = history.replaceState;
    history.replaceState = function(...args) { originalReplace.apply(this,args); track(); };
    addEventListener('popstate',track);
  }
})();`;

before(async () => {
  loaderSource = await readFile(new URL('../static/analytics.js', import.meta.url), 'utf8');
  browser = await chromium.launch({
    headless:true,
    ...(process.env.ANALYTICS_CHROMIUM_PATH ? {executablePath:process.env.ANALYTICS_CHROMIUM_PATH} : {}),
  });
});

after(async () => {
  await browser?.close();
});

async function scenario({ enabled=true, browserOrigin=origin, query='', referrer='', privacy={}, blocked=false,
  sdk=sdkFixture, javaScriptEnabled=true } = {}) {
  const context = await browser.newContext({javaScriptEnabled});
  const pages = renderPages(enabled);
  const sdkRequests = [];
  const beacons = [];
  const unexpected = [];
  const errors = [];
  let firstBeacon;
  const received = new Promise(resolve => { firstBeacon = resolve; });

  await context.addInitScript(({privacy,referrer}) => {
    if (privacy.dnt !== undefined) Object.defineProperty(navigator,'doNotTrack',{value:privacy.dnt,configurable:true});
    if (privacy.windowDnt !== undefined) Object.defineProperty(window,'doNotTrack',{value:privacy.windowDnt,configurable:true});
    if (privacy.msDnt !== undefined) Object.defineProperty(navigator,'msDoNotTrack',{value:privacy.msDnt,configurable:true});
    if (privacy.gpc !== undefined) Object.defineProperty(navigator,'globalPrivacyControl',{value:privacy.gpc,configurable:true});
    if (referrer) Object.defineProperty(document,'referrer',{value:referrer,configurable:true});
    window.__analyticsWrites = [];
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(...args) {
      window.__analyticsWrites.push(['storage',...args]);
      return setItem.apply(this,args);
    };
    const cookie = Object.getOwnPropertyDescriptor(Document.prototype,'cookie');
    Object.defineProperty(Document.prototype,'cookie',{
      ...cookie,
      set(value) {
        window.__analyticsWrites.push(['cookie',value]);
        cookie.set.call(this,value);
      },
    });
  },{privacy,referrer});

  // No request from these tests is allowed to leave the browser. Even production
  // hostnames are fulfilled locally, with a test-only website UUID.
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.url() === sdkUrl) {
      sdkRequests.push(request.url());
      return blocked ? route.abort('failed') : route.fulfill({
        status:200,contentType:'application/javascript',body:sdk,
        headers:{'Access-Control-Allow-Origin':'*'},
      });
    }
    if (request.url() === collectUrl) {
      const headers = {
        'Access-Control-Allow-Origin':'*',
        'Access-Control-Allow-Headers':'Content-Type, X-Umami-Website-Id, X-Umami-Hostname, X-Umami-Cache',
        'Access-Control-Allow-Methods':'POST, OPTIONS',
      };
      if (request.method() === 'OPTIONS') return route.fulfill({status:204,headers});
      assert.equal(request.method(),'POST');
      const beacon = request.postDataJSON();
      beacons.push(beacon);
      firstBeacon(beacon);
      return route.fulfill({status:200,contentType:'application/json',headers,body:'{"cache":"test-cache"}'});
    }
    if (url.origin === browserOrigin) {
      if (pages[url.pathname]) return route.fulfill({status:200,contentType:'text/html',body:pages[url.pathname]});
      if (url.pathname === '/analytics.js') return route.fulfill({status:200,contentType:'application/javascript',body:loaderSource});
      if (url.pathname.endsWith('.css')) return route.fulfill({status:200,contentType:'text/css',body:''});
      if (url.pathname.endsWith('.js')) return route.fulfill({status:200,contentType:'application/javascript',body:''});
      if (url.pathname === '/favicon.ico') return route.fulfill({status:204});
    }
    unexpected.push(request.url());
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(browserOrigin + firstPath + query, {waitUntil:'load'});
  return {context,page,sdkRequests,beacons,unexpected,errors,received};
}

async function assertNoBrowserStorage({context,page}) {
  assert.deepEqual(await context.cookies(),[]);
  const storage = await page.evaluate(() => ({
    local:localStorage.length,session:sessionStorage.length,writes:window.__analyticsWrites,
  }));
  assert.deepEqual(storage,{local:0,session:0,writes:[]});
}

test('real rendered page and loader send one sanitized, correctly attributed pageview', {timeout:30000}, async () => {
  const run = await scenario({
    query:'?utm_source=Telegram&utm_medium=social&utm_campaign=chua_launch&email=alice%40example.org&token=private#knot',
    referrer:'https://www.google.com/search?q=private&email=alice%40example.org#fragment',
  });
  try {
    const beacon = await run.received;
    await run.page.evaluate(() => Promise.all(window.__umamiFixture.requests));
    assert.equal(beacon.type,'event');
    assert.deepEqual(beacon.payload,{
      website:fixtureId,hostname:'griboedow.github.io',
      url:firstPath + '?utm_source=telegram&utm_medium=social&utm_campaign=chua_launch',
      title:'Readable research · Nikolai Kochkin',referrer:'https://www.google.com',tag:'chua-gpu-atlas',
    });
    assert.equal(run.sdkRequests.length,1);
    assert.equal(run.beacons.length,1);
    assert.deepEqual(run.errors,[]);
    assert.deepEqual(run.unexpected,[]);
    await assertNoBrowserStorage(run);

    await run.page.getByRole('button',{name:'Change parameter'}).click();
    assert.equal(await run.page.locator('#layer-count').textContent(),'9');
    assert.equal(await run.page.evaluate(() => window.__umamiFixture.calls),1,'Changing a simulator setting must not become a new pageview.');
    assert.equal(run.beacons.length,1);

    await run.page.evaluate(async () => {
      const original = document.querySelector('script[src="/analytics.js"]');
      await new Promise((resolve,reject) => {
        const duplicate = document.createElement('script');
        for (const attribute of original.attributes) duplicate.setAttribute(attribute.name,attribute.value);
        duplicate.onload = resolve;
        duplicate.onerror = reject;
        document.head.append(duplicate);
      });
    });
    assert.equal(run.sdkRequests.length,1,'Duplicate bootstrap execution must not load a second SDK.');
    assert.equal(run.beacons.length,1,'Duplicate bootstrap execution must not send a second pageview.');
  } finally {
    await run.context.close();
  }
});

test('moving to another research section keeps one site ID and changes the project tag', {timeout:30000}, async () => {
  const run = await scenario();
  try {
    await run.received;
    await run.page.getByRole('link',{name:'Next study'}).click();
    await run.page.waitForLoadState('load');
    await run.page.evaluate(() => Promise.all(window.__umamiFixture.requests));
    assert.equal(run.beacons.length,2);
    assert.equal(run.beacons[0].payload.website,fixtureId);
    assert.equal(run.beacons[1].payload.website,fixtureId);
    assert.equal(run.beacons[1].payload.tag,'chaos-attractor-lab');
    assert.equal(run.beacons[1].payload.url,secondPath);
    assert.equal(run.beacons[1].payload.referrer,'','Internal navigation must not create an external acquisition source.');
    await assertNoBrowserStorage(run);
    assert.deepEqual(run.unexpected,[]);
  } finally {
    await run.context.close();
  }
});

test('disabled configuration, privacy preferences and preview origins make no analytics requests', {timeout:60000}, async t => {
  for (const [name,options] of [
    ['unconfigured site',{enabled:false}],
    ['DNT',{privacy:{dnt:'1'}}],
    ['legacy DNT',{privacy:{windowDnt:'yes'}}],
    ['Microsoft DNT',{privacy:{msDnt:'1'}}],
    ['Global Privacy Control',{privacy:{gpc:true}}],
    ['owner opt-out',{query:'?analytics=off'}],
    ['local preview',{browserOrigin:'http://localhost:8000'}],
    ['other hostname',{browserOrigin:'https://preview.example.org'}],
    ['insecure production origin',{browserOrigin:'http://griboedow.github.io'}],
  ]) {
    await t.test(name, async () => {
      const run = await scenario(options);
      try {
        assert.equal(await run.page.getByRole('heading',{name:'Readable research'}).textContent(),'Readable research');
        await run.page.getByRole('button',{name:'Change parameter'}).click();
        assert.equal(await run.page.locator('#layer-count').textContent(),'9');
        assert.deepEqual(run.sdkRequests,[]);
        assert.deepEqual(run.beacons,[]);
        assert.deepEqual(run.errors,[]);
        assert.deepEqual(run.unexpected,[]);
        await assertNoBrowserStorage(run);
      } finally {
        await run.context.close();
      }
    });
  }
});

test('a blocked analytics SDK leaves the research and interactive controls usable', {timeout:30000}, async () => {
  const run = await scenario({blocked:true});
  try {
    assert.equal(run.sdkRequests.length,1);
    assert.equal(run.beacons.length,0);
    assert.equal(await run.page.getByRole('heading',{name:'Readable research'}).textContent(),'Readable research');
    await run.page.getByRole('button',{name:'Change parameter'}).click();
    assert.equal(await run.page.locator('#layer-count').textContent(),'9');
    assert.deepEqual(run.errors,[]);
    await assertNoBrowserStorage(run);
  } finally {
    await run.context.close();
  }
});

test('the research remains readable with JavaScript disabled', {timeout:30000}, async () => {
  const run = await scenario({javaScriptEnabled:false});
  try {
    assert.equal(await run.page.getByRole('heading',{name:'Readable research'}).textContent(),'Readable research');
    assert.equal(await run.page.getByRole('link',{name:'Next study'}).getAttribute('href'),secondPath);
    assert.deepEqual(run.sdkRequests,[]);
    assert.deepEqual(run.beacons,[]);
    assert.deepEqual(await run.context.cookies(),[]);
  } finally {
    await run.context.close();
  }
});

// Maintainers can explicitly supply a downloaded official Umami SDK to verify
// its current contract without sending any hits to the service:
// UMAMI_SDK_PATH=/absolute/path/script.js npm run test:analytics:browser
// The default local suite stays offline. CI separately supplies the downloaded
// official SDK and requires this contract test before deployment.
if (process.env.UMAMI_SDK_PATH) {
  test('the official Umami SDK sends the same sanitized payload without cookies or storage writes', {timeout:30000}, async () => {
    const sdk = await readFile(process.env.UMAMI_SDK_PATH,'utf8');
    const run = await scenario({
      sdk,
      query:'?utm_source=telegram&utm_medium=social&utm_campaign=chua_launch&email=private%40example.org#fragment',
      referrer:'https://source.example.org/private/path?token=private#fragment',
    });
    try {
      const beacon = await run.received;
      assert.equal(beacon.type,'event');
      assert.deepEqual(beacon.payload,{
        website:fixtureId,hostname:'griboedow.github.io',
        url:firstPath + '?utm_source=telegram&utm_medium=social&utm_campaign=chua_launch',
        title:'Readable research · Nikolai Kochkin',referrer:'https://source.example.org',tag:'chua-gpu-atlas',
      });
      assert.equal(run.sdkRequests.length,1);
      assert.equal(run.beacons.length,1);
      assert.deepEqual(run.unexpected,[]);
      assert.deepEqual(run.errors,[]);
      await assertNoBrowserStorage(run);
    } finally {
      await run.context.close();
    }
  });
}

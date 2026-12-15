// One anonymous pageview per document. Simulator controls and in-page navigation
// are deliberately not events. See docs/analytics.md for the collection contract.
(() => {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  try {
    const origin = 'https://griboedow.github.io';
    const hostname = 'griboedow.github.io';
    const loader = document.currentScript;
    if (!loader || 'researchAnalyticsBeforeSend' in window || window.umami) return;

    const website = loader.getAttribute('data-website-id');
    const path = loader.getAttribute('data-page-path');
    const project = loader.getAttribute('data-project');
    if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(website || '') ||
        website === '00000000-0000-0000-0000-000000000000') return;
    const canonical = new URL(path || '', origin);
    if (canonical.origin !== origin || canonical.pathname !== path || canonical.search || canonical.hash) return;
    if (!(path === '/' && project === 'site')) {
      // The publisher selects registered repositories. Validate its slug and
      // canonical path here without maintaining a second project list.
      const base = '/research/' + project + '/';
      if (typeof project !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(project) ||
          !path.startsWith(base) || !/(?:\/|\.html)$/i.test(path) ||
          path === base + 'README.html' || path === base + 'README.ru.html') return;
    }

    function permitted() {
      const { location, navigator } = window;
      const dnt = [navigator.doNotTrack, navigator.msDoNotTrack, window.doNotTrack];
      return location.origin === origin && navigator.globalPrivacyControl !== true &&
        !dnt.some(value => /^(?:1|yes)$/i.test(String(value))) &&
        !new URLSearchParams(location.search).getAll('analytics').some(value => value.toLowerCase() === 'off');
    }
    if (!permitted()) return;

    // Keep only intentionally public campaign labels, never arbitrary queries,
    // simulator settings, fragments, email addresses or complete referral URLs.
    const search = new URLSearchParams(window.location.search);
    const campaign = new URLSearchParams();
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const values = search.getAll(key);
      const value = values[0]?.toLowerCase();
      if (values.length === 1 && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(value || '')) campaign.set(key, value);
    }
    const url = path + (campaign.size ? '?' + campaign.toString() : '');
    const title = String(document.title).slice(0, 500);
    let referrer = '';
    try {
      const source = new URL(document.referrer);
      if (/^https?:$/.test(source.protocol) && source.hostname !== hostname) referrer = source.origin;
    } catch { /* Missing or non-URL referrers represent direct visits. */ }

    let sent = false;
    window.researchAnalyticsBeforeSend = (type, payload) => {
      try {
        if (sent || !permitted() || type !== 'event' || !payload || typeof payload !== 'object' ||
            Array.isArray(payload) || Object.prototype.hasOwnProperty.call(payload, 'name')) return false;
        sent = true;
        // Build an allowlist instead of forwarding new fields a future SDK adds.
        // IP/User-Agent-based visitor estimates are calculated by Umami; no
        // visitor ID, session data, cookie or browser-storage value is generated.
        return { website, hostname, url, title, referrer, tag: project };
      } catch {
        return false;
      }
    };

    const tracker = document.createElement('script');
    tracker.src = 'https://cloud.umami.is/script.js';
    tracker.async = true;
    tracker.crossOrigin = 'anonymous';
    tracker.referrerPolicy = 'no-referrer';
    const attributes = {
      'data-website-id': website,
      'data-domains': hostname,
      'data-auto-track': 'false',
      'data-do-not-track': 'true',
      'data-exclude-search': 'true',
      'data-exclude-hash': 'true',
      'data-fetch-credentials': 'omit',
      'data-before-send': 'researchAnalyticsBeforeSend',
      'data-tag': project,
    };
    for (const [name, value] of Object.entries(attributes)) tracker.setAttribute(name, value);

    let attempted = false;
    tracker.onload = () => {
      if (attempted) return;
      attempted = true;
      try {
        if (permitted() && typeof window.umami?.track === 'function') {
          Promise.resolve(window.umami.track()).catch(() => {});
        }
      } catch { /* Analytics must not interrupt the article or its controls. */ }
    };
    tracker.onerror = () => { attempted = true; };
    document.head.appendChild(tracker);
  } catch { /* A blocked browser API or tracker leaves the page functional. */ }
})();

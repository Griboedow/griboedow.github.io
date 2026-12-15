import { readFileSync } from 'node:fs';
import { repositories } from './sources.mjs';

const settings = JSON.parse(readFileSync(new URL('./analytics-config.json', import.meta.url), 'utf8'));
export const productionOrigin = 'https://griboedow.github.io';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Website IDs are public identifiers, not API credentials. Leave the ID empty
// until a site has actually been registered in the owner's Umami account.
export function getAnalyticsConfig(env = process.env, saved = settings) {
  const value = env.UMAMI_WEBSITE_ID ?? saved.websiteId ?? '';
  if (typeof value !== 'string') throw new Error('UMAMI_WEBSITE_ID must be a UUID string or empty.');
  const websiteId = value.trim().toLowerCase();
  if (websiteId && !uuid.test(websiteId)) {
    throw new Error('Invalid UMAMI_WEBSITE_ID: use the public website UUID from Umami, or leave it empty to disable analytics.');
  }
  return Object.freeze({ provider: 'umami', enabled: Boolean(websiteId), websiteId: websiteId || null, productionOrigin });
}

export function analyticsScript({ url, repo, index = true }, config = getAnalyticsConfig()) {
  if (!config.enabled || !index || url === '/404.html' || url === '/privacy.html') return '';
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) {
    throw new Error('Analytics requires a canonical same-site pathname.');
  }
  const canonical = new URL(url, productionOrigin);
  if (canonical.origin !== productionOrigin || canonical.pathname !== url || canonical.search || canonical.hash) {
    throw new Error('Analytics requires a canonical pathname without query parameters or fragments.');
  }
  let project = 'site';
  if (url !== '/') {
    const match = /^\/research\/([^/]+)\/(.*)$/.exec(url);
    if (!match || !repositories.includes(match[1])) return '';
    if (/^README(?:\.ru)?\.html$/.test(match[2])) return '';
    if (repo !== match[1]) throw new Error('Analytics project does not match the page pathname.');
    project = match[1];
  }
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  return `<script defer src="/analytics.js" data-website-id="${escape(config.websiteId)}" data-page-path="${escape(url)}" data-project="${escape(project)}"></script>`;
}

import { getAnalyticsConfig } from './analytics.mjs';

export function privacyBody(config = getAnalyticsConfig()) {
  const status = config.enabled
    ? 'This site uses Umami to estimate readership, see which studies are read, and understand where readers arrive from.'
    : 'Visitor analytics is currently disabled. This site does not send analytics requests. The description below explains the integration that can be enabled later.';
  return `<section class="frame article-frame"><article class="paper">
<h1>Privacy and visitor analytics</h1>
<p>${status}</p>
<h2>What is measured</h2>
<p>When enabled, the counter records one pageview when the homepage or a research page opens, together with its public title, canonical path and project. It includes the referring website's origin, such as <code>https://www.google.com</code>, without that website's path or query. Optional campaign labels are limited to <code>utm_source</code>, <code>utm_medium</code> and <code>utm_campaign</code>. Other query parameters and all URL fragments are omitted.</p>
<p>The integration does not record searches, simulator settings, clicks, form entries or session replays. It does not set cookies or write identifiers into your browser's local or session storage.</p>
<h2>How visitor estimates work</h2>
<p>Umami receives the usual connection information when a browser contacts its service. According to its <a href="https://docs.umami.is/docs/metric-definitions">metric documentation</a>, it derives a visitor identifier from the website, IP address and browser user agent with a monthly rotating salt, and does not store raw IP addresses in analytics data. There are no cross-site identifiers in this integration.</p>
<p>Umami can also derive browser, operating-system and device categories and an approximate location from the connection information. IP addresses may be processed or recorded separately in the provider's operational and security logs; omitting them from analytics records does not prevent that processing.</p>
<p>These are estimates, not a census of people. Shared networks and similar browsers can be merged; changing networks, browsers or salt periods can split one person into several visitors. Blocked requests are not counted. The Umami Cloud Hobby plan currently retains analytics for six months.</p>
<h2>Your choices</h2>
<p>The counter does not load when your browser exposes an enabled Do Not Track or Global Privacy Control preference. Adding <code>?analytics=off</code> to a page URL also disables analytics on that page. Add <code>&amp;analytics=off</code> when the URL already has a query. This choice is not saved and needs to be present on each page you open.</p>
<p>Local previews, error pages, redirect aliases and this privacy page do not load the counter. If the analytics service is unavailable, the studies and interactive tools still work.</p>
<h2>Service and hosting</h2>
<p>The analytics provider is <a href="https://umami.is/privacy">Umami</a>. See its <a href="https://docs.umami.is/docs/faq">tracking documentation</a> and <a href="https://umami.is/pricing">current plan limits</a>. The website itself is hosted on GitHub Pages; its infrastructure is covered by <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub's privacy statement</a>.</p>
<p><a href="/">Return to the research projects</a></p>
</article></section>`;
}

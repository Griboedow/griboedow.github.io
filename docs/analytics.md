# Visitor analytics

## Current activation state

The integration is implemented for **Umami Cloud Hobby**. The account and website must exist before collection can start. `publisher/analytics-config.json` intentionally contains an empty `websiteId` until the owner provides the real public identifier. No placeholder UUID is sent to production.

Check the deployed [`analytics-status.json`](https://griboedow.github.io/analytics-status.json):

- `enabled: false` means no analytics loader is inserted into the pages.
- `enabled: true` means the pages are configured to load the counter on the production origin. It does **not** prove that the external service is accepting events; confirm an eligible visit in Umami's realtime view after activation.

Historical readership cannot be recovered by installing a new counter. Collection starts only after activation, deployment and a successful eligible visit.

## Why Umami

As checked on **15 December 2026**, [Umami Cloud Hobby](https://umami.is/pricing) is $0 for one website, 100,000 events per month and six months of retained data. All research projects are paths under the same website, so they share that allowance. This integration sends one unnamed pageview per document load and no custom event properties. On Hobby, collection pauses at the allowance rather than charging an overage. API and MCP access require a paid plan and are not needed for this integration.

Umami's tracker does not use cookies. Its [metric definitions](https://docs.umami.is/docs/metric-definitions) describe estimated visitors derived from the website ID, IP address, user agent and a monthly rotating salt. This integration keeps that default and does not send an explicit user identity. Raw IP addresses are not stored in the analytics session record; the service necessarily receives connection information and its operational logging is separate.

Visitors are estimates, not identifiable people. Shared networks and identical browsers can merge people; a network/browser change or salt rotation can split one person. Blocking scripts or enabling privacy preferences reduces the observed count. Counts spanning rotation boundaries cannot be interpreted as perfectly deduplicated people. Project visitor counts overlap and must not be added together to calculate site visitors.

## Activate once

1. A person creates or signs into an [Umami Cloud account](https://cloud.umami.is). Use the free Hobby plan, without a paid trial. Umami's [terms](https://umami.is/terms) prohibit automated account creation. The [signup guide](https://docs.umami.is/docs/cloud/sign-up) describes email verification and the choice of data region; the EU region is suitable for the owner's location.
2. Add one website with domain `griboedow.github.io`. Copy the UUID from the website's tracking code. The required value is `data-website-id`, not an API key, share token or account ID.
3. Set `websiteId` in `publisher/analytics-config.json` to that UUID. It is a public identifier and is expected to appear in the generated HTML. Leave the dashboard private unless public statistics are deliberately wanted.
4. Run the tests and build checks below, then commit and push. The existing publish workflow builds and deploys the site.
5. Confirm `enabled: true` in the published status file, open an actual study on `https://griboedow.github.io` with privacy opt-out disabled, and confirm the page, project tag and referral source in Umami's realtime view. A script download or HTTP success alone does not establish that the account recorded the event.

For temporary local build validation, `UMAMI_WEBSITE_ID` overrides the file. An explicitly empty environment value disables collection even if the file is configured. An invalid, nonempty identifier fails the build before fetching research sources. Localhost and other origins never load the external SDK, even when the generated HTML has a valid ID.

The current script URL is `https://cloud.umami.is/script.js`. It currently sends events to `https://gateway.umami.is/api/send`. The bootstrap uses the vendor's script configuration rather than implementing a second collection protocol. Collector addresses may change with the service; recheck the [official tracker documentation](https://docs.umami.is/docs/tracker-configuration) if a future contract test fails.

## Read the results

| Question | Dashboard view or filter |
| --- | --- |
| How many readers arrived? | Website **Visitors**, with a stated date range. **Views** counts page loads, including reloads. |
| Which individual studies are read? | **Pages**, ordered by views or visitors; paths are canonical and retain the study filename. |
| Which project is most popular? | Filter by the project tag below and compare the same metric over the same dates. |
| Where do readers come from? | **Referrers** for referring origins; **UTM** for deliberately tagged shared links. |
| Did activation work? | **Realtime** after a real eligible production visit. |

The [tags feature](https://docs.umami.is/docs/tags) groups pages without creating a separate paid website or extra custom event:

| Tag | Included pages |
| --- | --- |
| `site` | Homepage |
| `chua-gpu-atlas` | Chua GPU Atlas overview, catalog, studies and HTML reports |
| `chaos-attractor-lab` | Chaos Attractor Lab overview, catalog, studies and HTML reports |
| `chua-cantor-spectrum` | Chua Cantor Spectrum overview, catalog and chapters |
| `math-models` | Mathematical Models overview, catalog, studies and HTML reports |
| `seti-on-a-shoestring` | SETI on a Shoestring overview, catalog, methods and results |

The template obtains the registered projects from `publisher/sources.mjs`. Adding a project there automatically extends analytics coverage; the browser loader checks the generated project slug against the canonical path rather than keeping a second project list.

Visits with no usable referring origin appear as direct traffic. Many messaging apps and privacy settings suppress the referrer, so direct traffic cannot tell you which app shared a link.

For a Telegram post, use a link such as:

```text
https://griboedow.github.io/research/chua-gpu-atlas/?utm_source=telegram&utm_medium=social&utm_campaign=chua_atlas
```

The integration accepts only `utm_source`, `utm_medium` and `utm_campaign`, with short ASCII labels. Use general labels such as a channel or release, never email addresses, names or per-person codes. Other parameters, including click IDs, search text, simulator settings, `utm_term` and `utm_content`, are removed. A fragment such as `#layers` is never sent. The [Umami UTM report](https://docs.umami.is/docs/utm) extracts the allowed labels from the sanitized URL; it does not require persistent browser storage.

## Privacy and reliability

The first-party loader checks the exact production origin, DNT/GPC and the page-only `analytics=off` query before loading any analytics resource. It has no cookie or storage dependency. The upstream SDK reads its optional `umami.disabled` localStorage preference but does not write browser storage. No site code writes a visitor ID or calls `umami.identify`.

Each page sends only the website ID, production hostname, canonical path with allowed campaign labels, public page title, external referring origin and project tag. Full referring URLs, arbitrary queries, fragments, explicit identities, event properties, screen dimensions and browser language are excluded from the event payload. The collector still receives normal HTTP connection information and can derive browser/OS categories and approximate location from it. The SDK request uses anonymous CORS and no referrer; collection uses `credentials: omit`. The document also sets `strict-origin-when-cross-origin` for other cross-origin requests.

Automatic tracking is disabled in the upstream SDK. The loader makes one manual pageview call after a successful script load. Changing a simulator's settings, filtering a catalog, changing a fragment or modifying history does not create another pageview. Reloading the document intentionally creates a new view; Umami deduplicates estimated visitors on its server.

The loader handles duplicate execution, SDK download failure and a rejected tracking promise without affecting the research tools. There is no retry loop, tracking proxy, fallback pixel or ad-blocker bypass. Privacy pages, error pages, verification files and legacy redirect aliases are untracked. An embedded original HTML report is not instrumented separately from its containing study page.

The footer links to a privacy page whose wording reflects the build's actual enabled/disabled state. Cookie-free tracking is not a blanket legal guarantee; the page describes the concrete implementation and links to the providers' privacy information.

## Tests and deployment checks

```sh
npm ci
npx playwright install chromium
npm test
npm run build
npm run check
```

CI installs Chromium with its operating-system dependencies, runs the tests, builds the full site, and runs both the existing publication checks and an independent analytics check over the generated HTML. It also downloads the current official Umami SDK and tests its real collection behavior with all browser requests intercepted locally. A failure prevents the deploy job from receiving a successful build artifact. This live-contract gate deliberately also blocks deployment if the provider's script cannot be downloaded or changes incompatibly; existing published pages remain online.

The tests cover the actual shared layout in configured and unconfigured processes, every registered project, privacy exclusions, canonical URLs and HTML escaping. Client tests exercise origin and preference gates, payload minimization, source attribution and failure handling. Chromium tests use the real layout and first-party loader with an intercepted SDK/collector so they never send events to the owner's statistics. The generated-site validator checks all HTML documents, not a few selected examples, against the published configuration.

To reproduce the additional official-SDK check locally, download `https://cloud.umami.is/script.js` to a temporary file and run:

```sh
UMAMI_SDK_PATH=/absolute/path/umami-script.js npm run test:analytics:browser
```

An existing Chromium binary can be selected with `ANALYTICS_CHROMIUM_PATH=/absolute/path/chromium`. Without that override, Playwright uses the browser installed for the pinned package version. Missing browsers are a test failure, never a skipped success.

## Disable or roll back

Set `websiteId` back to an empty string in `publisher/analytics-config.json`, commit and push. The next deployment removes all analytics script tags and reports `enabled: false`; it also updates the privacy page. Existing collected data remains under the owner's Umami account and retention settings. Reverting the integration commit removes the integration itself.

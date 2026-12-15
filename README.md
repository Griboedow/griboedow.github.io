# Research notes

[Read the published studies](https://griboedow.github.io/).

The research lives in [Chua GPU Atlas](https://github.com/Griboedow/chua-gpu-atlas), [Chaos Attractor Lab](https://github.com/Griboedow/chaos-attractor-lab), [Chua Cantor Spectrum](https://github.com/Griboedow/chua-cantor-spectrum), [Mathematical Models](https://github.com/Griboedow/math-models) and [SETI on a Shoestring](https://github.com/Griboedow/seti-on-a-shoestring). **Edit or add a report in its original project.** The publisher reads each project's `main` branch, records its commit and builds the article, figures, catalog and sitemap from those sources. A reader can follow the source link at the end of an article to the exact revision.

GitHub Actions checks the source revisions every three hours. A push to this site's `main` builds immediately. To publish between scheduled runs, use **Actions → Publish research notes → Run workflow**. GitHub may pause scheduled workflows in inactive public repositories. The same Actions page lets a maintainer re-enable the schedule.

## Coverage

[SETI on a Shoestring](https://griboedow.github.io/research/seti-on-a-shoestring/) tests predictions about other stars using public observations. Its [catalog](https://griboedow.github.io/research/seti-on-a-shoestring/catalog/) groups results, methods and earlier work.

[Chua Cantor Spectrum](https://griboedow.github.io/research/chua-cantor-spectrum/) includes the [twenty-five chapters and proofs](https://griboedow.github.io/research/chua-cantor-spectrum/docs/README.html), proof checks and related work. The [spectrum reader](https://griboedow.github.io/research/chua-cantor-spectrum/docs/09-spectrum.html#levels) shows exact prefixes of the frequency ratios from Theorem 9.2. The [phase comparison](https://griboedow.github.io/research/chua-cantor-spectrum/docs/15-twins.html#phase-twins) follows two transverse coordinates through the finite Hilbert approximations of Theorem 15.1. The proof explains the three-dimensional limit. The [prediction chart](https://griboedow.github.io/research/chua-cantor-spectrum/docs/25-prediction.html#prediction-rate) compares optimal exponents for two band-limited signals.

The publisher discovers Markdown throughout each repository, including nested research notes, manuscripts, reproduction guides and results. Repository instructions, third-party notices and an explicitly vendored upstream reference stay in the original repositories. The catalog also includes the projects' HTML research reports and atlases. Code and data links retain their source revision. Original source licenses and third-party notices apply.

The [Chua overview](https://griboedow.github.io/research/chua-gpu-atlas/) starts with a periodic orbit forecast. Choose one of 34 examples, rotate the trajectory and follow the voltage through a period. The circuit slider evaluates the stored Taylor coefficients along the study's displacement. Only the full forecast has the quoted endpoint error bound. The numerical atlas remains available from the homepage and the illustrated examples.

The publisher reads the trajectories, polynomial coefficients, interval enclosures, figures and standard knot embeddings from the same commit as the Chua study. The build checks that each displayed trajectory matches its selected member and that the full forecast agrees with the published error bound. The overview, study links, worked example and figures remain available without JavaScript.

The [Chaos Attractor Lab](https://griboedow.github.io/research/chaos-attractor-lab/#explore) reads the selected examples, geometric representatives, additional trials and evidence from one revision. The publisher checks the finite sample formulas against four Python reference states per example, then tests that every additional map returns finite coordinates. The three browsing modes use the same equations. The companion [case audit](https://griboedow.github.io/research/chaos-attractor-lab/docs/attraction-audit.html) distinguishes results about a specific object from those about a larger attracting set.

The [attraction register](https://griboedow.github.io/research/chaos-attractor-lab/docs/attraction-audit.html#case-index) reads verdicts and proof links from the same commit as the portraits. The build compares every rendered row with its source. Use `?attraction=open#case-index` or `?chaos=entropy#case-index` for direct links. Numeric searches match case labels, while text searches include the theorem and its scope.

The Chaos Attractor Lab gallery is built from the illustrations in the Chaos README and links each preview to its original figure and study notes. Edit the README to add a portrait or change its caption. Each project also has a searchable catalog under **All studies**. Adding a new Markdown study to an existing project requires no change to this repository.

## Local preview

Use Node.js 24, Git, and Python 3.11 or later.

```sh
npm ci
python -m pip install Pillow==13.0.0
npm run build
node publisher/check.mjs
python -m http.server 8000 --directory dist
```

Open `http://localhost:8000/`. Set `PYTHON` to select a particular interpreter and `SOURCE_CACHE` to reuse a Git object cache. The deployed revision list is available in [publication.json](https://griboedow.github.io/publication.json).

## Visitor analytics

The shared template supports **Umami Cloud Hobby**, a free, cookie-free counter for visitor estimates, individual studies, project popularity and referral sources. One registered website covers every project, including SETI on a Shoestring. The published configuration is visible in [analytics-status.json](https://griboedow.github.io/analytics-status.json); an empty website ID disables collection completely.

**Initial activation requires the owner's real Umami website ID.** Register `griboedow.github.io` in an Umami account and put its public UUID in `publisher/analytics-config.json`. No API key, password or billing information belongs in this repository. A push to `main` builds and deploys the change. The account itself must be created by a person under Umami's terms. Until this step is completed, the integration is published but does not collect visits.

See [the analytics guide](docs/analytics.md) for setup, dashboard filters, UTM links, privacy choices, plan limits and verification. The site's [privacy page](https://griboedow.github.io/privacy.html) describes what is collected and how to opt out.

Run the integration tests locally:

```sh
npm ci
npx playwright install chromium
npm test
npm run build
npm run check
```

Browser tests intercept the analytics SDK and collector; they never send test visits to a real account. They also support an optional local copy of the real SDK for a contract check, as documented in the guide. CI runs the same tests and validates the generated pages before deployment.

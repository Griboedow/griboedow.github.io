import { chuaOverview } from './chua.mjs';
import { mkdir } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import { createThumbnail } from './featured.mjs';
import { escape, projectUrl } from './layout.mjs';
import { prefetchSourceFiles } from './sources.mjs';
import { annotatePortraits, evidenceControls, portraitCard } from './portrait-evidence.mjs';

const markdown = new MarkdownIt();

// Pair each front-page selection with a second illustrated study. Read both
// its figure and its caption from the same revision as the published article.
const companions = {
  'chua-gpu-atlas': 'docs/chua-knot-atlas.md',
  'math-models': 'vehicles/toy-physics/README.md',
  'seti-on-a-shoestring': 'wobble/findings.md',
};

function firstReportImage(project, path) {
  for (const block of markdown.parse(project.documents.get(path) || '', {})) {
    for (const token of block.children || []) {
      if (token.type !== 'image') continue;
      const src = token.attrGet('src');
      if (!src || !/\.(png|webp|jpe?g)$/i.test(src)) continue;
      const target = posix.join(posix.dirname(path), src);
      if (project.files.has(target)) return { target, alt: token.content };
    }
  }
}

async function projectCards(project, output, cache, illustrations) {
  const cards = [];
  const featured = illustrations.find(item => item.repo === project.repo);
  if (featured && project.entries.has(featured.path)) {
    cards.push({ ...project.entries.get(featured.path), ...featured });
  }
  const path = companions[project.repo];
  if (project.entries.has(path)) {
    const source = firstReportImage(project, path);
    if (source) {
      const filename = project.repo + '-companion.webp';
      const dimensions = await createThumbnail(project, source.target, join(output, 'assets', filename), cache, 840);
      cards.push({ ...project.entries.get(path), alt: source.alt, image: '/assets/' + filename, ...dimensions });
    }
  }
  return cards;
}

const dateCaption = String.raw`(?:\s*<p><em>(?:First recorded portrait|Drawn): <strong>[^<>]+<\/strong>[^<>]*<\/em><\/p>)?`;

function onDemandPortraits(readme) {
  // The portrait renderer publishes a WebP rotation and PNG still with the
  // same basename. Match adjacent figures only, allowing their dated captions.
  const pairs = new RegExp(
    String.raw`<p><img src="(?<base>https:\/\/raw\.githubusercontent\.com\/Griboedow\/chaos-attractor-lab\/[a-f0-9]{40}\/docs\/assets\/portraits\/[\w-]+)\.webp" alt="(?<motionAlt>[^"]*)"[^>]*><\/p>(?<motionDate>${dateCaption})\s*` +
    String.raw`<p>(?<still><img src="\k<base>\.png" alt="[^"]*"[^>]*>)<\/p>(?<stillDate>${dateCaption})`,
    'g'
  );
  return readme.replace(pairs, (...args) => {
    const { base, motionAlt, motionDate, still, stillDate } = args.at(-1);
    // A rotation often inherits its first date from the accompanying still.
    // Prefer the still's exact date in that case, preserving distinct dates.
    const motion = motionDate.trim(), photo = stillDate.trim();
    const dates = motion === photo || motion.replace('First recorded portrait:', 'Drawn:') === photo
      ? photo : motion + photo;
    return `<figure class="portrait-pair">${still}<figcaption><div class="portrait-controls"><a href="${base}.webp" data-motion-alt="${motionAlt}">Open animation file</a></div>${dates}</figcaption></figure>`;
  });
}

// Place navigation *after* the original caption, never between image and date.
function portraitNavigation(html, cards) {
  const sources = new Map([...cards].map(([key, card]) => [escape(key), card]));
  const block = new RegExp(
    String.raw`<figure class="portrait-pair"><img id="figure-([^"]+)"[^>]*>[\s\S]*?<\/figure>|` +
    String.raw`<p><img id="figure-([^"]+)"[^>]*><\/p>${dateCaption}`, 'g');
  return html.replace(block, (figure, pair, still) => {
    const card = sources.get(pair || still);
    if (!card) return figure;
    const evidence = card.evidence ? `<a href="${escape(card.evidence)}">Case evidence</a>` : '';
    const cases = (card.explore || []).map(p =>
      `<a href="${p.view ? escape(p.view) : '?case='+encodeURIComponent(p.id)+'#explore'}" title="${escape(p.name)}">Explore Case ${escape(p.label)}</a>`).join('');
    return `${figure}<div class="portrait-return">${cases}${evidence}<a href="#portrait-gallery">Back to gallery</a></div>`;
  });
}

function figureLinks(figures, label, gallery = false) {
  const links = figures.map((card, i) => {
    const { url, image, title, alt, width, height, background } = card;
    const style = background ? ` style="background-color:${background}"` : '';
    const size = width && height ? ` width="${width}" height="${height}"` : '';
    const preview = `<span class="figure-preview"${style}><img src="${escape(image)}" alt="${escape(alt)}"${size}${gallery && i >= 3 ? ' loading="lazy"' : ''} decoding="async"></span><span class="figure-title">${escape(title)}</span>`;
    return gallery ? portraitCard(card, preview) : `<a href="${escape(url)}">${preview}</a>`;
  }).join('\n');
  return `<nav class="project-figures${gallery ? ' portrait-gallery' : ''}" aria-label="${label}">${links}</nav>`;
}

const encodePath = path => path.split('/').map(encodeURIComponent).join('/');

export function portraitSource(src, prefix) {
  if (src?.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase()) {
    // The Markdown renderer percent-encodes each path segment and retains
    // optional GitHub queries or SVG fragments. Only the path names a Git blob.
    try {
      const path = decodeURIComponent(src.slice(prefix.length).split(/[?#]/, 1)[0]);
      if (path) return { key: path, path };
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
    }
  }
  if (/^https:\/\/(?:github\.com\/user-attachments\/assets\/|user-images\.githubusercontent\.com\/)/i.test(src)) {
    return { key: src };
  }
}

async function portraitGallery(readme, project, output, cache) {
  const prefix = `https://raw.githubusercontent.com/Griboedow/${project.repo}/${project.sha}/`;
  const portraits = new Map();
  let title = '';
  // Associate each original image with its nearest README heading. Paired
  // motion/still portraits have already been combined into one figure.
  const tags = /<h[2-6] id="[^"]+">([\s\S]*?)<\/h[2-6]>|<img\b[^>]*>/g;
  const illustrated = readme.replace(tags, (tag, heading) => {
    if (heading !== undefined) {
      title = markdown.utils.unescapeAll(heading.replace(/<[^>]+>/g, ''));
      return tag;
    }
    // Raw HTML images can put src anywhere and omit alt. Read actual HTML
    // attributes so filenames and captions containing entities round-trip.
    let attrs;
    sanitizeHtml(tag, { onOpenTag: (_, attributes) => { attrs = attributes; } });
    const source = portraitSource(attrs.src, prefix);
    if (!source || (source.path && !project.files.has(source.path)) || portraits.has(source.key)) return tag;
    const id = 'figure-' + source.key;
    const alt = attrs.alt || title || (source.path ? posix.basename(source.path) : 'Attractor portrait');
    portraits.set(source.key, { path: source.path, image: attrs.src, title: title || alt, alt, url: projectUrl(project.repo) + '#' + encodePath(id) });
    title = '';
    return tag.replace(/^<img\b/, () => `<img id="${escape(id)}"`);
  });
  if (!portraits.size) return readme;
  // Vector images retain their original resolution. GitHub attachments have
  // no Git blob and are displayed from the same URL as the source README.
  const rasters = [...portraits.values()].filter(card => /\.(?:png|jpe?g|webp|gif|bmp|tiff?)$/i.test(card.path));
  if (rasters.length) await prefetchSourceFiles(cache, project, rasters.map(card => card.path));
  for (const card of rasters) {
    const asset = '/assets/chaos-portraits/' + encodePath(card.path).replaceAll('*', '%2A') + '.webp';
    card.image = encodePath(asset);
    const file = join(output, asset);
    await mkdir(dirname(file), { recursive: true });
    Object.assign(card, await createThumbnail(project, card.path, file, cache, 448));
  }
  const audit = await annotatePortraits(project, cache, portraits);
  const [intro, ...sections] = illustrated.split(/(?=<h2 id=")/);
  let body = portraitNavigation(sections.join(''), portraits);
  let originalContents = '';
  body = body.replace(/^<h2 id="contents">Contents<\/h2>\s*(<ul>[\s\S]*?<\/ul>)/, (_, links) => {
    originalContents = links;
    return '';
  });
  const firstChapter = /<h2 id="([^"]+)">/.exec(body)?.[1];
  const hasIndex = body.includes('<h2 id="research-index">');
  const contents = `<nav class="readme-contents" id="contents" aria-label="Contents"><strong>Contents</strong>
    <a href="docs/frontier.html#viewer">Shape lab</a>
    <a href="docs/frontier-observability.html">What one angle reveals</a>
    <a href="#explore">Attractor atlas</a>
    <a href="#portrait-gallery">Portrait gallery</a>
    ${firstChapter ? `<a href="#${firstChapter}">Models and equations</a>` : ''}
    ${hasIndex ? '<a href="#research-index">Research index</a>' : ''}</nav>`;
  // Keep the interactive families together, retaining README order within groups.
  const cards = [...portraits.values()].sort((a,b) => Number(!!b.explore) - Number(!!a.explore));
  const gallery = '<h2 id="portrait-gallery">Portrait gallery</h2>' + evidenceControls(audit)
    + figureLinks(cards, 'Attractor portraits', true);
  const moreLinks = originalContents ? '<details class="readme-index"><summary>Links by topic</summary>' + originalContents + '</details>' : '';
  body = hasIndex ? body.replace('<h2 id="research-index">Research index</h2>', heading => heading + moreLinks) : body + moreLinks;
  return intro + contents + gallery + body + '\n<script defer src="/portraits.js"></script>';
}

export async function withProjectFigures(readme, project, output, cache, illustrations) {
  if (project.repo === 'chaos-attractor-lab') {
    return portraitGallery(onDemandPortraits(readme), project, output, cache);
  }
  const cards = await projectCards(project, output, cache, illustrations);
  if (!cards.length) return readme;
  if (project.repo === 'chua-cantor-spectrum') {
    // Let each panel lead to its own explanation, in place of the combined figure.
    const fiber = cards[0];
    const chart = '/assets/chua-cantor-bound.webp';
    const dimensions = await createThumbnail(project, fiber.sourceImage, join(output, chart), cache,
      1200, [0.55, 0.12, 0.99, 1]);
    const panels = figureLinks([
      { ...fiber, url: project.entries.get('docs/02-cantor.md').url, title: 'The explicit Cantor construction' },
      { ...dimensions, image: chart, url: project.entries.get('docs/03-bound.md').url, title: 'The dimension bound and its proof',
        alt: 'For a 2/3-Hölder input the maximum starts at 5/2 and falls to 11/5 at slope-set dimension 1/3.' },
    ], 'Exceptional frequency ratios');
    return readme.replace(/<p><img src="\/research\/chua-cantor-spectrum\/figures\/spectrum\.png"[^>]*><\/p>/, panels);
  }
  const navigation = figureLinks(cards, 'Illustrated studies');
  if (project.repo === 'chua-gpu-atlas') return chuaOverview(readme, project, output, cache, navigation);
  return readme.replace(/<\/h1>/i, heading => heading + '\n' + navigation);
}

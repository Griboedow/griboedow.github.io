import { readSource } from './featured.mjs';
import { escape } from './layout.mjs';
import { prefetchSourceFiles } from './sources.mjs';

// The same labels drive the filter and the per-panel links below each preview.
const attraction = {
  proved: 'Attractor proved', trapped: 'Set proved', open: 'Attraction open',
  excluded: 'Attraction excluded', comparison: 'Comparison',
};
const chaos = {
  proved: 'Chaos proved', entropy: 'Entropy bound', separate: 'Separate subsystem',
  regular: 'Regular dynamics', open: 'Chaos open',
};

function choices(label, name, options) {
  return `<label>${label}<select name="${name}"><option value="">All</option>${
    Object.entries(options).map(([key, text]) => `<option value="${key}">${text}</option>`).join('')
  }</select></label>`;
}

export function evidenceControls(audit) {
  return `<p class="portrait-guide">Select a figure for details or a case for the evidence. Filters show matching cases and keep the full image.
    “Set proved” means a set attracts, but the pictured orbit may cover only part of it.
    ${audit ? `<a href="${escape(audit.url)}">Read the case audit</a>` : ''}</p>
  <form class="portrait-filter" role="search" aria-label="Filter figures by case" hidden>
    <label>Find a figure<input type="search" name="q" placeholder="Shape, system or case"></label>
    ${choices('Attraction', 'attraction', attraction)}
    ${choices('Chaos', 'chaos', { ...chaos, regular: 'Cycle or zero rate' })}
    <button type="reset">Reset</button>
    <output aria-live="polite"></output>
  </form>`;
}

export async function annotatePortraits(project, cache, cards) {
  const names = ['records/render-dates.json', 'records/portrait-catalog.json', 'records/attraction-audit.json', 'records/atlas.json'];
  await prefetchSourceFiles(cache, project, names);
  const [dates, catalog, audit, atlas] = await Promise.all(names.map(async name =>
    project.files.has(name) ? JSON.parse(await readSource(cache, project, name)) : null));
  const rows = new Map(audit?.rows.map(row => [row.id, row]));
  const supplementary = new Map(audit?.rows.flatMap(row => (row.images || []).map(path => [path, row.id])));
  const page = project.entries.get('docs/attraction-audit.md');
  if (audit && (!page || audit.schema !== 1)) throw new Error('Missing audit page or unknown attraction schema');

  for (const card of cards.values()) {
    const record = dates?.images[card.path];
    if (record?.role === 'portrait') {
      const first = record.source_portrait ? dates.images[record.source_portrait] : record;
      card.date = first.date;
      card.historical = Boolean(record.source_portrait) || first.kind === 'first_recorded';
    }
    const id = supplementary.get(card.path) ?? card.path?.match(/^docs\/assets\/portraits\/([\w-]+)\.png$/)?.[1];
    const entry = catalog?.rows.find(row => row.id === id);
    const row = rows.get(id);
    card.keywords = [entry?.title, entry?.group, row?.title].filter(Boolean).join(' ');
    if (row) {
      card.evidence = page.url + '#' + encodeURIComponent(id);
      card.cases = row.cases;
    } else if (entry && /^atlas-(graph|lace|solenoid)$/.test(id)) {
      // The new families have their own theorems outside the historical audit.
      card.evidence = project.entries.get(entry.report).url;
      card.explore = entry.panels.map(panel => {
        const sample = atlas.rows.find(r => panel.source === 'results/atlas/' + r.id + '.npz');
        if (!sample || 'atlas-' + sample.family !== id) throw new Error('Unmatched panel ' + panel.source);
        return { id: sample.id, name: sample.name, label: panel.label };
      });
      card.keywords += ' ' + card.explore.map(p => p.name).join(' ');
      card.cases = [{ panels: entry.panels.map(p => p.label), attraction: 'proved', chaos: 'proved',
        attractionLabel: id === 'atlas-lace' ? 'Section of an attractor' : null }];
    } else if (record?.role === 'diagnostic') {
      card.diagnostic = true;
    }
  }
  return page;
}

export function portraitCard(card, preview) {
  const date = card.date ? `<span class="portrait-date">${card.historical ? 'First recorded' : 'Drawn'} <time>${escape(card.date)}</time></span>` : '';
  let evidence = '';
  if (card.evidence) {
    const lines = card.cases.map(item => {
      if (!Object.hasOwn(attraction, item.attraction) || !Object.hasOwn(chaos, item.chaos)) {
        throw new Error('Unknown verdict for ' + card.path);
      }
      const numbered = item.panels.every(label => /^\d+$/.test(label));
      const prefix = numbered ? (item.panels.length === 1 ? 'Case ' : 'Cases ') : '';
      const label = prefix + item.panels.join(', ');
      const attractionText = item.attractionLabel || attraction[item.attraction];
      const dynamics = item.chaosLabel || chaos[item.chaos];
      return `<span data-attraction="${item.attraction}" data-chaos="${item.chaos}">
        <b>${escape(label)}</b> ${escape(attractionText)} <br>${escape(dynamics)}</span>`;
    }).join('');
    evidence = `<a class="portrait-evidence" href="${escape(card.evidence)}">${lines}</a>`;
  } else if (card.diagnostic) {
    evidence = '<span class="portrait-diagnostic">Diagnostic figure</span>';
  }
  return `<div class="portrait-card" data-keywords="${escape(card.keywords)}">
    <a class="portrait-preview" href="${escape(card.url)}">${preview}${date}</a>${evidence}</div>`;
}

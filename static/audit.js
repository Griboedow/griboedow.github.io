// Progressive enhancement of the complete static audit. Preserve the query
// while navigating to evidence and returning to the same group of results.
const form = document.getElementById('audit-search');
const normalize = s => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const {q, attraction, chaos} = form.elements;
const controls = [q, attraction, chaos];
const headings = [...document.querySelectorAll('#case-index ~ h3')];
const groups = headings.map(heading => {
  const table = heading.nextElementSibling;
  const rows = [...table.querySelectorAll('tr[data-study]')].map(tr => ({
    tr, title: tr.querySelector('.audit-context'), status: tr.dataset,
    text: normalize([heading.textContent, ...[...tr.cells].map(td => td.textContent)].join(' ')),
    label: normalize(tr.cells[0].textContent),
  }));
  const links = [...document.querySelectorAll('#case-index ~ p a')].filter(a => a.hash === '#' + heading.id);
  return {heading, table, back: table.nextElementSibling, rows, links};
});
const total = groups.reduce((n, group) => n + group.rows.length, 0);
const url = new URL(location.href);
for (const el of controls) el.value = url.searchParams.get(el.name) || '';

function filter(save = false) {
  const terms = normalize(q.value).trim().split(/\s+/).filter(Boolean).map(s =>
    /^\d+$/.test(s) ? new RegExp('(?:^|\\D)' + s + '(?!\\d)') : s);
  const seen = new Set();
  let count = 0;
  for (const {heading, table, back, rows, links} of groups) {
    const before = count;
    for (const {tr, title, status, text, label} of rows) {
      tr.hidden = Boolean((attraction.value && status.attraction !== attraction.value) ||
        (chaos.value && status.chaos !== chaos.value) ||
        terms.some(t => typeof t === 'string' ? !text.includes(t) : !t.test(label)));
      if (tr.hidden) continue;
      if (title) title.hidden = seen.has(status.study);
      seen.add(status.study);
      count++;
    }
    const empty = count === before;
    heading.hidden = table.hidden = empty;
    if (back?.querySelector('a[href$="#case-index"]')) back.hidden = empty;
    for (const link of links) link.hidden = empty;
  }
  form.querySelector('output').textContent = count
    ? count + ' of ' + total + ' groups · ' + seen.size + (seen.size === 1 ? ' study' : ' studies')
    : 'No matching results. Reset the filters to see all cases.';
  if (save) {
    const target = new URL(location.href);
    for (const el of controls) {
      if (el.value) target.searchParams.set(el.name, el.value);
      else target.searchParams.delete(el.name);
    }
    target.hash = 'case-index';
    history.replaceState(history.state, '', target);
  }
}
form.addEventListener('input', () => filter(true));
form.addEventListener('submit', event => {event.preventDefault(); filter(true);});
form.addEventListener('reset', event => {
  event.preventDefault();
  for (const el of controls) el.value = '';
  filter(true);
  q.focus();
});
form.hidden = false;
filter();

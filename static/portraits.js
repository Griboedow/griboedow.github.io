for (const figure of document.querySelectorAll('.portrait-pair')) {
  const image = figure.querySelector('img');
  const link = figure.querySelector('a[data-motion-alt]');
  const still = { src: image.src, alt: image.alt };
  const play = document.createElement('button');
  play.type = 'button';
  play.textContent = 'Play animation';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const showStill = () => {
    image.onload = null;
    image.onerror = null;
    image.src = still.src;
    image.alt = still.alt;
    play.textContent = 'Play animation';
    status.textContent = '';
  };
  play.addEventListener('click', () => {
    if (image.src !== still.src) {
      showStill();
      return;
    }
    play.textContent = 'Show still';
    status.textContent = 'Loading animation…';
    image.onload = () => { status.textContent = ''; };
    image.onerror = () => {
      showStill();
      status.textContent = 'The animation could not load.';
    };
    image.alt = link.dataset.motionAlt;
    image.src = link.href;
  });
  link.before(play);
  link.after(status);
}

// Both filters must match the same panel. A paired portrait may contain a
// certified case alongside a numerical control. Keep the matching labels only.
(() => {
  const filter = document.querySelector('.portrait-filter');
  if (!filter) return;
  const { q, attraction, chaos } = filter.elements;
  const output = filter.querySelector('output');
  const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const cards = [...document.querySelectorAll('.portrait-card')].map(card => {
    // Keep an active ?case= selection and filters when following a local jump.
    const preview = card.querySelector('.portrait-preview');
    preview.setAttribute('href', preview.hash);
    const text = normalize([card.dataset.keywords, card.querySelector('.figure-title').textContent,
      card.querySelector('img').alt].join(' '));
    const cases = [...card.querySelectorAll('[data-attraction]')].map(line => ({
      line, text: text + ' ' + normalize(line.textContent),
    }));
    return { card, cases, text };
  });
  function update() {
    const terms = normalize(q.value).trim().split(/\s+/).filter(Boolean);
    const tests = terms.map(term => /^\d+$/.test(term)
      ? new RegExp(`(?:^|\\D)${term}(?!\\d)`) : term);
    const found = text => tests.every(test => typeof test === 'string' ? text.includes(test) : test.test(text));
    let count = 0;
    for (const { card, cases, text } of cards) {
      for (const { line, text: caseText } of cases) {
        line.hidden = (attraction.value && attraction.value !== line.dataset.attraction)
          || (chaos.value && chaos.value !== line.dataset.chaos) || !found(caseText);
      }
      const visible = cases.length ? cases.some(({line}) => !line.hidden)
        : !attraction.value && !chaos.value && found(text);
      card.hidden = !visible;
      if (visible) count++;
    }
    output.textContent = count ? `${count} of ${cards.length} figures` : 'No matching cases. Try clearing a filter.';
  }
  filter.addEventListener('submit', event => event.preventDefault());
  filter.addEventListener('input', update);
  filter.addEventListener('reset', event => {
    event.preventDefault();
    q.value = attraction.value = chaos.value = '';
    update();
    q.focus();
  });
  filter.hidden = false;
  update();
})();

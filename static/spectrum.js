// Integer arithmetic for Theorem 9.2 at alpha = 2/3. Only plot coordinates
// and decimal labels are rounded. A displayed word has at most 36 digits.
function gcd(a, b) { return b ? gcd(b, a % b) : a; }

export function levelAt(t, depth = 24) {
  if (!Number.isInteger(t) || t < 201 || t > 250 || ![12, 24, 36].includes(depth)) {
    throw new RangeError('Choose a level in hundredths and 12, 24 or 36 bits.');
  }
  const a = 1000 - 4 * t, b = 3 * (t - 100);
  const g = gcd(a, b);
  const x = a / b;
  const fraction = a ? (a / g) + '/' + (b / g) : '0';
  const kinds = [];
  let controls = 0, free = 0, k = 1;
  for (let n = 1; n <= depth; n++) {
    if (n === (k + 1) ** 3) k++;
    const offset = n - k ** 3;
    let kind = 'fixed';
    if (offset === k + 1) kind = 'control';
    else if (offset === k + 2) kind = 'free';
    else if (offset > k + 2) {
      // v_n is the integer with reversed bits divided by 2^bitLength(n).
      const digits = n.toString(2);
      const reversed = parseInt([...digits].reverse().join(''), 2);
      if (reversed * b <= a * 2 ** digits.length) kind = 'free';
    }
    if (kind === 'control') controls++;
    if (kind === 'free') free++;
    kinds.push({ kind, marker: offset === 0 });
  }
  // The control fraction is x/(2/3). A dyadic tie has two expansions.
  const numerator = 3 * a * 2 ** controls, denominator = 2 * b;
  const word = Math.floor(numerator / denominator);
  const codes = a && numerator % denominator === 0 ? [word, word - 1] : [word];
  const count = 2 ** free * codes.length;
  return { t, depth, x, fraction, kinds, codes, free, count };
}

export function prefixAt(level, rank) {
  if (!Number.isSafeInteger(rank) || rank < 0 || rank >= level.count) {
    throw new RangeError('Prefix outside this level');
  }
  const group = 2 ** level.free;
  const code = level.codes[Math.floor(rank / group)];
  let controlPlace = level.kinds.filter(d => d.kind === 'control').length;
  let freePlace = level.free;
  const digits = level.kinds.map(({ kind, marker }) => {
    if (kind === 'control') return (code >> --controlPlace) & 1;
    if (kind === 'free') return Math.floor(rank / 2 ** --freePlace) % 2;
    return Number(marker);
  });
  const word = digits.join('');
  const denominator = 2 ** level.depth;
  const lower = denominator + parseInt(word, 2);
  return { digits, word, denominator, lower, upper: lower + 1 };
}

export function plotPoint(t) {
  return [42 + (t - 200) * 5.54, 170 - 201 * (200 / (t - 100) - 4 / 3)];
}

function enable(root) {
  const part = name => root.querySelector('#level-' + name);
  const slider = part('target'), depth = part('depth'), bits = part('bits');
  let level, rank = 0;

  function choose(index) {
    rank = (index + level.count) % level.count;
    const prefix = prefixAt(level, rank);
    // Keep button focus on the bit that was just flipped.
    prefix.digits.forEach((value, i) => {
      const tile = bits.children[i];
      tile.textContent = String(value);
      if (tile.dataset.place) tile.setAttribute('aria-pressed', String(Boolean(value)));
    });
    part('rank').textContent = (rank + 1).toLocaleString('en-US') + ' of ' +
      level.count.toLocaleString('en-US');
    part('lo').textContent = prefix.lower;
    part('hi').textContent = prefix.upper;
    for (const cell of root.querySelectorAll('[data-denominator]')) cell.textContent = prefix.denominator;
    part('announcement').textContent = 'Prefix ' + prefix.word.split('').join(' ') +
      '. The frequency ratio lies strictly between ' + prefix.lower + ' and ' +
      prefix.upper + ', each divided by ' + prefix.denominator + '.';
  }

  function render() {
    level = levelAt(Math.round(Number(slider.value) * 100), Number(depth.value));
    const label = (level.t / 100).toFixed(2);
    part('t').textContent = label;
    slider.setAttribute('aria-valuetext', label);
    part('x').textContent = level.fraction;
    part('approx').textContent = level.x ? '≈ ' + level.x.toFixed(4) : '';
    part('summary').textContent = level.x ?
      'The long-run fraction of free digits equals the dimension of this level.' :
      'Free digits still occur at every cubic block. Their density is zero, yet the level is uncountable.';
    const [x, y] = plotPoint(level.t);
    part('guide').setAttribute('d', 'M42 ' + y + 'H' + x + 'V170');
    part('dot').setAttribute('cx', x);
    part('dot').setAttribute('cy', y);
    for (const button of root.querySelectorAll('[data-level]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.level) === level.t));
    }
    part('free').textContent = level.free + ' of ' + level.depth + ' bits free';
    part('alternate').hidden = level.codes.length === 1;
    let place = level.free;
    bits.replaceChildren(...level.kinds.map(({ kind }, i) => {
      const tile = document.createElement(kind === 'free' ? 'button' : 'span');
      tile.className = 'lv-' + kind;
      tile.title = 'Digit ' + (i + 1) + ' · ' + kind;
      if (kind === 'free') {
        tile.type = 'button';
        tile.dataset.place = String(--place);
        tile.setAttribute('aria-label', 'Binary digit ' + (i + 1) + ' is one');
      } else {
        tile.setAttribute('aria-label', tile.title);
      }
      return tile;
    }));
    choose(0);
  }

  slider.addEventListener('input', render);
  for (const button of root.querySelectorAll('[data-level]')) {
    button.addEventListener('click', () => {
      slider.value = Number(button.dataset.level) / 100;
      render();
    });
  }
  depth.addEventListener('change', () => {
    // Preserve all visible choices when refining a prefix.
    const old = level, previous = rank;
    render();
    const group = old.codes.length === 2 && level.codes.length === 2 ?
      Math.floor(previous / 2 ** old.free) : 0;
    choose(group * 2 ** level.free +
      Math.floor((previous % 2 ** old.free) * 2 ** (level.free - old.free)));
  });
  bits.addEventListener('click', event => {
    const place = event.target.dataset.place;
    if (place === undefined) return;
    const weight = 2 ** Number(place);
    choose(rank + (Math.floor(rank / weight) % 2 ? -weight : weight));
  });
  part('alternate').addEventListener('click', () => choose(rank + 2 ** level.free));
  part('previous').addEventListener('click', () => choose(rank - 1));
  part('next').addEventListener('click', () => choose(rank + 1));
  render();
  for (const control of root.querySelectorAll('[data-interactive]')) control.hidden = false;
  part('fallback').hidden = true;
}

if (typeof document !== 'undefined') {
  const root = document.getElementById('levels');
  if (root) enable(root);
}

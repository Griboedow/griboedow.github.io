// Discrete experiment for the coding lemma. No trajectory integration is needed.
const blocks = ['RLRLRL', 'RLLRLL'];

export function encode(bits, h, padding) {
  if (!/^[01]{1,64}$/.test(bits)) throw new RangeError('Enter 1 to 64 binary digits.');
  if (![2, 50].includes(h)) throw new RangeError('Select a window length.');
  if (!Number.isInteger(padding) || padding < 0 || padding > 71)
    throw new RangeError('Padding must be an integer from 0 to 71.');
  const G = 6 * h;
  const W = Array.from('0' + bits + '0'.repeat(h + 1), e => blocks[e]).join('');
  const H = 8 * W.length + G + padding;
  const T = 3 * W.length + G + 1;
  const word = 'CR' + 'L'.repeat(G) + 'R'.repeat(H) + W + 'R'.repeat(T);
  const lags = Array.from({length: bits.length + 1}, (_, b) => H + G + 6 * (b + 1));
  return {G, W, H, T, word, lags};
}

// Count reversals directly. At the end of one lap C already decides the
// comparison. Prepending a shared R reverses the order of the suffixes.
export function reversals(word, k) {
  let greater = word[k] === 'R';
  let D = 0;
  for (let i = word.length - 1; i >= 0; --i) {
    const a = word[i], b = word[(i + k) % word.length];
    const current = a === b ? (a === 'R' ? !greater : greater) :
      'RCL'.indexOf(a) > 'RCL'.indexOf(b);
    if (greater !== current) ++D;
    greater = current;
  }
  return D;
}

export function decode(v, h) {
  const sums = v.map(x => Math.abs(x - v.at(-1)));
  const digits = Array(v.length - 1);
  for (let b = digits.length - 1; b >= 0; --b) {
    digits[b] = sums[b] - sums[b + 1] + (digits[b + h] ?? 0);
    if (![0, 1].includes(digits[b])) throw new RangeError('Inconsistent linking differences.');
  }
  return {sums, recovered: digits.join('')};
}

export function experiment(bits, h, padding, shift = 0, mirror = false) {
  if (!Number.isInteger(shift) || Math.abs(shift) > 999999)
    throw new RangeError('Choose an integer shift between −999999 and 999999.');
  const code = encode(bits, h, padding);
  const D = code.lags.map(k => reversals(code.word, k));
  const w = D.map(n => n / 2);
  const v = w.map(x => (mirror ? -x : x) + shift);
  return {...code, D, w, v, ...decode(v, h)};
}

function mount(host) {
  host.innerHTML = `
    <div class="cg-head">
      <strong>Can you read the hidden bits?</strong>
      <a class="cg-share" href="#growth">Link to this example</a>
    </div>
    Flip a digit, then pick a bar. Each bar counts the ones in a window of the code.
    See how the same counts emerge from the order of two moving strands.
    <div class="cg-inputs">
      <label>Bits (1–64)<input name="bits" type="text" inputmode="numeric" spellcheck="false" autocomplete="off"></label>
      <label>Window h<select name="h"><option value="2">2 · small example</option><option value="50">50 · theorem</option></select></label>
      <label>Padding δ<input type="number" name="padding" min="0" max="71"></label>
    </div>
    <div class="cg-error" role="alert"></div>
    <div class="cg-output">
      <div class="cg-board">
        <div class="cg-line"><b>Input bits</b><span class="cg-size"></span></div>
        <div class="cg-bits" role="group" aria-label="Toggle bits"></div>
        <div class="cg-caption"></div>
        <div class="cg-line"><b>Window sums</b><span class="cg-index"></span></div>
        <div class="cg-lags" role="group" aria-label="Choose a window by its starting index b"></div>
        <div class="cg-meters">
          <div>Lag k<b class="cg-k"></b></div>
          <div>Reversals D<b class="cg-D"></b></div>
          <div>w = D / 2<b class="cg-w"></b></div>
          <div>Link v<b class="cg-v"></b></div>
        </div>
      </div>
    </div>
    <div class="cg-frame">
      <label><input type="checkbox" name="mirror">Reflect all strands</label>
      <label>Shift t <input type="number" name="shift" min="-999999" max="999999"></label>
      <b class="cg-transform"></b>
    </div>
    <div class="cg-result">
      <div class="cg-decode" aria-live="polite" aria-atomic="true">
        <div class="cg-sum"></div>
        <div class="cg-step"></div>
        <div class="cg-line"><b>Recovered bits</b><strong class="cg-recovered"></strong></div>
      </div>
      <details>
        <summary>Inspect the block code and all counts</summary>
        <div class="cg-code"></div>
        W contains a leading 0, the input, then h + 1 zeros. Replace each 0 with
        <code>RLRLRL</code> and each 1 with <code>RLLRLL</code>.
        These letters describe the block map, separate from the voltage crossings.
        The calculator compares cyclic shifts directly, reversing order after each shared R.
        <table tabindex="0" aria-label="Direct count for every lag">
          <thead><tr><th>b</th><th>k</th><th>D</th><th>w</th><th>v</th><th>sum</th></tr></thead>
          <tbody></tbody>
        </table>
      </details>
      <div class="cg-limit"></div>
    </div>`;

  const get = selector => host.querySelector(selector);
  const put = (selector, value) => { get(selector).textContent = value; };
  const input = get('[name=bits]'), width = get('[name=h]'), pad = get('[name=padding]');
  const shift = get('[name=shift]'), mirror = get('[name=mirror]');
  const url = new URL(location.href);
  const params = url.searchParams;
  input.value = params.get('bits') ?? '10110';
  width.value = params.get('h') === '50' ? '50' : '2';
  pad.value = params.get('padding') ?? '1';
  shift.value = params.get('shift') ?? '0';
  mirror.checked = params.get('mirror') === '1';
  let b = Number(params.get('b') ?? 2);
  let sample;

  function setLink(updateAddress) {
    params.set('bits', input.value);
    params.set('h', width.value);
    params.set('padding', pad.value);
    params.set('b', b);
    params.set('shift', shift.value);
    params.set('mirror', mirror.checked ? 1 : 0);
    url.hash = 'growth';
    get('.cg-share').href = url.href;
    if (updateAddress) history.replaceState(history.state, '', url.href);
  }

  function buttons(selector, count, key, content) {
    const row = get(selector);
    if (row.children.length !== count) {
      row.replaceChildren();
      for (let i = 0; i < count; ++i) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset[key] = i;
        button.innerHTML = content;
        row.append(button);
      }
    }
    return Array.from(row.children);
  }

  function highlight(updateAddress) {
    const {lags, D, w, v, sums, recovered} = sample;
    const h = Number(width.value), bits = input.value, m = bits.length;
    b = Number.isInteger(b) ? Math.min(m, Math.max(0, b)) : 0;
    const zeros = Math.max(0, b + h - m);
    const count = sums[b];
    buttons('.cg-bits', m, 'bit', '').forEach((el, i) => {
      const inWindow = b <= i && i < b + h;
      el.textContent = bits[i];
      el.setAttribute('aria-label', 'Bit ' + i + (inWindow ? ' in window' : ''));
      el.setAttribute('aria-pressed', bits[i] === '1');
      el.classList.toggle('cg-window', inWindow);
    });
    const maximum = Math.max(1, ...sums);
    buttons('.cg-lags', m + 1, 'lag', '<b></b><i></i><span></span>').forEach((el, i) => {
      el.firstChild.textContent = sums[i];
      el.lastChild.textContent = i === m ? 'ref' : i;
      el.children[1].style.height = 3 + 41 * sums[i] / maximum + 'px';
      el.setAttribute('aria-label', 'b = ' + i + ', lag ' + lags[i] + ', sum ' + sums[i] +
        (i === m ? ', reference' : ''));
      el.setAttribute('aria-pressed', i === b);
    });
    get('tbody').childNodes.forEach((tr, i) => tr.classList.toggle('cg-active', i === b));
    put('.cg-caption', b === m ? 'Reference window · all ' + h + ' bits are zero.' :
      'Window at b = ' + b + ' · ' + bits.slice(b, b + h) +
      (zeros ? ' + ' + zeros + ' trailing zero' + (zeros === 1 ? '' : 's') : '') +
      ' · sum ' + count);
    put('.cg-index', 'Start b = ' + b + ' · ref = ' + m);
    put('.cg-k', lags[b]);
    put('.cg-D', D[b]);
    put('.cg-w', w[b]);
    put('.cg-v', v[b]);
    const ref = v.at(-1);
    put('.cg-sum', 'Compare link ' + b + ' with the reference. The absolute difference is |' +
      v[b] + ' − ' + (ref < 0 ? '(' + ref + ')' : ref) + '| = ' + count + '.');
    put('.cg-step', b === m ? 'The last window is all zeros. Work backwards from here.' :
      'Read bit ' + b + '. Subtract the next sum and add bit ' + (b + h) +
      (b + h >= m ? ' (zero beyond the input)' : '') + '. ' +
      count + ' − ' + sums[b + 1] + ' + ' + (recovered[b + h] ?? 0) + ' = ' + recovered[b] + '.');
    put('.cg-recovered', recovered);
    setLink(updateAddress);
  }

  function refresh(updateAddress) {
    let message = '';
    try {
      sample = experiment(input.value, Number(width.value), pad.valueAsNumber, shift.valueAsNumber, mirror.checked);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      message = error.message;
    }
    put('.cg-error', message);
    for (const selector of ['.cg-output', '.cg-result', '.cg-share', '.cg-transform'])
      get(selector).hidden = Boolean(message);
    if (message) return;
    const {G, H, T, W, word, lags, D, w, v, sums} = sample;
    put('.cg-size', 'Length d = ' + word.length);
    put('.cg-transform', 'v = ' + (mirror.checked ? '−w' : 'w') + ' + t');
    put('.cg-code', 'S = C R L^' + G + ' R^' + H + ' W R^' + T + '  ·  W has ' + W.length + ' letters.');
    const body = get('tbody');
    body.replaceChildren();
    lags.forEach((k, i) => {
      const row = body.insertRow();
      for (const value of [i, k, D[i], w[i], v[i], sums[i]]) row.insertCell().textContent = value;
    });
    put('.cg-limit', 'At this length, ' + (2n ** BigInt(input.value.length)).toLocaleString('en-US') +
      ' bit strings give distinct patterns of link differences. ' +
      (width.value === '2' ? 'The small example tests only the coding identity. ' :
        'This window size is used in the existence proof. ') +
      'The physical theorem is asymptotic. These counts give no numerical threshold or certified β interval for a specific circuit.');
    highlight(updateAddress);
  }

  host.addEventListener('input', () => refresh(true));
  host.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if ('bit' in button.dataset) {
      const i = Number(button.dataset.bit);
      const bits = input.value;
      input.value = bits.slice(0, i) + (bits[i] === '1' ? '0' : '1') + bits.slice(i + 1);
      refresh(true);
    } else if ('lag' in button.dataset) {
      b = Number(button.dataset.lag);
      highlight(true);
    }
  });
  refresh(false);
}

// Capacity of the guarded marker. A state is r,x,p,c in the notation of
// CAPACITY.md. Single-digit fields allow the entire state to be a Map key.
const initial = ['0L01', '0L11', '0R00', '0R10'];
const terminal = state => state.slice(1, 3) === 'R0';
const graphs = new Map();

function messageGraph(cap) {
  if (cap !== 0 && cap !== 2) throw new RangeError('Choose a limit of 2 or unlimited.');
  if (graphs.has(cap)) return graphs.get(cap);
  const edges = new Map();
  const states = [initial];
  const rows = [], accepted = [];
  for (const group of states) {
    accepted.push(group.some(terminal) ? 1n : 0n);
    const targets = [new Set(), new Set()];
    for (const state of group) {
      if (!edges.has(state)) {
        const r = Number(state[0]), x = state[1], p = Number(state[2]), c = Number(state[3]);
        const out = [[], []];
        for (const y of 'RL') for (const q of [0, 1]) {
          if (p !== (y === 'R' ? 1 - q : 0)) continue;
          const run = y === 'R' ? 0 : (cap ? c + 1 : 1);
          if (cap && run > cap) continue;
          const bit = x === y ? (x === 'R' ? (1 - r) * (1 - q) : 1 - r * q)
            : 1 - (x === 'R' ? q : r);
          out[bit].push((x === 'R' ? 1 - r : 0) + y + q + run);
        }
        edges.set(state, out);
      }
      edges.get(state).forEach((list, bit) => list.forEach(to => targets[bit].add(to)));
    }
    rows.push(targets.map(target => {
      if (!target.size) return -1;
      const j = states.findIndex(set => set.length === target.size && set.every(s => target.has(s)));
      return j < 0 ? states.push([...target]) - 1 : j;
    }));
  }
  const graph = {rows, edges, ways:[accepted]};
  graphs.set(cap, graph);
  return graph;
}

export function readingCount(length, cap = 2) {
  if (!Number.isInteger(length) || length < 1 || length > 1000)
    throw new RangeError('Choose a length from 1 to 1,000.');
  const {rows, ways} = messageGraph(cap);
  while (ways.length <= length) {
    const prev = ways.at(-1);
    ways.push(rows.map(([a, b]) => (prev[a] ?? 0n) + (prev[b] ?? 0n)));
  }
  return ways[length][0];
}

export function rankMessage(message, cap = 2) {
  if (!/^[01]{1,1000}$/.test(message)) throw new RangeError('Enter 1 to 1,000 binary digits.');
  readingCount(message.length, cap);
  const {rows, ways} = messageGraph(cap);
  let node = 0, rank = 0n;
  for (let i = 0; i < message.length; ++i) {
    const bit = Number(message[i]), remaining = ways[message.length - i - 1];
    if (bit) rank += remaining[rows[node][0]] ?? 0n;
    node = rows[node][bit];
    if (!remaining[node]) throw new RangeError('This message is unavailable under the selected run limit.');
  }
  return rank;
}

export function unrankMessage(length, rank, cap = 2) {
  const count = readingCount(length, cap);
  if (typeof rank !== 'bigint' || rank < 0n || rank >= count)
    throw new RangeError('Choose a zero-based rank below the count.');
  const {rows, edges, ways} = messageGraph(cap);
  let node = 0, message = '';
  let paths = new Map(initial.map(s => [s, '']));
  for (let i = length - 1; i >= 0; --i) {
    const weight = ways[i][rows[node][0]] ?? 0n;
    const bit = Number(rank >= weight);
    if (bit) rank -= weight;
    node = rows[node][bit];
    message += bit;
    // Keep one witness per possible state, in the same order as capacity.py.
    const next = new Map();
    for (const [s, word] of paths)
      for (const to of edges.get(s)[bit]) next.set(to, word + s[1]);
    paths = next;
  }
  const [, data] = [...paths].find(([state]) => terminal(state));
  return {count, message, data};
}

// Rebuild the entire cyclic code independently of the automaton.
// G=12, H=8, padding=1 match the discrete checks in test_capacity.py.
export function readMessage(data) {
  if (!/^[RL]{1,1000}$/.test(data)) throw new RangeError('Expected 1 to 1,000 letters R or L.');
  const A = 'CR' + 'L'.repeat(12) + 'R'.repeat(8);
  const P = A + 'RLRLRLLRLRL' + data + 'RL';
  const u = 2 * P.length + 1;
  const word = P + 'R'.repeat(P.length + 1) + 'LL' + 'R'.repeat(u + 2);
  const lag = offset => u - A.length - offset;
  const refs = [lag(2), lag(7)];
  const reference = refs.map(k => reversals(word, k));
  const lags = Array.from(data, (_, i) => lag(i + 11));
  const D = lags.map(k => reversals(word, k));
  const reading = D.map((n, i) => Math.abs(n - reference[(i + 11) % 2]) / 2).join('');
  return {reading, refs, reference, lags, D, d:word.length};
}

function mountCapacity(host) {
  host.innerHTML = `
    <div class="cg-head">
      <strong>Pick a message by number</strong>
      <a class="cg-share" href="#growth">Link to this message</a>
    </div>
    We list distinct bit strings in alphabetical order, starting at rank zero.
    Pick a rank to find one input that gives that message.
    <div class="cg-inputs">
      <label>Rank<input name="rank" inputmode="numeric" autocomplete="off"></label>
      <label>Consecutive L in Z<select name="cap"><option value="2">At most 2</option><option value="0">Unlimited</option></select></label>
      <label>Length<input type="number" name="length" min="1" max="1000"></label>
    </div>
    <div class="cg-nav">
      <button type="button" data-jump="first">First</button>
      <button type="button" data-jump="prev">Previous</button>
      <button type="button" data-jump="next">Next</button>
      <button type="button" data-jump="last">Last</button>
    </div>
    <div class="cg-error" role="alert"></div>
    <div class="cg-board">
      <div class="cg-total">Distinct messages <strong class="cg-count"></strong></div>
      <div class="cg-output">
        <div class="cg-strips" tabindex="0" role="group" aria-label="Message and one input that produces it">
          <div>Message <b class="cg-message"></b></div>
          <div>Letters Z <b class="cg-letters"></b></div>
        </div>
        <div class="cg-proof" role="status"></div>
        <label class="cg-seek">Check position <span></span>
          <input type="range" min="1" step="1" name="position" value="1">
        </label>
        <div class="cg-reading"></div>
      </div>
    </div>
    <details>
      <summary>Find the rank of your own message</summary>
      <form class="cg-reverse">
        <label>Binary digits<input name="message" inputmode="numeric" autocomplete="off"></label>
        <button type="submit">Find rank</button>
        <div class="cg-error" role="alert"></div>
      </form>
    </details>
    <div class="cg-limit">The check counts order reversals in the whole cyclic code with
      G = 12, H = 8 and δ = 1. This is a discrete example. The physical theorem requires
      sufficiently long runs and gives no numerical threshold or certified β interval here.</div>`;
  const get = selector => host.querySelector(selector);
  const put = (selector, value) => { get(selector).textContent = value; };
  const position = get('[name=position]'), rank = get('[name=rank]');
  const size = get('[name=length]'), limit = get('[name=cap]');
  const link = get('.cg-share'), result = get('.cg-output');
  const url = new URL(location.href), params = url.searchParams;
  size.value = params.get('length') ?? '15';
  limit.value = params.get('cap') === '0' ? '0' : '2';
  rank.value = params.get('rank') ?? '500';
  let check, count, value;

  function inspect() {
    const i = position.valueAsNumber - 1, ref = (i + 11) % 2;
    for (const selector of ['.cg-message', '.cg-letters']) {
      const el = get(selector), text = el.textContent;
      const mark = document.createElement('mark');
      mark.textContent = text[i];
      el.replaceChildren(text.slice(0, i), mark, text.slice(i + 1));
    }
    put('.cg-seek span', (i + 1) + ' of ' + check.reading.length);
    put('.cg-reading', 'Lag ' + check.lags[i] + ' and reference lag ' + check.refs[ref] +
      ' give |' + check.D[i] + ' − ' + check.reference[ref] + '| / 2 = ' + check.reading[i] + '.');
  }

  function update(save, clamp = false) {
    put('.cg-error', '');
    put('.cg-reverse .cg-error', '');
    const length = size.valueAsNumber, cap = Number(limit.value);
    count = value = undefined;
    result.hidden = link.hidden = true;
    put('.cg-count', '—');
    try {
      count = readingCount(length, cap);
      put('.cg-count', count.toString());
      if (!/^\d{1,310}$/.test(rank.value)) throw new RangeError('Use a nonnegative integer rank.');
      let r = BigInt(rank.value);
      if (clamp && r >= count) {
        r = count - 1n;
        rank.value = r.toString();
      }
      const {message, data} = unrankMessage(length, r, cap);
      value = r;
      check = readMessage(data);
      put('.cg-message', message);
      put('.cg-letters', data);
      put('.cg-proof', check.reading === message ?
        'Verified all ' + length + (length === 1 ? ' bit' : ' bits') +
        ' by comparing cyclic shifts of ' + check.d + ' letters.' : 'Verification failed. The readings disagree.');
      result.hidden = link.hidden = false;
      position.max = length;
      position.disabled = length === 1;
      inspect();
      params.set('length', length);
      params.set('rank', r.toString());
      params.set('cap', cap);
      url.hash = 'growth';
      link.href = url.href;
      if (save) history.replaceState(history.state, '', link.href);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      put('.cg-error', error.message);
    }
    get('[data-jump=prev]').disabled = !value;
    get('[data-jump=next]').disabled = value === undefined || value + 1n === count;
    get('[data-jump=first]').disabled = !count || value === 0n;
    get('[data-jump=last]').disabled = !count || value === count - 1n;
  }
  for (const control of [size, limit, rank])
    control.addEventListener('input', () => update(true, control !== rank));
  position.addEventListener('input', inspect);
  for (const button of host.querySelectorAll('[data-jump]')) {
    button.addEventListener('click', () => {
      const current = value ?? 0n;
      const targets = {first:0n, prev:current - 1n, next:current + 1n, last:count - 1n};
      rank.value = targets[button.dataset.jump].toString();
      update(true);
    });
  }
  get('.cg-reverse').addEventListener('submit', event => {
    event.preventDefault();
    const message = get('[name=message]').value;
    try {
      rank.value = rankMessage(message, Number(limit.value)).toString();
      size.value = message.length;
      update(true);
      rank.focus();
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      put('.cg-reverse .cg-error', error.message);
    }
  });
  update(false, !params.has('rank'));
}

if (typeof document !== 'undefined') {
  const host = document.getElementById('growth');
  if (host?.hasAttribute('data-capacity')) mountCapacity(host);
  else if (host) mount(host);
}

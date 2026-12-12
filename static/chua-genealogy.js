// The inputs are consecutive x extrema (both minima and maxima), in flow order.
export function voltageCode(xs, epsilon = 0) {
  const n = xs.length
  if (n < 8 || n > 170 || n % 2 || !xs.every(Number.isFinite))
    throw new Error('Provide one full period of 8 to 170 extrema, with as many minima as maxima.')
  if (!Number.isFinite(epsilon) || epsilon < 0)
    throw new Error('Enter a nonnegative bound on the error in each extremum.')
  let word = ''
  for (let i = 0; i < n; i++) {
    const x = xs[i]
    if ((x > xs[(i + 1) % n] && x < xs[(i+n-1) % n]) ||
        (x < xs[(i + 1) % n] && x > xs[(i+n-1) % n]) ||
        Math.abs(x - xs[(i + 1) % n]) <= 2 * epsilon)
      throw new Error('Check that signed minima and maxima alternate, including across the end of the period.')
    let digit = 0
    for (const d of n === 10 ? [2] : [2, 5]) {
      const diff = Math.abs(x) - Math.abs(xs[(i+d) % n])
      if (Math.abs(diff) <= 2 * epsilon)
        throw new Error('A comparison is tied or too close for this error bound. No identification.')
      digit = 2 * digit + Number(diff > 0)
    }
    word += digit
  }
  let best = word
  for (let i = 1; i < n; i++) {
    const rotated = word.slice(i) + word.slice(0, i)
    if (rotated < best) best = rotated
  }
  return best
}

function el(tag, value = '', cls = '') {
  const node = document.createElement(tag)
  node.textContent = value
  node.className = cls
  return node
}
function button(label, fn) {
  const node = el('button', label)
  node.type = 'button'
  node.addEventListener('click', fn)
  return node
}
function control(label, input) {
  const wrap = el('label', label)
  wrap.append(input)
  return wrap
}

function init(mount, {cards, excluded, events, sequences, links}) {
  const ids = Object.keys(cards)
  const controls = el('div', '', 'gen-row')
  const result = el('div', '', 'gen-result')
  result.setAttribute('aria-live', 'polite')
  const selects = ['E02', 'E07'].map((id, i) => {
    const select = el('select')
    for (const k of ids) select.add(new Option(k, k))
    select.value = id
    controls.append(control(i ? 'Compare with' : 'Family', select))
    select.addEventListener('change', update)
    return select
  })
  for (const [a,b] of [['E02','E07'], ['E05','E10'], ['S08','S11']]) {
    controls.append(button(a + ' / ' + b, () => {
      selects[0].value = a
      selects[1].value = b
      update()
    }))
  }
  const tests = {
    jones: 'Jones polynomial · a path through embedded primitive cycles is excluded.',
    symmetric: 'Central inversion · an odd system would have to lose local uniqueness or regularity of the cycle.',
    switches: 'Outer visits · the switch crossings cannot all stay transverse.',
    bands: 'Extremum bands · a simple turning point or a transverse crossing of −1, 0 or 1 must fail.',
    signed: 'Signed extremum order · this order cannot stay strict throughout.',
    code: 'Absolute amplitudes · the lag comparisons cannot all keep their signs.'
  }
  function update() {
    const [a,b] = selects.map(s => s.value)
    const diff = Object.keys(tests).find(k => JSON.stringify(cards[a][k]) !== JSON.stringify(cards[b][k]))
    result.replaceChildren(el('strong', diff ? tests[diff] : 'Same marker selected twice.'))
    if (diff) result.append(el('p', 'First difference in the cumulative tests below. This test and the preceding ones separate ' + excluded[diff] + ' of 561 pairs.'))
    const grid = el('div', '', 'gen-grid')
    for (const id of new Set([a,b])) {
      const c = cards[id], box = el('div', '', 'gen-card')
      box.append(el('strong', id + ' · ' + c.peaks + ' peaks'),
        el('div', (c.symmetric ? 'Symmetric' : 'Inverted pair') + ' · ' + [...new Set(c.knots)].join(' / ')),
        el('div', 'Outward switches ' + c.switches),
        el('div', 'Lag code'), el('code', c.code))
      if (diff === 'bands' || diff === 'signed')
        box.append(el('div', diff === 'bands' ? 'Bands ' + c.bands : 'Ranks ' + c.signed.join(' ')))
      const branch = events.filter(e => e.root === id)
      for (const e of branch) box.append(el('div', eventLabel(e)))
      grid.append(box)
    }
    result.append(grid)
    for (const node of mount.querySelectorAll('[data-family]'))
      node.setAttribute('aria-pressed', String(node.dataset.family === a))
  }
  function eventLabel(e) {
    const beta = e.estimates[0]?.beta
    return e.parent + ' → ' + e.child + ' · ' + e.peaks + ' peaks' +
      (beta ? ' · β ≈ ' + beta.toFixed(8) : ' · threshold omitted') +
      (e.estimates.some(s => s.near_edge_fallback) ? ' (near-edge fit)' : '')
  }
  function choose(id) {
    if (selects[1].value === id) selects[1].value = selects[0].value
    selects[0].value = id
    update()
    selects[0].focus()
  }
  function chip(id, label) {
    const item = button(label, () => choose(id))
    item.dataset.family = id
    return item
  }
  mount.append(el('h2','Compare two markers'), controls, result)
  const lab = el('div', '', 'gen-lab')
  const input = el('textarea'), error = el('input')
  input.rows = 4
  input.spellcheck = false
  error.type = 'number'
  error.step = 'any'
  error.min = '0'
  error.value = '0'
  const output = el('output')
  const row = el('div', '', 'gen-row')
  function classify() {
    try {
      if (!input.value.trim() || !error.value) throw new Error('Enter extrema and an error bound.')
      const code = voltageCode(input.value.trim().split(/[\s,;]+/).map(Number), Number(error.value))
      const id = ids.find(i => cards[i].code === code)
      output.replaceChildren(el('strong', id ? 'Matches the signature of ' + id : 'No match among the 34 markers.'), el('code', code))
      if (id) output.append(button('Compare ' + id, () => choose(id)))
    } catch (e) {
      output.textContent = e.message
    }
  }
  function load() {
    input.value = cards[selects[0].value].example.join(', ')
    error.value = '0'
    classify()
  }
  for (const field of [input,error]) field.addEventListener('input', () => output.replaceChildren())
  row.append(control('Absolute error per extremum', error),
    button('Load selected family', load), button('Find signature', classify))
  lab.append(el('h2','Recognize a voltage trace'),
    el('p','Paste signed minima and maxima of x in time order for exactly one primitive period. Use a decimal point. Include every turning point once. A matching signature is a candidate among these markers.'),
    control('Successive extrema', input), row, output)
  mount.append(lab, el('h2','Return sequences'),
    el('p','Read each row in order of increasing block count. Buttons select a marker for comparison. Plain labels show extensions beyond the 34 cards. These rows describe numerical return geometry.'))
  for (const line of sequences) {
    const group = el('div','','gen-seq')
    group.append(el('strong', line.root + ' · ' + line.kind))
    const chain = el('ol')
    for (const item of line.members) {
      const label = item.id + ' · ' + item.peaks
      const cell = el('li')
      cell.append(cards[item.id] ? chip(item.id,label) : el('span', label))
      chain.append(cell)
    }
    group.append(chain)
    mount.append(group)
  }
  const details = el('details')
  details.append(el('summary', 'Numerical bifurcations · SB means symmetry breaking, PD means period doubling'))
  for (const root of new Set(events.map(e => e.root))) {
    const line = el('div','','gen-row')
    const branch = el('div')
    for (const e of events.filter(e => e.root === root)) branch.append(el('div',eventLabel(e)))
    line.append(chip(root,root), branch)
    details.append(line)
  }
  mount.append(details, el('h2','Certified links'))
  for (const item of links) {
    const p = item.parameters
    mount.append(el('strong',item.orbits.join(' + ') + ' · ' + item.relation),
      el('p','Linking number 0 at α = ' + p.alpha + ', β = ' + p.beta + ', m₀ = ' + p.m0 + ', m₁ = ' + p.m1 + ', γ = ' + p.gamma + '.'))
  }
  update()
  load()
}

if (typeof document !== 'undefined') {
  const mount = document.getElementById('genealogy')
  const source = document.getElementById('genealogy-data')
  if (mount && source) init(mount, JSON.parse(source.textContent))
}

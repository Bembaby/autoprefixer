'use strict'
const assert = require('node:assert/strict')
const postcss = require('postcss')
const versions = ['before', 'submitted', 'after']
const options = { overrideBrowserslist: ['IE 11'], grid: 'no-autoplace' }
const compilers = versions.map((version) =>
  postcss([require('ap-' + version)(options)])
)
const template =
  '{ display: grid; grid-template: ". ." 50px ". last" 50px / 100px 100px; } .last{grid-area:last}'
const cases = [
  ['#1131', '.grid.one.two {grid-gap:20px} .grid.two.one', [0, 20, 20]],
  [
    'Reordered parent',
    '.mum.dad .grid.one.two {grid-gap:20px} .dad.mum .grid.two.one',
    [0, 20, 20]
  ],
  ['Same order', '.grid.one.two {gap:20px} .grid.one.two', [20, 20, 20]],
  [
    'Weaker selector',
    '.grid.one.two {gap:20px} .grid.two {gap:6px} .grid.one.two',
    [20, 6, 20]
  ],
  [
    'Fewer ancestors',
    '.page .layout .tiles.one.two {gap:24px} .layout .tiles.one.two {gap:12px} .tiles.two.one {gap:6px} .page .layout .tiles.one.two',
    [24, 6, 24]
  ],
  [
    'Different parent',
    '.aunt .grid.one.two {gap:20px} .mum .grid.two.one',
    [0, 0, 0]
  ],
  [
    'Negated class',
    '.grid.one.two {gap:20px} .grid.two.other:not(.one)',
    [0, 0, 0]
  ],
  [
    'Mixed depths',
    '.other, .cards .item, .cards {gap:8px} .cards',
    ['TypeError', 8, 8]
  ],
  [
    'Existing limitation with a generic gap',
    '.grid {gap:4px} .grid.one.two {gap:20px} .grid.two.one',
    [4, 20, 4]
  ]
]
function read(processor, input) {
  let css
  try {
    css = processor.process(input + template, { from: undefined }).css
  } catch (error) {
    if (error instanceof TypeError) return 'TypeError'
    throw error
  }
  const columns = css.match(/-ms-grid-columns:\s*100px (?:([0-9]+)px )?100px/),
    rows = css.match(/-ms-grid-rows:\s*50px (?:([0-9]+)px )?50px/)
  assert.ok(columns && rows, css)
  assert.equal(columns[1], rows[1])
  const n = columns[1] ? '3' : '2'
  assert.equal(css.match(/-ms-grid-row:\s*(\d+)/)[1], n)
  assert.equal(css.match(/-ms-grid-column:\s*(\d+)/)[1], n)
  return Number(columns[1] || 0)
}
console.log('Gap size in pixels, upstream / first patch / revised patch')
for (const [name, input, expected] of cases) {
  const actual = compilers.map((p) => read(p, input))
  console.log(name, actual)
  assert.deepEqual(actual, expected, name)
}

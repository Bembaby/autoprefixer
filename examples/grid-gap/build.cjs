'use strict'
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const src = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8').trim()
const manifest = JSON.parse(src('versions.json'))
const here = (name) => path.resolve(__dirname, name)
const postcss = require('postcss')
const minify = require('terser').minify
const nano = require('cssnano')
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex')
async function main() {
  const dir = here('site')
  fs.mkdirSync(dir, { recursive: true })
  const css = src('src/theme.css') + '\n' + src('src/layout.css')
  const js = (
    await minify(src('src/desk.js'), {
      ecma: 5,
      ie8: true,
      format: { ascii_only: true, comments: false }
    })
  ).code
  const options = { overrideBrowserslist: ['IE 11'], grid: 'no-autoplace' }
  const meta = {
    options,
    postcss: postcss().version,
    cssnano: require('cssnano/package.json').version,
    terser: require('terser/package.json').version,
    input: hash(css),
    versions: {}
  }
  for (const [key, version] of Object.entries(manifest)) {
    const ap = 'ap-' + key
    const expected = require('./package.json').devDependencies[ap]
    if (!expected.endsWith('/' + version.sha))
      throw Error('Review source revision ' + key)
    const raw = await postcss([require(ap)(options)]).process(css, {
      from: undefined
    })
    const result = await postcss([nano({ preset: 'default' })]).process(
      raw.css,
      { from: undefined }
    )
    const warnings = [...raw.warnings(), ...result.warnings()].map(
      (w) => w.text
    )
    if (warnings.length) throw new Error(warnings.join('\n'))
    const bundle = result.css
    const cols = bundle.match(/-ms-grid-columns:([^;}]+)/)[1]
    const rows = bundle.match(/-ms-grid-rows:([^;}]+)/)[1]
    meta.versions[key] = {
      revision: manifest[key].sha,
      css: hash(bundle),
      bytes: Buffer.byteLength(bundle),
      cols,
      rows,
      html: {}
    }
    fs.writeFileSync(here('site/' + key + '.css'), bundle)
    const name = 'public'
    const content = JSON.parse(src('snapshots/' + name + '.json'))
    if (
      content.some((r) => !/^postcss\/autoprefixer#(1596|1602)$/.test(r.name))
    )
      throw Error('unexpected project')
    const data = JSON.stringify(content)
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029')
    const html = src('src/index.html')
      .replace('__STYLE__', () => bundle)
      .replace('__DATA__', () => data)
      .replace('__APP__', () => js)
    const file = name + '-' + key + '.html'
    fs.writeFileSync(here('site/' + file), html)
    meta.versions[key].html[name] = hash(html)
    console.log(key, cols, rows, meta.versions[key].bytes)
  }
  fs.writeFileSync(
    here('site/manifest.json'),
    JSON.stringify(meta, null, 2) + '\n'
  )
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

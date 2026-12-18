const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const pw = require('playwright')
const target = (filename) => path.join(__dirname, '../site', filename)
async function test(engine) {
  const browser = await pw[engine].launch({ headless: true })
  const rows = []
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 752 }
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const source = 'public'
    for (const version of ['before', 'submitted', 'after']) {
      assert.ok(
        fs.existsSync(target(source + '-' + version + '.html')),
        'Build the example first'
      )
      for (const width of [1200, 940, 390]) {
        await page.setViewportSize({ width, height: 752 })
        await page.goto(
          pathToFileURL(target(source + '-' + version + '.html')).href
        )
        await page.waitForSelector('html[data-ready=yes]', { timeout: 4500 })
        const result = await page.evaluate(() => ({
          ...window.measureGrid(),
          count: document.querySelectorAll('.entry').length,
          clipped: [].filter
            .call(
              document.querySelectorAll('.slot'),
              (n) =>
                n.scrollHeight > n.clientHeight + 1 ||
                n.scrollWidth > n.clientWidth + 1
            )
            .map((n) => n.id),
          overflow: document.documentElement.scrollWidth > innerWidth
        }))
        rows.push({
          engine,
          renderer: browser.version(),
          source,
          version,
          viewport: width,
          ...result
        })
        if (engine === 'chromium' && version === 'after' && width === 1200)
          await page.screenshot({
            path: target('native-' + width + '.png'),
            fullPage: true
          })
        if (width > 670) {
          assert.equal(result.column, 20)
          assert.equal(result.row, 20)
        } else {
          assert.equal(result.display, 'block')
          rows[rows.length - 1].column = null
          rows[rows.length - 1].row = null
        }
        assert.equal(result.overflow, false)
        assert.deepEqual(result.clipped, [])
        await page.click('#jobs')
        assert.equal(await page.locator('.job').count(), 9)
        await page.click('#measure')
        assert.match(
          await page.locator('#readout').textContent(),
          width > 670 ? /20px/ : /one column/
        )
        await page.fill('#search', '1596')
        assert.equal(await page.locator('#state').textContent(), 'Merged')
        await page.fill('#search', 'no-matching-change')
        assert.ok(await page.locator('#empty').isVisible())
        await page.click('#reset')
        await page.selectOption('#filter', 'Open')
        assert.equal(await page.locator('#state').textContent(), 'Open')
        assert.deepEqual(errors, [])
      }
    }
  } finally {
    await browser.close()
  }
  console.log(
    engine,
    rows.length,
    'layouts and filter checks passed',
    JSON.stringify(rows.filter((x) => x.clipped.length > 0).slice(0, 1))
  )
  return rows
}
Promise.all(['chromium', 'firefox', 'webkit'].map(test)).then((rows) =>
  fs.writeFileSync(
    target('modern.json'),
    JSON.stringify(rows.flat(), null, 2) + '\n'
  )
)

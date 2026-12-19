# A stop disappears when the return trip changes columns

This is a local dispatch example for [Autoprefixer #1280](https://github.com/postcss/autoprefixer/issues/1280). The two trips use the same three stops in opposite orders. Only the wide layout names the customer stop. Both trips have a base template.

## Before

![IE11 mode before the change. The 09:20 outbound stop covers the 08:00 hub.](ie-before.png)

## After

![IE11 mode after the change. Outbound now goes from 08:00 to 08:40 to 09:20.](ie-after.png)

## Reproduce

Open [before.html](before.html) and [after.html](after.html) locally at 1200 pixels wide. The pages have no external dependencies. The screenshots use the Windows MSHTML engine in document mode 11. Current browsers use native Grid and show the correct layout in both builds.

In [layout.css](layout.css), the customer stop appears at 992 px and above. Compare the last two rules in [before.css](before.css) and [after.css](after.css). The first rule puts the stop in column 3. The second puts it in column 1. Only the return trip should get that second rule.

| Width | Outbound before | Outbound after | Return in both builds |
| --- | --- | --- | --- |
| 1200 | 48, 419, 48 | 48, 419, 791 | 791, 419, 48 |
| 992 | 40, 347, 40 | 40, 347, 655 | 655, 347, 40 |
| 991 | 40, 501, hidden | 40, 501, hidden | 501, 40, hidden |

Each number is the measured left edge in pixels, in hub, transfer, customer order.

To compare the generated rules, run this from an Autoprefixer checkout with dependencies installed. Replace the input path with the path to the downloaded layout file. The original revision was `fdbd712`. The fix was tested at `408b695`.

```js
const css = require('node:fs').readFileSync('layout.css', 'utf8')
const plugin = require('./')({
  overrideBrowserslist: ['IE 11'],
  grid: 'no-autoplace'
})
const result = require('postcss')([plugin]).process(css, { from: undefined })
console.log(result.css)
```

The local builds combine [theme.css](theme.css) with that layout, then use PostCSS 8.5.35 and cssnano 5.1.15. [The trip filters](view.js) were minified with Terser 5.44.0. The route data is sample data.

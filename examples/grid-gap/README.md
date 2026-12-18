# A disappearing grid gap in IE11

I built a small pull request reader to reproduce [Autoprefixer #1131](https://github.com/postcss/autoprefixer/issues/1131). It uses a saved snapshot of two public PRs. The [theme](src/theme.css) sets the spacing, and the [layout](src/layout.css) places the four sections. Both rules match the same element.

| Before | After |
| --- | --- |
| [![Four sections touching](site/ie-before.png)](site/ie-before.png) | [![The same sections separated by 20 pixels](site/ie-after.png)](site/ie-after.png) |

These are captures of the minified page in the Windows Forms WebBrowser control, MSHTML 11.0.26100.10248, document mode 11. Select either image to see it at full size. The PR number and commit in the screenshots belong to the saved data. The [build manifest](site/manifest.json) identifies the compiler used for each page.

```css
.report.wide.spaced {
  gap: 20px;
}

.report.spaced.wide {
  display: grid;
  grid-template:
    "checks discussion" 182px
    "change next" 162px / 1fr 1fr;
}
```

The browser applies both rules regardless of class order. IE needs Autoprefixer to insert a track for each gap. The old output used `1fr 1fr` for the columns and `182px 162px` for the rows. The fix emits `1fr 20px 1fr` and `182px 20px 162px`. The bottom right section moves to row 3, column 3.

## Measurements

These offsets are relative to the grid at a 1200px viewport. Each pair of gap sizes is horizontal then vertical.

| Renderer | Before | Revised | Bottom right before | Bottom right revised |
| --- | --- | --- | --- | --- |
| [MSHTML in IE11 mode](site/ie.json) | 0px, 0px | 20px, 20px | 416, 182 | 426, 202 |
| [Chromium, Firefox, WebKit](site/modern.json) | 20px, 20px | 20px, 20px | 426, 202 | 426, 202 |

The two flexible columns each give up 10px to make room for the 20px gap. The first row stays 182px high. At 940px the gaps follow the same pattern. At 390px the page switches to a single column. The browser tests also exercise search, job details and filtering.

## What I changed after testing

The first patch matched a subset of the classes. That let a later `.grid.two` rule with a 6px gap override a working 20px gap on `.grid.one.two`. Another layout went from 24px to 6px when an ancestor was left out. The [revised patch](https://github.com/postcss/autoprefixer/pull/1602/commits/85df64d469af854031a0409f0bf38ad6600b9c1c) keeps the existing match and uses reordered classes as a fallback. Both examples keep their original spacing.

This leaves a limitation. If `.grid` already supplies 4px and only a rule with reordered classes supplies 20px, the fallback still keeps 4px. The [selector checks](tests/selectors.cjs) include that case, the original `grid-gap` example, [the parent case](https://github.com/postcss/autoprefixer/issues/1131#issuecomment-423963095) and the selector list that previously threw an error.

## Run it

Download the [before page](site/public-before.html) or the [revised page](site/public-after.html) and open the HTML file locally. Choose **Measure gaps**. Modern browsers support Grid directly, so both pages should have the correct spacing there. The IE-specific difference is visible in the captures above.

From this directory, with Node.js 24 and npm, run

```sh
npm ci --ignore-scripts
npm run build
npm run test:selectors
npx playwright install chromium firefox webkit
npm test
```

The build uses PostCSS, Autoprefixer with `overrideBrowserslist: ['IE 11']` and `grid: 'no-autoplace'`, cssnano and Terser. The [lockfile](package-lock.json) pins the upstream, initial and revised snapshots. The selector test also checks that the named grid area lands on the expected tracks.

On Windows with the MSHTML control available, run the following from the same directory to measure the IE layout and regenerate the captures.

```powershell
powershell.exe -NoProfile -STA -File tests/ie.ps1
```

The script checks the document mode, the active display type and the gaps in the built pages. It captures only the local document. It does not require a running desktop browser.

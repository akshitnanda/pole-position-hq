# Cold-load performance and adversarial review

## Measured cause

The Race Desk eagerly imported the engineering telemetry suite despite rendering it only when engineering Analysis was open. Its Mapbox/Chart.js/motion dependency graph produced a 2,278,949-byte chunk fetched on ordinary visits. The baseline browser requested 2,822,247 decoded JavaScript bytes (801,909 transferred).

The suite now uses a conditional dynamic import with a visible loading state. The ordinary race workspace retains its existing timing and map experience. Engineering Analysis still loads the complete suite on demand, verified by a browser journey. Archived replay stops advancing when its view is absent and while the browser tab is hidden. Secondary Race Desk panels use browser-native offscreen rendering deferral with reserved block sizes; the review scrolls through each panel to confirm layout and absence of overflow.

## Method

`npm run test:performance` runs three fresh Chrome contexts against a local production server at 1440×900, with HTTP caching disabled and no CPU or network throttling. It records each sample plus medians. `PERFORMANCE_PHASE=baseline` disables the optimized bundle budget; the default optimized run enforces less than 900,000 decoded JavaScript bytes for every initial load.

Samples share the host OS and browser process; they are not independent machine cold boots. The first sample includes browser/renderer startup effects. The app-ready mark is an application hydration marker, not the standardized Time to Interactive metric or proof of human task completion. Long tasks are observed through that marker and two subsequent animation frames.

## Before and after

| Median of three fresh contexts | Before | Optimized |
| --- | ---: | ---: |
| Initial JavaScript transferred | 801,909 bytes | 230,077 bytes |
| Initial JavaScript decoded | 2,822,247 bytes | 780,442 bytes |
| First contentful paint | 1.328s | 1.516s |
| App-ready mark | 3.627s | 1.960s |
| Startup long tasks | 1.841s | 0.569s |
| Document response start | 0.055s | 0.047s |

The deterministic payload reduction is approximately 71% transferred and 72% decoded. The local median app-ready mark improved 46%, and observed startup long tasks decreased 69%. Median FCP did not improve in this final sample: it increased by 188ms. Cache, browser and server conditions contribute to timing variation; these are local samples, not a field-performance guarantee.

The first sample improved from 6.232s to 3.452s FCP; later optimized samples were 1.492s and 1.516s. The first-browser sample remains above a 2.5s aspiration. Do not replace these results with a blanket claim that every cold desktop paint is now below that target.

## Next adversarial pass

- Repeated Saved Briefs navigation must retain the saved checkpoint, avoid automatic reopening on ordinary Analysis visits, and reopen/focus only on explicit request.
- The export preview must remain readonly and select the entire text for manual copying.
- Desktop dark and mobile/tablet light views must retain their core journey and accessibility checks.
- Deferred panels must reveal on scroll without horizontal overflow.
- The engineering suite must actually load when requested; moving it out of the cold path must not remove its functionality.
- The command menu and older performance profile must use the same unavailable-standing rules as Studio.
- Manual dark-mode screenshot review found faint slower-sector values despite an empty axe report. The slower-sector foreground now uses a separate, brighter dark-theme token while retaining a darker light-theme token.

Evidence: [baseline samples](acceptance/performance-baseline.json), [optimized samples and bundle budget](acceptance/performance-optimized.json), [expanded production review](acceptance/performance-review.json), and [optimized Race Desk](acceptance/optimized-race.png). General acceptance scope, source fixtures, human-testing limits and earlier results remain documented in `PRODUCT_ACCEPTANCE.md`.

Final result: 55 regression tests passed; final lint, TypeScript and production build passed. The production review passed at all three widths with no captured runtime errors, no page overflow and no axe findings in the tested Race Desk and Studio states. It also passed the deeper library/export checks, all controlled failure fixtures and deferred engineering loading. Visual inspection confirmed improved sector legibility in the [dark Race Desk](acceptance/dark-race-review.png) and successful [mobile secondary-panel revelation](acceptance/mobile-secondary-review.png). Human usability and low-end GPU/field-performance validation remain outside these automated results.

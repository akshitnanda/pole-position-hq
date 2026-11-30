# Pole Position HQ: product acceptance

## User and three journeys

Primary user: a race-following fan who needs an accurate session read, then wants to inspect the evidence behind a driver comparison or saved briefing.

1. **Orient.** Session name, race date, timing status and snapshot timestamp must be visible in the cockpit strip. A connected replay must not imply fresh timing. Missing times must be explicit.
2. **Explore.** Search the grid, select a driver, and reach the selected reveal with keyboard focus on its heading. A usable identity fallback must remain when portraits or WebGL fail. Comparisons must be reachable directly from the dossier.
3. **Verify and retrieve.** Opponents share a frozen snapshot; lap deltas require compatible recorded sessions. Missing standings must not become P1 or zero career totals. Saved Briefs must open and focus the real library. A failed refresh must retain the dashboard.

## Adversarial findings and changes

| Impact | Before | After |
| --- | --- | --- |
| High: false factual authority | OpenF1 identity fallback uses list order as championship position and zeroes as career totals. Observed in current-data comparison screenshots. | Explicit availability flag plus compatibility handling for older fallback IDs; scoped driver views and briefing evidence show unavailable standings while retaining valid timing. |
| High: unstable initial render | Browser captured a hydration failure when a news item crossed a minute boundary between server and client. | UTC evidence timestamps are independent of wall-clock render time; boundary regression test added. |
| High: freshness ambiguity | Cockpit shows transport connectivity without its timing timestamp or race date. | Timing source state, snapshot timestamp and race date are visible. Snapshot assembly is not labeled an upstream event timestamp. |
| Medium: blank driver identity | A slow or failed portrait leaves empty stage space. | Driver monogram remains until the image loads, including retry/failure paths. |
| Medium: misleading controls | Static fallback can retain an enabled rotation control. | Renderer status is surfaced; rotation is disabled unless a 3D renderer is ready. |
| Medium: weak browsing rhythm | Two filtered cards stretch across the entire desktop row. | Auto-fill retains consistent card widths. |
| Medium: hidden comparison | Comparison requires opening timing first. | Direct Compare Drivers action opens the frozen comparison view. |

## Reference interpretation

- [F1Dash](https://f1dash.net/): inspected rendered navigation/body text; use its explicit live/replay channel distinction. Its first screenshot captured an unpainted loading screen, so no pixel-level visual comparison is claimed.
- [Formula 1 Dashboard](https://formula1dashboard.com/): inspected the public homepage and analysis navigation. Adopt head-to-head discoverability within the existing dossier; no new analytics destination is implied.
- [F1TheData](https://f1thedata.com/): inspected race-explorer navigation and session/results structure. Keep race context attached to analysis rather than letting an upcoming event rename archived evidence.

## Verification and reproduction

Run `npm run check`, start a local server, then run `npm run test:acceptance`. Set `ACCEPTANCE_URL`, `ACCEPTANCE_PHASE` and `ACCEPTANCE_MODE=production` when testing a production server. Chrome must be installed. The harness uses a historical generated build response as a clearly labeled fixture, stored in `.acceptance/fixture.json`; it does not present that fixture as today's data. Current source inspection is separate.

The harness records screenshots, viewport/scroll widths, browser runtime errors, WCAG A/AA axe findings, FCP, transferred bytes, time to usable controls and renderer settlement. It exercises grid search/selection, comparison focus wrap and Escape return, saved-library focus, manual static artwork and canvas release. Controlled scenarios cover a January stale snapshot, missing timing, missing standings, denied WebGL, same-session strategy without timing, and HTTP 503 refresh preservation in a 1440×600 window.

Initial local development run: 1440×900, 390×844 and 768×1024 had no page overflow and passed scripted journeys. Race Desk axe findings were empty. After the hydration fix, the subsequent development run reported zero runtime errors and empty Race Desk/Studio axe findings at all three widths; manual static-artwork checks released the canvas. A working reduced-motion WebGL scene was observed on desktop and tablet.

Development measurements (single local runs, not production benchmarks): initial FCP 9.520s/2.348s/2.616s desktop/mobile/tablet; subsequent FCP 5.912s/1.956s/1.736s. The differing cache and compilation states prevent a causal speedup claim. Subsequent control readiness was 14.5–16.9s; this is not an acceptable production target and requires a separate production measurement. No frame-rate, battery or low-end-device performance claim is established.

Actual feed sample captured 2026-11-29 at 22:34 UTC: Lusail Race, session 11428, race start 16:00 UTC, 22 cached timing entries and 23 driver identities. Weather was unavailable; fantasy was simulated. Standing/career source failures were observed despite available timing. This is a point-in-time sample, not a continuing live guarantee.

## Final production run

`npm run check` passed 55 tests, ESLint, TypeScript and production build. The isolated production browser run passed all three viewport journeys, with no runtime errors, no horizontal page overflow and zero axe WCAG A/AA findings in Race Desk and Studio. Static-artwork switching released canvases at all three sizes. The controlled stale/missing-data, denied-WebGL, strategy-without-timing and HTTP-503 scenarios passed in a 1440×600 context.

| Local production sample | Desktop 1440×900 | Mobile 390×844 | Tablet 768×1024 |
| --- | ---: | ---: | ---: |
| First contentful paint | 4.616s | 1.744s | 1.056s |
| Fixture-ready controls (includes deliberate refresh) | 5.025s | 3.729s | 2.834s |
| 3D renderer settlement, reduced motion | 2.120s | 2.283s | 0.833s |
| Transferred resource bytes before Studio | 1,047,728 | 1,047,728 | 1,047,728 |

These are single local samples with different cache conditions, not a causal before/after benchmark or a low-end mobile simulation. The desktop first paint remains above a desirable 2.5s target and needs further cold-load profiling. Renderer settlement is not a frame-rate measurement.

Review artifacts: [raw production results](acceptance/production.json), [desktop Studio](acceptance/desktop-studio.png), [mobile comparison](acceptance/mobile-compare.png), and [failed refresh with unavailable standings](acceptance/failed-refresh.png). The screenshots use the labeled November 4 fixture; today's raw feed sample is described separately above. External reference-site images remain local and are not redistributed.

## Remaining acceptance boundaries

The subsequent cold-load and adversarial pass is documented in [COLD_LOAD_REVIEW.md](COLD_LOAD_REVIEW.md), including a matched three-context comparison, deferred engineering imports, replay work suppression, scroll-revealed panels, dark-mode sector contrast and deeper saved-library/export checks. Its measurements supersede the single-run performance interpretation above without erasing the original evidence.

Automated browser journeys and visual inspection are not human usability studies. Unfamiliar-user task completion, screen-reader use, low-end/mobile GPU frame rate, battery use and repeated production cold-load/network-throttling still require direct evidence. Axe does not establish comprehensive accessibility compliance. Full Season/fantasy products are outside this pass; fallback numeric handling there still needs a separate audit. Generated reports retain exact run results, including failures, instead of treating build success as visual acceptance.

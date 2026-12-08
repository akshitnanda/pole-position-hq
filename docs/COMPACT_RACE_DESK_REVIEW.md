# Compact race desk — 7 December 2026

## User and acceptance

Primary user: an F1 follower using the dashboard as a second screen, who needs to read the field and follow one driver without repeatedly traversing a long page.

1. Understand which race and snapshot are displayed: show race date, snapshot timestamp, timing status and source limitations together; preserve unavailable evidence.
2. Follow a driver: one timing selection updates the adjacent sector/track context, remains selected in Driver Studio and keeps the full field reachable with keyboard and scrolling.
3. Monitor track and control: focused desktop timing, track context and race control share one view; small screens stack them without page overflow. Race control must not imply session synchronization without attribution.

## Before / after

Before, the detailed timing sheet occupied a full-width block; the circuit and race control were separated by long sections and repeated rosters. After, a five-column timing monitor sits alongside the selected driver's illustrated circuit and recorded sectors, with race-control status immediately below. The timing list has a bounded scroll region; the full sheet, radio archive and telemetry/briefing workspace remain in expandable sections.

The desktop monitoring area fits a 1440×900 viewport after the explicit timing jump; this is not a claim that the entire app and all navigation fit one screen. Mobile and tablet use stacked regions. Mobile anchors allow for the sticky workspace tabs. The opening Race Desk typography and cockpit strip are smaller while preserving source-health inspection.

## Adversarial findings

| Impact | Concrete evidence | Resolution |
| --- | --- | --- |
| High | `buildTrackCars` derives `trackProgress` from race position, not location coordinates. | Compact track renders no car coordinates. It displays an explicitly illustrated circuit and the selected row's sector times. The retained advanced map now labels its positions as race order, not GPS, and transport status no longer says “Live.” |
| High | `RaceControlState` has no session key; the builder currently returns Idle with no connected live feed. | Keep the channel adjacent but visibly independent: no session attribution supplied; not synchronized to the timing archive. Do not use its flag to recolor the archived circuit. |
| High | A recognized outline key alone could associate the wrong circuit with timing. | Require matching circuit names, a timing session and a known layout before showing an outline. Otherwise show a three-sector schematic explicitly labeled as not a circuit shape. Never borrow timing rows when the session is missing. |
| High | The expanded legacy sheet only checked for rows, so it could reveal unattributed records suppressed by the compact panel. | Both timing views now require a session. The missing-session contract fixture opens the full sheet and verifies it remains unavailable. The compact field count also stays unavailable. |
| High | The populated 24-message contract fixture triggered axe `scrollable-region-focusable` in the second review. | Make the bounded event list keyboard focusable with a visible outline; verify End scrolls it. Empty-channel checks alone would have missed this. |
| Medium | First screenshot review showed no dedicated Mexico City outline in the layout registry. | Use a clearly labeled sector guide rather than an arbitrary circuit or empty-looking panel. Supported Yas Marina has its own outline. |
| Medium | Mobile timing jump placed the top of the region behind sticky workspace tabs. | Increase narrow-screen scroll margins; verify actual screenshots after navigation. |
| Medium | An anchor to a closed full-sheet disclosure would only navigate to its summary. | The direct full-sheet link opens the native disclosure and transfers focus before the user continues. |
| Medium | Global left/right shortcuts would intercept horizontal scrolling while the bounded timing region had focus. | Exclude both race scroll regions from global shortcuts; verify mobile ArrowRight scrolls the table while preserving the selected driver. |
| Medium | The first focused screenshot scrolled past the race/date header. | Anchor the full monitor, keeping session context visible above the connected panes. |

## Review procedure

Run a production build (`npm run check`), start it on port 3012, then use:

```powershell
$env:ACCEPTANCE_PHASE='compact-review'
$env:ACCEPTANCE_MODE='production'
npm.cmd run test:acceptance
npm.cmd run test:performance
```

The repeatable browser review covers 1440×900 desktop dark, 390×844 mobile light, 768×1024 tablet light and 320×740 narrow mobile. It checks timing-to-track selection, last-row keyboard reachability inside the timing scroller, selection carried into Studio, desktop adjacency and focused control visibility, stacked narrow layouts, full-sheet opening, anchor focus, guide/feed disclosure behavior, source states, comparisons, saved briefings, exports and static-artwork resource cleanup.

Historical fixture: 4 November snapshot. Synthetic contract variants retain historical lap values solely to exercise layout/data boundaries; they are not real Yas Marina results. Variants include a known outline, a mismatched circuit, a missing timing session despite retained rows, a selected driver absent from timing, and a populated independent 24-message control channel. The existing stale/empty, denied-WebGL and failed-refresh fixtures remain. The actual local API screen is captured separately, without fixture interception.

The suite uses isolated headless Chrome, not the user's browser session. Axe results and automated interaction success do not establish human comprehension or screen-reader usability. Screenshots require separate visual inspection.

## Limits

No new GPS, event-indexed replay, race-control feed or upstream data provenance was introduced. A selected row's sectors come from the same timing snapshot; the illustration does not establish physical car position or simultaneous lap measurements. Unsupported or mismatched circuits use the generic sector guide. The old telemetry scrubber remains a sample cursor, not a historical field reconstruction.

The full field remains available through the internal timing scroller and expanded detailed sheet. Compact mode trades immediately visible detailed sectors and intervals for simultaneous monitoring; it does not delete those records. Keyboard users encounter a bounded scroll region and native controls rather than a custom spreadsheet navigation scheme.

Human usability sessions, screen-reader testing, low-end hardware and deployed/throttled performance remain outstanding. Local browser timing must not be presented as field performance or a causal speedup over earlier host conditions.

## Final verification and evidence

- **55 regression tests passed**; final lint, TypeScript and production build passed.
- Closing production acceptance passed at all four sizes. No captured runtime errors, page overflow or axe findings in tested Race Desk, Studio, expanded guide/feed and synthetic contract states. Four circuit/session/driver contract variants passed, including 24-message keyboard scrolling. Existing comparison, library/export, failed-refresh and WebGL fallback checks passed.
- Screenshots were inspected separately from automated results: desktop focused monitor, supported circuit illustration, mobile sticky-tab offset and schematic fallback. Desktop shows ten timing rows while track and control remain visible. A known circuit's path is still an illustration, not measured geography or vehicle location.
- Final three cache-disabled local loads: FCP **644 / 160 / 156 ms**; app-ready marker **373 / 262 / 250 ms**; **793,305 decoded JavaScript bytes** each, below the 900,000-byte budget. Compared with the preceding review's 783,625 bytes, compact monitoring adds approximately 9.7 kB decoded JavaScript. The app-ready marker is not standardized TTI or proof of completed human tasks. Feed availability changed between builds; do not attribute all timing differences to layout changes.
- Separate actual API observation at **2026-12-08 05:26:38 UTC**: timing `empty`, no session, zero rows; race control Idle with zero messages; schedule `fallback`, telemetry/weather/radio/race intelligence `empty`, activity `cached`, fantasy `simulated`. Earlier local responses in this pass had cached Yas Marina rows; the final response demonstrates fluctuating availability, not a functioning live race feed. This upstream reliability limitation remains a blocker for dependable live monitoring. Historical/synthetic fixture passes do not resolve it.

Artifacts: [complete production report](acceptance/compact-review.json), [cold-load trace](acceptance/performance-compact-review.json), [focused desktop monitor](acceptance/compact-review-desktop-monitor.png), [supported illustration contract fixture](acceptance/compact-review-supported-illustration.png), [mobile focused monitor](acceptance/compact-review-mobile-monitor.png), and [actual unmocked empty-state screen](acceptance/compact-review-actual-monitor.png).

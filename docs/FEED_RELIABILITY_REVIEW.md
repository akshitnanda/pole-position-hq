# Feed reliability review

## Before / after

Before, an HTTP 200 containing empty feeds could replace a useful race desk. Browser snapshots existed, but a query result took precedence over them, initial server data could overwrite them, and refreshes were not consistently persisted. A returning user could therefore lose usable evidence without an HTTP error.

After, the dashboard can retain a complete usable checkpoint in the server Data Cache and this browser's IndexedDB. An empty, less complete, older, or malformed response no longer automatically destroys the current race read. A recovery panel identifies the retained capture time, exposes source receipts and provides available driver/briefing routes. A complete recovery response replaces the checkpoint normally.

## Acceptance

The primary user is an F1 follower returning during a provider outage. They must be able to:

1. Read previously obtained timing/driver evidence, with its original race, year, capture time and source receipts intact.
2. Understand that it is a checkpoint, not live evidence; inspect the limitations and continue to driver exploration or saved briefings where available.
3. Check for updates and recover to a complete newer response, without silently combining two races or restoring historical flags as current race control.

A first visitor with no usable server or browser checkpoint receives actual available records and an explicit limited-coverage state. No fixture race or invented telemetry is shipped as a production fallback.

## Ranked findings and implementation

| Impact | Concrete evidence | Resolution |
| --- | --- | --- |
| High | RTK replaced its data on every successful HTTP response, including empty feed aggregates. | Validate response structure and compare primary evidence before replacement. Retain a whole earlier checkpoint when race timing/driver evidence regresses, its assembly is older, or its race is older. HTTP errors retain RTK's prior data. |
| High | `query.data ?? offlineData ?? initialData` hid restored IndexedDB data behind a poorer query result. Initial data was also saved unconditionally. | Reconcile initial, queried and stored data through the same policy. Load the stored checkpoint into the real query cache. Storage failure is optional, not fatal. |
| High | Snapshot persistence happened at initial cache entry creation, not after every refresh. | Persist fulfilled, reconciled refreshes; reject empty/expired records and prevent a weaker checkpoint from evicting stronger retained evidence. Keep up to three records. |
| High | A successful empty aggregate could be cached by the API itself. Separate provider caches also obscured whether primary race feeds had failed. | Dynamic `GET /api/dashboard` uses `Cache-Control: no-store`. Primary JSON/GraphQL/fantasy fetches are uncached; a validated whole race checkpoint uses Next's Data Cache, revalidating every 120 seconds. Provider scope and season are part of its key. Existing editorial text caches remain independent. |
| High | Multiple 8-second provider attempts across sequential collection phases could outlast the browser's 45-second timeout. | All collection fetches share a 24-second request budget through request-scoped AsyncLocalStorage. Later phases see an already-aborted signal; expired budgets stop retry windows. This bounds cooperative network waits, not arbitrary CPU work. |
| High | Replaying a retained payload could revive an old red/yellow flag or live transport state. | Clone the whole retained payload, keep capture/source timestamps unchanged, downgrade live source labels to cached, reset transport to offline, and clear historical race-control events/countdowns. No field-by-field race blending. |
| Medium | RTK merge passes Immer proxies; the first integration test caught `structuredClone` failing on them. | Copy JSON dashboard payloads through JSON serialization when retaining them; exercise the real reducer/middleware in tests. |
| Medium | Empty radio data was described as proof that F1 released no clips, and a fixed-year coverage assertion lacked evidence. | Say clips could not be loaded, with coverage or availability as possible explanations. No substitute audio is generated. |
| Medium | Retained dates without a year could make a previous-year race ambiguous. Source receipt jumps could land behind mobile tabs. | Include the year in preserved capture/race dates and offset receipt navigation below sticky tabs. |

## Policy and tradeoffs

Browser recovery accepts structurally valid snapshots from the same calendar season, captured within 90 days, with useful timing or driver identities. Future-dated, expired and wrong-season local checkpoints are ignored. The policy prefers actual standings over fallback identities and session-matched timing over identities alone. Supplementary outages remain unavailable in an otherwise usable new response. A partial current response may therefore leave the complete earlier race visible; its original date and retention explanation remain prominent.

The server only caches a checkpoint with session-matched timing. It can serve that checkpoint while revalidation runs or fails. A failed revalidation intentionally throws inside the cache callback so Next retains the earlier value; Next may log this expected revalidation failure. On a cold cache, the actual partial response is returned once rather than fetching a second time or substituting test data. "Check for feed updates" checks the available response; it does not bypass the server's two-minute revalidation policy.

This preserves previously obtained evidence; it does not repair the upstream provider or independently validate sporting facts. Browser storage is optional and quota/privacy restrictions may prevent persistence. Server cache persistence depends on the configured hosting cache handler. No deployment, hosted outage test or field-performance claim is implied by this local validation.

## Browser outage and recovery checks

`npm run test:reliability` uses isolated Chrome at 1440×900 desktop dark and 390×844 mobile light. The historical 4 November snapshot and a fixed 5 November browser clock are explicit fixtures. Variants exercise cold empty data, empty HTTP 200, malformed payloads, HTTP 503, real IndexedDB persistence and reload, offline/online transitions, and a complete new recovery session. Storage variants deny access, throw quota errors, inject a corrupt record, and inject an expired prior-season record.

The closing run passed all these journeys with no captured browser runtime errors and no axe findings in the retained desktop/mobile states. Screenshots were inspected separately for the retention explanation, original dates, usable timing and mobile actions. Automated success does not establish human understanding or screen-reader usability.

## Server cache lifecycle check

`npm run test:server-checkpoint` copies the production build to an isolated generated directory, starts a real Next server on port 3014 and points it to a local synthetic raw-provider server. Neither the normal app's cache nor a user browser session receives this synthetic data.

The test obtains two synthetic timing rows, advances only the child process's wall/performance clocks past the 120-second cache TTL, switches providers to HTTP 503, verifies that real failing provider calls occur, and restarts the Next process. The same two rows and original capture time survive expiry, failed revalidation and restart. This passed with 13 provider requests during seeding and 11 observed outage requests. The accelerated clocks test cache behavior; they are not performance measurements or a hosted deployment test.

## Core journey regressions

The full acceptance suite uses separate fresh contexts for contract cases, plus an explicit historical browser clock so current server captures cannot make a test fixture appear to be a newer production response. Tests remain representative of source boundaries rather than disabling the retention policy. Clock-controlled interaction reports deliberately omit paint/transfer metrics; the independent performance script uses a real clock.

`npm run check` passed **63 tests**, lint, TypeScript and the production build. Regression checks cover the four established widths, timing/track/Studio selection, comparisons, full-sheet access, saved briefs and exports, source receipt access, missing sessions/drivers/circuits, populated control scrolling, denied WebGL, failed refresh and on-demand engineering loading.

The closing four-width run passed with no captured runtime errors, page overflow or axe findings in the tested states. The separate, unmocked API response served a server checkpoint assembled at **2026-12-08 06:09:15 UTC**, with 20 cached timing rows and 22 driver records. That response's race is explicitly **7 December 2025 at Yas Marina**, not live 2026 timing. The separately captured page retained a **6 December 2026** race checkpoint, as its visible header shows. The page screenshot and later API read are not an atomic observation of the same payload; do not attribute the API's 2025 rows to the screenshot. Coverage continues to fluctuate, while dated evidence remains useful and distinguishable. Schedule/weather remain unavailable and fantasy remains simulated. These are observations of the application, not independent verification of sporting results.

## Performance

The final real-clock production profile records FCP **664 / 184 / 60 ms**, app-ready marker **690 / 378 / 572 ms**, and **798,837 decoded initial JavaScript bytes** per context. All three pass the 900,000-byte budget. This adds about 5.5 kB decoded JavaScript over the compact-layout pass. These are three unthrottled local contexts sharing a browser process; feed payloads and host conditions vary, so these values are not field guarantees or a causal timing improvement claim.

## Remaining acceptance

Human task-completion studies, screen-reader testing, hosted cache persistence across real deployments/regions, and deployed/throttled performance remain outstanding. A complete first-time outage with no previously usable checkpoint still has no authentic race data to display. It stays explicit rather than presenting fabricated evidence.

Evidence: [outage/reload/recovery report](acceptance/feed-reliability.json), [real server cache lifecycle](acceptance/server-checkpoint.json), [four-width regression and actual response](acceptance/reliability-regression.json), [real-clock performance](acceptance/performance-reliability.json), [desktop retained view](acceptance/reliability-desktop-retained.png), [mobile retained view](acceptance/reliability-mobile-retained.png), and [separately rendered unmocked checkpoint](acceptance/reliability-actual-monitor.png).

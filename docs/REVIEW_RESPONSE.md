# Race desk review response — 7 December 2026

The supplied review is a set of hypotheses, not evidence of observed failures. This pass checks the current `agent/cockpit-briefing-library` checkout. It preserves the existing race desk, driver studio, comparison and saved-briefing scope.

## Ranked findings and response

| Impact | Evidence from the checkout | Implementation / decision |
| --- | --- | --- |
| High | The opening headline was “The race, in perspective.”; its description did not identify comparisons or saved briefings. Metadata described a “premium command center” and a fantasy sandbox. | Concrete opening purpose: “Read the race. Follow your driver.” Describe timing, comparisons and source-linked briefings consistently in page and sharing metadata. |
| High | `DashboardLoading` contained only translucent skeletons, with no readable product identity or loading state. | Server-renderable name, purpose and status text, with compact source-context and timing placeholders. No animated loading dependency or fabricated progress. The production static route does not exercise a prolonged streaming fallback; that loading-state duration remains unverified. |
| High | Race control and radio were always expanded below the schedule; reaching the track required traversing both. Screenshot review also found excessive gaps above timing. | Native, keyboard-operable feed disclosure, collapsed initially; reduce workspace spacing. Direct timing/evidence anchors transfer keyboard focus. Full timing table remains available rather than silently hiding positions. |
| Medium | Existing global shortcuts already switch workspaces, cycle drivers and toggle playback, but their behavior is largely undiscoverable. Modified arrow/space combinations were not consistently guarded. | Reading guide documents the existing controls and scope. All global shortcuts now ignore modifier keys and prevented events, in addition to ignoring interactive targets. |
| Medium | Existing source receipts and replay labels require interpretation; “stint” and “sector” are unexplained. | Opt-in native disclosure explains terms, source status, session boundaries, driver dossier comparisons and the saved-brief lifetime. It explicitly says scrubbing samples does not reconstruct the historical timing table. |
| Medium | README names `polehq.vercel.app`; metadata's fallback named a different host. | Align fallback with the documented URL. This is not a claim that the review branch is deployed there. The public page could not be retrieved through the web inspection tool in this pass. |

## Review claims that need qualification

- Driver comparisons already exist in the frozen dossier, defaulting to an available teammate. Adding a second comparison engine inside timing rows would duplicate behavior; row selection and the Studio route now have explicit guidance.
- Keyboard controls and track scrubbing already exist. A synchronized whole-field race replay does **not** follow from a telemetry sample cursor. It requires session-indexed historical timing frames and event evidence; do not invent intermediate positions or safety-car events.
- The present Race Desk does not render the Studio's driver collection. The reported duplicate roster cannot be assumed to describe this checkout's Race Desk. Studio intentionally provides a searchable collection.
- An idle or unavailable feed must remain identifiable. Automatically loading another race without an explicit session transition would break evidence boundaries. No simulated messages were added to make empty feeds look active.
- A countdown must use a validated future schedule and the viewer's current clock, with cancellation, elapsed-event and stale-snapshot handling. This pass retains explicit schedule dates; it does not add a misleading countdown against a historical fixture.
- CSV telemetry export, direct radio clip sharing, strategy filters, pinned rivals and event-indexed replay are still unimplemented proposals. Any future export needs units, driver/session identity, source status and timestamps. Audio sharing also needs verified playable upstream URLs.
- Accounts, email capture, SMS alerts, discussion and betting tools are outside this focused race-reading task. A conversion modal would interrupt the core journey before demonstrating its value.
- A `.vercel.app` hostname alone does not prove a free pricing tier. Domain procurement is a separate decision.

## Before / after critique

Before: editorial but vague copy, an anonymous waiting state, invisible keyboard affordances and long secondary-feed stacking. After: explicit purpose and source caveats, a readable waiting state, optional learning support and direct routes to timing and evidence. The design remains restrained; this pass improves comprehension and navigation rather than claiming a complete visual rebrand.

## Evidence and limits

### Current API response check

The local production `/api/dashboard` response assembled at 2026-12-08 00:09:16 UTC reports 22 cached Yas Marina timing entries for the 6 December session. Schedule and weather are `empty`; telemetry, activity, race intelligence and radio are `cached`; fantasy is `simulated`. This is a check of the application's actual response, not an independent verification of upstream sporting facts. Missing schedule evidence is a concrete blocker for a truthful next-session countdown in this response. The November historical fixture below is deliberately separate.

### Responsive journeys and cold-load checks

Repeatable commands: `npm run check`, `ACCEPTANCE_PHASE=reading-review ACCEPTANCE_MODE=production npm run test:acceptance`, and `npm run test:performance` against a local production server. In PowerShell set environment variables with `$env:NAME='value'`.

The acceptance harness uses a historical 4 November fixture after an explicit dashboard refresh, plus a controlled 1 January stale/empty snapshot, denied WebGL and a 503 refresh failure. These are deterministic local checks, not verification of today's upstream race data. It captures desktop dark (1440×900), mobile light (390×844), and tablet light (768×1024), plus a short failure viewport. New checks cover native disclosures, expanded-state axe analysis, workspace hotkeys and anchor focus/scroll transfer. Existing comparisons, library/export, static-artwork cleanup and deferred engineering checks remain in the suite.

Final performance sample: FCP **1540 / 120 / 128 ms**; app-ready marker **1602 / 982 / 844 ms**; decoded startup JavaScript **783,625 bytes** in each context, below the 900,000-byte budget. The first sample's document ended at 113 ms and CSS at 159 ms; its later FCP cannot be attributed to upstream feed waiting or stylesheet transfer alone. Record browser rendering/scheduling and script work separately before further optimization.

The profiler now records document completion, DOM milestones, CSS response timing and individual long-task intervals. It waits for an actual FCP entry rather than permitting a missing entry to appear as zero. Long-task observation can therefore extend beyond the former two-frame endpoint; do not make a precise historical long-task improvement claim from these runs. Three cache-disabled contexts share a browser process and host; these results do not establish field performance or a causal speedup over older hardware/load conditions.

Human task completion, screen-reader testing, throttled/deployed cold loads, low-end GPU performance, and a real delayed streaming-fallback journey remain outstanding. Build success alone is not visual acceptance.

Final result: **55 regression tests passed**, final lint and production build (including TypeScript) passed. The repeated production acceptance suite passed at all three widths, with no captured runtime errors, page overflow or axe findings in the tested Race Desk, Studio, expanded guide and expanded feed states. Modifier-key handling and native anchor focus/scroll checks passed. Controlled failure fixtures and deferred engineering loading passed. Automated accessibility findings are not screen-reader or human-usability evidence.

Screenshots were visually inspected for desktop timing density, mobile opening content and expanded guide readability. The opening desktop now shows two timing rows at 1440×900; mobile still prioritizes the source-context strip and provides a direct timing link. A complete compact multi-view race layout remains a future design decision.

Evidence: [production interaction report](acceptance/reading-review.json), [cold-load trace](acceptance/performance-reading-review.json), [desktop opening](acceptance/reading-review-desktop-race.png), [mobile opening](acceptance/reading-review-mobile-race.png), [mobile guide](acceptance/reading-review-mobile-guide.png), and [expanded secondary feeds](acceptance/reading-review-desktop-feeds.png).

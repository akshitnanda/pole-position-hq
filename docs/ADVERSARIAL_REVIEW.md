# Product review: race desk and driver studio

## Pass 1 — first-use and layout objections

| Finding | Severity | Change |
| --- | --- | --- |
| Race timing sits below a large decorative reveal. | High | Race Desk is the default Live view, with timing first. Driver Studio is an explicit alternate view; Season retains the reveal. |
| Saved Briefs only changes workspace and leaves the library closed. | High | The shortcut opens the library, scrolls to it and focuses search, or its summary when empty. |
| Sidebar has fixed viewport height without overflow behavior. | Medium | The rail scrolls on short windows and keeps its bottom section from shrinking. |
| Reveal typography follows viewport width inside a narrower content column. | Medium | Container-based typography and layout respond to the actual card width. |
| Small reveal controls and footer text compete on narrow screens. | Medium | Controls have 44px targets and the caption wraps within a bounded column. |

## Pass 2 — regression and failure objections

- A consumed library-open instruction could reopen the library on a later workspace visit. The instruction is acknowledged and cleared after opening.
- 3D setup could throw after allocating its renderer but before registering cleanup. Partial scenes now release geometry, materials and the renderer on failure.
- Driver Studio should not obscure a live-source claim. The existing source-context strip remains visible in both views, and the car stays labeled as an illustration.
- Driver Studio should not impose continuous rendering on the default race view. The scene only mounts when the studio or Season view is visible.

## Evidence and outstanding acceptance

Pass 3 adds a searchable driver collection so Studio supports browsing beyond its dropdown. Card selection returns focus and scroll position to the selected reveal. A separate dossier defect was corrected: a missing timing row no longer suppresses strategy from the same session. These interaction and responsive changes still require visual acceptance below.

Existing regression tests cover evidence scoping, frozen comparisons, transport failure, refresh preservation and exports. Run `npm run check` for tests, lint, TypeScript and production build.

Visual and interaction acceptance remains pending. The previous computer-use session stopped at its browser-URL verification check, so this review does not claim screenshot or interaction verification. Required checks: 390px, 768px and desktop widths; 600px-high desktop rail; long driver names; repeated Saved Briefs navigation; Studio switching; keyboard focus after library navigation; static artwork fallback.

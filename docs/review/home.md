# Home at desktop and phone widths

Compared [the signed-out homepage](https://fal.ai/) alongside the production build at 1440 × 900 and 390 × 844. The local comparison starts at [#home](https://imagine-art.github.io/OpenFal/#home) so the first-run model picker does not hide the page. The reference was measured without accepting cookies or signing in. Blocked external pictures and scroll-triggered content can leave empty spaces in a full-page capture. The checks below compare the sections and controls that were available. OpenFal uses its own copy, variable Inter, studio artwork and logo.

[Desktop capture](home-1440.jpg) · [Phone capture](home-390.jpg)

| Section | Reference top at 1440 | Local top at 1440 | Reference top at 390 | Local top at 390 |
|---|---:|---:|---:|---:|
| Hero | 0 | 0 | 0 | 0 |
| Integration strip | 800 | 800 | 700 | 700 |
| Product choices | 988 | 988 | 870 | 870 |
| Model discovery | 1899 | 1899 | 1685 | 1685 |
| Benefits | 2939 | 2940 | 2707 | 2707 |
| Enterprise | 4144 | 4145 | 4232 | 4233 |
| Studio examples | 5404 | 5405 | 5392 | 5393 |
| Directory | 6662 | 6663 | 6889 | 6890 |

## What changed

- The navigation now has a 44-pixel phone target and returns keyboard focus on Escape. The heading moved from 303 to 298 pixels on desktop and from 226 to 216 pixels on the phone. The measured reference locations were 298 and 215.
- Phone product choices overlapped on narrow widths. The three choices now share a line and respond to arrow keys, Home and End. The main action spans the phone panel. Both the reference and OpenFal place that action at 1540 pixels on a 390-pixel screen.
- Four oversized phone cards pushed the enterprise section down to 5010 pixels. Reduced artwork height, smaller gaps and a single-column layout bring it to 4233. The directory follows all three examples and the final action panel.
- The model carousel loops using [Embla](https://github.com/davidjerleke/embla-carousel). Its six categories, previous and next controls, model links and the request-copy action under **Advanced** work in the production build. Covers use [local studio artwork](../studio-art.md). No provider call is required.
- Account and sales actions correspond to model setup, the local dashboard, documentation and self-hosted enterprise options. The browser studio has no sales account or tracking consent dialog. Its footer links to project resources, labs and media tools.

Run `npm run build && npx playwright test landing.spec.js home-sections.spec.js` for geometry, color, keyboard, navigation, model categories, offline covers, carousel movement, clipboard and Back. Set `SCREEN_REVIEW=1` for fresh local captures.

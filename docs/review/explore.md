# Explore on desktop and phone

Reviewed [the signed-out catalog](https://fal.ai/explore) alongside the production build on December 29, 2026. The screenshots here show OpenFal. Reference media was blocked during the comparison. This checks structure, geometry, links and actions, without depending on someone's account or reusing their sample images.

| Region | At 1440 px | At 390 px |
| --- | --- | --- |
| Promotion and navigation | 32 + 48 px. Added pricing, enterprise and a separate resources menu. | 56 + 48 px. Menus fold into the top-right control. |
| Featured model | 480 px. Eight slide buttons change both destination links. | 400 px. Smaller buttons have 40 px tall touch targets. |
| Search | 1376 × 62 at (32, 584) | 358 × 50 at (16, 520) |
| First horizontal row | First tile at (34, 815), 325 × 351 | First tile at (18, 733), 283 × 327 |
| Model labs | Between recent releases and video, 96 px badges | A swipeable row with previous and next controls |
| End of the page | Reference height 16,867 px, OpenFal 16,902 px | Reference height 17,179 px, OpenFal 17,244 px |

The old layout wrapped every group, then repeated the starting catalog. All 32 groups now occupy a single row each. The lab list uses the same carousel module. Arrows, keyboard focus and dragging work independently per row. Local and API shortcuts collapse into one section, which opens on search or on Change model in the playground. The first shelf offers a desktop count selector. Search opens the full directory on Enter.

Our own artwork, initials, text and tags change some line breaks. The header uses the local dashboard and setup action in the account positions. The final links go to OpenFal's tools, documentation and support. We do not offer a hosted account or sell inference.

The data is a snapshot. Cards outside the active index link to the provider for an availability check and cannot start a job. The three image generation collections share a list verified across ten pages each. A collection preview is a slice of its own list. Trending and recent releases use their featured order first, then the local index. A provider listing is separate from a successful paid run.

[Desktop](explore-1440.jpg) · [Phone](explore-390.jpg) · [Lit](https://github.com/lit/lit) · [Embla](https://github.com/davidjerleke/embla-carousel) · [Lucide](https://github.com/lucide-icons/lucide)

Run `npm run build` and `npx playwright test tests/explore.spec.js tests/directory.spec.js tests/playground.spec.js` to check the navigation, step through the rows, copy model IDs, open search results, choose a provider and return to the editor.

# Opening a model

The public model pages were compared side by side against OpenFal at 1440 × 900 and 390 × 844. Click the two sizes for the OpenFal captures. The cards use local illustrations. They are labelled so you can distinguish them from generation results.

| Public page | OpenFal | Review and changes |
| --- | --- | --- |
| [Schnell](https://fal.ai/models/fal-ai/flux/schnell) | [1440](schnell-1440.jpg) · [390](schnell-390.jpg) | Adjusted the desktop input width to 448 px and placed the result at x = 484. Replaced the phone's mutually exclusive Input and Result tabs with a preview and expandable sheet. The sheet starts at y = 556. |
| [Kontext](https://fal.ai/models/fal-ai/flux-pro/kontext) | [1440](kontext-1440.jpg) · [390](kontext-390.jpg) | Kept the prompt first and added the prompt handoff to Sandbox beside the actions. Expanding the phone controls exposes file, library, URL, JSON and model settings. No borrowed reference image is loaded. |
| [Wan image to video](https://fal.ai/models/fal-ai/wan/v2.2-5b/image-to-video) | [1440](wan-1440.jpg) · [390](wan-390.jpg) | Moved the image input first and surfaced the January 4, 2027 hosted retirement before the tabs, with a route to alternatives. This does not affect the independent local Wan workflow. |
| [API](https://fal.ai/models/fal-ai/flux/schnell/api) | [1440](api-1440.jpg) · [390](api-390.jpg) | Restored a dated rate near the title and in Pricing. Desktop has the section rail and code panel. Phone keeps the section menu, language picker and copy actions in reach. The agent link retains the model. |
| [Examples](https://fal.ai/models/fal-ai/flux/schnell/examples) | [1440](examples-1440.jpg) · [390](examples-390.jpg) | Replaced a single JSON block with 11 original prompt cards, five per row on desktop and one on mobile. Inspect JSON, copy, or bring a draft into the Playground. No job starts from the card. |
| [MCP](https://fal.ai/models/fal-ai/flux/schnell/mcp) | [1440](mcp-1440.jpg) · [390](mcp-390.jpg) | Replaced a generic link with a centered connection panel. Switch clients, copy the setup instructions, inspect the manual address and try a model search. Includes OpenFal's own local server. |

## Verification

During the review, opening tabs quickly hit a catalog rate limit. The adapter now shares an in-flight request and remembers up to 32 successful schemas for five minutes in this tab. For temporary network failures, rate limits and service errors, the three forms above can load field names, types and constraints recorded from the [public models API](https://fal.ai/docs/platform-apis/v1/models) on December 29, 2026. The app labels saved fields. Denied, missing and retired responses remain errors. The saved data contains no external example prompts or sample files.

The dated prices are reference values from the linked public model pages. Use Estimate cost for a current quote before running. The setup steps use the [provider's client documentation](https://fal.ai/docs/documentation/setting-up/mcp). You control provider authorization. These checks did not sign in, submit paid jobs or compare an invoice.

Run `node --test tests/schema-resilience.unit.mjs`, then `npm run build` and `npx playwright test model-surface.spec.js directory.spec.js generators.spec.js`. The browser tests serve the saved field layouts locally, attach real image bytes, round-trip the JSON, verify pricing and the notice, test all nine client panels, transfer the prompt and assert no POST or other external call. Set `SURFACE_CAPTURE=1` to update the OpenFal screenshots.

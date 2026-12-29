# Image generator review

Compared the [public page](https://fal.ai/ai-image-generator) with [OpenFal](https://imagine-art.github.io/OpenFal/#tools/ai-image-generator) side by side in Chrome at [1440 × 900](ai-image-generator-1440.jpg) and [390 × 844](ai-image-generator-390.jpg). The linked images show only the OpenFal build. Third-party artwork was blocked when inspecting the public layout.

| Element | Public and local desktop | Public and local phone |
| --- | --- | --- |
| Heading top | 312 px | 281 px |
| Prompt box | x 57, y 842, 558 × 130 | x 33, y 634, 324 × 130 |
| Generate button | x 57, y 1276, 558 × 52 | x 33, y 1068, 324 × 52 |
| First guide section, public → local | 1476 → 1479 px | 1668 → 1674 px |
| API examples, public → local | 12158 → 12139 px | 13487 → 13448 px |
| Related tools, public → local | 16334 → 16334 px | 16872 → 16859 px |

The original local heading had a large blue second line. The revised page uses a compact subtitle and a single-line phone title. The three aspect choices now occupy one row above a full-width action. The former empty result box now holds ten illustrated prompts, arrow controls, desktop selectors and a prompt transfer button. The gallery moves under the editor on a phone. The actual output replaces it when generation succeeds.

The short help block now covers four editing techniques, three steps, ten prompt cards, a model comparison, six use cases, JavaScript and Python examples, two endpoint cards, fourteen answers, model links and fifteen related tools. Adding a photo switches the linked operation to the edit endpoint. The code samples use the existing OpenFal API formatter and a placeholder image URL. They never copy a private upload into the guide.

OpenFal keeps its own branding, local and notebook choices, price check and provider confirmation. Example actions put the prompt into the editor or copy it locally. The contact area exports a private project brief, with a separate support link. It has no sales backend. Different copy, privacy controls and local assets account for the remaining wrapping differences. Total document heights were 20,246 and 22,821 px compared with 20,223 and 22,775 px.

## Verification

Run `npm run build && npx playwright test tools-layout.spec.js generators.spec.js`. The tests check responsive field and section positions, gallery navigation, upload and removal, guide links, clipboard, private export, browser rendering, Assets and notebook handoff. Provider requests use intercepted test responses. The browser landscape uses the procedural renderer. This review makes no claim of a live provider or model run.

The [Lit](https://github.com/lit/lit) templates and [Embla](https://github.com/davidjerleke/embla-carousel) slider use dependencies already shipped with the app. The editor continues to use the existing OpenFal operation adapter and catalog. [Playwright](https://github.com/microsoft/playwright) covers the browser actions.


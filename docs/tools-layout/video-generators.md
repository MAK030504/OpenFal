# Video generator review

Open the editor links to try the controls. The screenshots show OpenFal in Chrome at desktop (1440 × 900) and phone (390 × 844) sizes. I compared both widths with the public pages side by side. The reference captures stayed local with outside artwork blocked.

| Public page | OpenFal | Desktop and phone |
| --- | --- | --- |
| [FLUX 3 Max](https://fal.ai/flux-video) | [Editor](https://imagine-art.github.io/OpenFal/#tools/flux-video) | [1440](flux-video-1440.jpg) · [390](flux-video-390.jpg) |
| [MiniMax H3 Max](https://fal.ai/minimax-h3-max) | [Editor](https://imagine-art.github.io/OpenFal/#tools/minimax-h3-max) | [1440](minimax-h3-max-1440.jpg) · [390](minimax-h3-max-390.jpg) |
| [Grok Imagine](https://fal.ai/grok-imagine-free) | [Editor](https://imagine-art.github.io/OpenFal/#tools/grok-imagine-free) | [1440](grok-imagine-free-1440.jpg) · [390](grok-imagine-free-390.jpg) |
| [Seedance 2.0](https://fal.ai/seedance-2.0-free) | [Editor](https://imagine-art.github.io/OpenFal/#tools/seedance-2.0-free) | [1440](seedance-2-0-free-1440.jpg) · [390](seedance-2-0-free-390.jpg) |
| [Seedance 2.5](https://fal.ai/seedance-2.5-free) | [Editor](https://imagine-art.github.io/OpenFal/#tools/seedance-2.5-free) | [1440](seedance-2-5-free-1440.jpg) · [390](seedance-2-5-free-390.jpg) |
| [AI Video Generator](https://fal.ai/tools/ai-video-generator) | [Editor](https://imagine-art.github.io/OpenFal/#tools/ai-video-generator) | [1440](ai-video-generator-1440.jpg) · [390](ai-video-generator-390.jpg) |
| [Text to Video](https://fal.ai/tools/text-to-video) | [Editor](https://imagine-art.github.io/OpenFal/#tools/text-to-video) | [1440](text-to-video-1440.jpg) · [390](text-to-video-390.jpg) |
| [UGC Video Generator](https://fal.ai/tools/ugc) | [Editor](https://imagine-art.github.io/OpenFal/#tools/ugc) | [1440](ugc-1440.jpg) · [390](ugc-390.jpg) |

## Screen measurements

All entries are in CSS pixels from the top of the document. Arrows show the public position followed by the local one. A single value means both matched.

| Tool | Prompt, desktop | Prompt, phone | First guide, desktop | First guide, phone |
| --- | ---: | ---: | ---: | ---: |
| FLUX 3 Max | 281 | 382 | 1122 → 1122 | 994 → 993 |
| MiniMax H3 Max | 281 | 382 | 1122 → 1122 | 994 → 993 |
| Grok Imagine | 281 | 346 | 1115 → 1115 | 870 → 869 |
| Seedance 2.0 | 348 | 394 | 1153 → 1153 | 906 → 905 |
| Seedance 2.5 | 348 | 370 | 1153 → 1153 | 882 → 881 |
| AI Video Generator | 602 → 601 | 392 | 1399 → 1400 | 830 → 828 |
| Text to Video | 627 → 626 | 450 | 1424 → 1425 | 888 → 886 |
| UGC Video Generator | 995 | 821 | 1172 → 1179 | 1029 → 1039 |

The five named generators now have a centered prompt, aspect choices or an opening frame, an action and a player. Open **Model options and cost estimate** under the player to switch to the local engine, get a quote, open a notebook or review a hosted draft. Only Grok requires a starting picture. The two general editors have a compact prompt, a six-model selector and a review button. The button and selector wrap under the prompt on phones. A [three-second OpenFal story](../real-runs/story.json) illustrates playback. Its label identifies the actual source. Each guide has editable shot ideas, API examples and answers specific to the page.

On the UGC page, swipe or use the arrow keys to select one of ten vertical cards. Press Tab in the empty prompt to insert the selected script. The center card has a preview button that renders a three-second silent caption clip in the browser. A left and right card stay in view on both screens. Attach a photo and choose the arrow button to open the hosted draft. The draft uses [Muse Video 2](https://fal.ai/models/meta/muse-video-2/reference-to-video/api) or [Seedance 2.5](https://fal.ai/models/bytedance/seedance-2.5/us/reference-to-video/api).

**Prepare clip** puts the illustration and its title into the local caption editor. FLUX and MiniMax also let you inspect two local clips and compare the elapsed times you supply. Budget estimates use the price you enter. Read the provider quote before paying. Local examples, cost controls and private project brief downloads occupy the places used for product films, advertising, benchmarks and sales forms on the public pages. These choices and text wrapping change lower section heights. Neither width requires horizontal page scrolling.

## Reproduce the checks

Run `npm run build && npx playwright test tools-layout.spec.js generators.spec.js wan.spec.js narration.spec.js`. The checks measure the prompt, action, guide position and page width and exercise navigation, sample prompts, reference changes, local previews and downloads. They verify the UGC draft fields for each provider with intercepted schemas. Wan setup, cancellation and paid calls use test responses. These checks do not confirm a completed Wan or hosted render.

[Lit](https://github.com/lit/lit) renders the guides using the existing OpenFal model catalog and Playground. [Embla](https://github.com/davidjerleke/embla-carousel) handles motion and touch gestures. The player uses native browser controls and [Lucide](https://github.com/lucide-icons/lucide) icons. The existing clip editor uses [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) and [webm-muxer](https://github.com/Vanilagy/webm-muxer). [Playwright](https://github.com/microsoft/playwright) runs the browser checks.

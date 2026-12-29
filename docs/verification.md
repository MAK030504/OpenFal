# OpenFal screen and behavior checks

## 29 December 2026

The [static gallery](local-screen-check.md) retains 67 of the 127 routes and filter states captured at two widths. The 29 December refresh used [28fec9e](https://github.com/imagine-art/OpenFal/actions/runs/52461053852) with outside requests blocked. The catalog and examples use local artwork. The browser blocked six attempts to load live fields. All six detail views displayed the bundled definitions. The first pass expected visible desktop tabs on phones. After checking the collapsed menu and active tab, we captured those six routes and ten pages with example video players again. The corrected checks passed at both widths. The [image](tools-layout/ai-image-generator.md), [model-specific image](tools-layout/image-models.md), [video](tools-layout/video-generators.md) and [photo editor](review/photo-editors.md) reviews show the updated tools. See [creator workflows](creator-workflows.md) for setup and data retention.

The focused Chrome run passed 41 cases covering generators, responsive layout, video handoffs, narration, exports and Wan controls. Seven generator and Wan unit tests also passed. The [Pages workflow](https://github.com/imagine-art/OpenFal/actions/workflows/pages.yml) reports the full suite by commit. An [earlier run](https://github.com/imagine-art/OpenFal/actions/runs/52458169770) reported three failures in audio selection, speech handoff on phones and the desktop MiniMax image layout. All three passed [after the repair](https://github.com/imagine-art/OpenFal/actions/runs/52459253425).

To repeat the focused checks with the project dependencies installed, run these commands from the repository root.

```sh
npm run build
node --test tests/generator.unit.mjs tests/wan.unit.mjs
npx playwright test tools-layout.spec.js generators.spec.js narration.spec.js wan.spec.js tools.spec.js \
  --grep-invert 'Browser AI runs|upscaler sample|local resizing|Learn and Changelog'
```

The filter limits the mixed tools suite to its four video tests. The full browser suite runs without a filter.

| Area | Verified | Limit |
|---|---|---|
| [Model selection](https://imagine-art.github.io/OpenFal/#setup) | Checked the local server, automatic pairing, recommendation, invalid token response, explicit consent, progress and selected image model. | Browser tests simulate downloads and provider calls. Separate [native image checks](real-runs/README.md#a-full-size-image-on-apple-silicon) used the installed model. |
| [Z-Image Turbo](real-runs/zimage.json) | An M4 Pro with 24 GB of shared memory generated a [768 × 768 PNG](real-runs/zimage.png) from the Playground in 71.08 seconds. The download matched the ComfyUI output byte for byte. | The eight-step run used installed weights. Timing excludes installation. |
| [Image Extender](real-runs/README.md#extending-the-teapot) | The local Z-Image edit took 51.75 seconds. Both margins changed in the [1152 × 768 result](real-runs/extended.png). All 589,824 center pixels matched the original. | The model used a 512 × 336 mask and reference. The generated margins can be softer and straight lines can bend at a join. |
| [Kokoro](real-runs/speech.json) | The Heart voice produced a [4.585-second WAV](real-runs/speech.wav) at 24 kHz in 7.4 seconds. The audio editor also opened the shorter built-in example. | Two earlier q8f16 attempts returned invalid samples. The verified run used the Q8 model with full-precision arithmetic. |
| [Browser workflows](real-runs/README.md#small-browser-models) | Mini Pixel Art returned a [16 × 16 sprite](real-runs/sprite.png). The saved badge project reopened and produced a [512 × 512 PNG](real-runs/workflow.png). A [narrated picture](real-runs/story.json) combined a miniature illustration with Kokoro in a [three-second MP4](real-runs/story.mp4). | The browser encodes the narrated picture. It uses a still illustration. |
| [3D](https://fal.ai/models/fal-ai/trellis) | Local Depth Anything V2 Small generated a 518 × 350 depth map. Exported and reopened a GLB containing 27,648 triangles. | Relative depth creates a relief of the visible side. Full object generation requires a separate model. |
| [Home](https://fal.ai/) and [directory](https://fal.ai/tools) | At desktop and phone widths, the first heading started 303 and 217 px down on home and 258 and 208 px down in Tools. Checked wrapping at 320 px. All 16 tools open their own routes. | Matching heading positions do not certify an entire page. OpenFal uses its own artwork, copy and onboarding. |
| [Generator shortcuts](creator-workflows.md#choose-a-generator) | Nine tools, 18 published text and reference schemas and three ratio requests per schema. All 54 local input checks passed. Two reference operations defer output size to the provider. | Schema checks do not predict billing, service availability or the generated output. The paid flow used intercepted requests. |
| [API](https://fal.ai/models/fal-ai/flux/schnell/api) | Checked the first request, queue code, language changes, section navigation, phone menu and JSON download. | Live pricing requires the paired runner and a provider account. The snippets were inspected without running paid requests. |
| [Wan 2.1](../scripts/prove-wan.mjs) | The launcher inspection reached **Check this computer** on `#tools/ai-video-generator` and offered the 4.5 GB compact model. Tests covered approval, progress, stopping and resuming with simulated responses. | At inspection the model was absent. A native Wan render and the complete local short film remain unverified. |
| [Video tools](creator-workflows.md#make-a-video) | Chrome encoded and loaded a two-scene, four-second 1280 × 720 MP4 and a two-second 720 × 1280 WebM with a photo. The local ComfyUI inventory showed the installed nodes and all four missing weights at 390 and 1440 pixels for zero, one and two frames. | Mock responses covered LTX job status, completed output, rejection, and the missing-weight safeguard. No live LTX model render. |
| [Image Upscaler](https://fal.ai/tools/image-upscaler) | Real inference from the browser UI with one 256 × 164 test image. ONNX returned 768 × 492. The paired local ComfyUI on Apple MPS loaded Real-ESRGAN and returned 512 × 328. A direct portrait check returned 288 × 360 from 144 × 180. | The browser model processes luminance tiles. The local model enlarges RGB. These runs do not test text-to-image diffusion. |
| [Model](https://fal.ai/models/fal-ai/flux/schnell) | Overview, inputs and outputs, related model handoff, result focus and accurate queued result schema. | The initial media is a labeled catalog thumbnail. Paid delivery and pricing responses were simulated. |
| [Sandbox](https://fal.ai/sandbox) | Model directory and Playground handoffs, seed changes, saved comparisons, export, deletion, fal estimate and independent paid confirmation. | The API test intercepted queue and cost responses. Hosted model coverage varies by schema. |
| [Alpine postcard](https://imagine-art.github.io/OpenFal/#workflows/postcard) | A 390 px touch session in Chrome used the local paired runner on Apple Silicon. One Real-ESRGAN request returned a 1536 × 1024 still. The browser encoded a six-second [landscape](examples/postcard-wide.jpg) MP4. Changing the shape and running changes reused five nodes and returned a [portrait](examples/postcard-tall.jpg) clip without another GPU request. | Landscape Studio draws a procedural image. Only the 2× enhancement runs on the GPU. |
| [Video workflows](creator-workflows.md#build-a-video-workflow) | Encoded a six-second 1280 × 720 MP4, switched to a four-second 720 × 1280 WebM and reused three upstream nodes. Rewired a phone step, switched orientation and replayed all five cached nodes. Checked three default endpoints against published input schemas. | Hosted execution and missing weights used intercepted responses. No provider charges or LTX rendering. |
| Workflows | Two output formats from one branch, import validation, editing a result and reuse of a simulated paid step when only its downstream grade changed. | Local graph format. No signed-in comparison. |
| Compute | Real ComfyUI on Apple Silicon completed a 128 × 96 PNG test in 0.26 seconds through the browser and runner. The direct CLI check also passed. | The fixed graph used built-in image nodes. The separate Z-Image run above measures diffusion. |
| Colab | Exported an empty-output notebook with the chosen model, safely quoted prompt and starting-frame flag. At 390 and 1440 pixels a fresh request used Z-Image. The notebook rejected a low-memory device in an offline check. [Return tests](colab/README.md) covered a damaged clip, saved images, frame capture and byte-for-byte MP4 recovery after reload. | The interactive Colab GPU session and its model output remain unverified. |
| [MCP](https://fal.ai/mcp) | Local and hosted client panels, configuration download and clipboard at three widths. Desktop hero ends at 656 px and the next heading starts at 725 px. The reference measured 656 and 724 px. A real stdio SDK client queried the index and could not access jobs without credentials. | The public page uses different labels and connectors. External accounts were not connected. |

The [operator guide](operator.md) adds the 16 console routes and their screenshots. The console tests check navigation at two widths, persistent assets, editor, local endpoints, agent projects, dataset ZIPs, spending settings and a simulated FLUX training submission. The public signed-out review below covers the original routes.

## 28 December baseline

The following observations describe the earlier build. Its 14 views are separate from the refreshed gallery. The browser review used Chrome at 1440 × 980 and resized each OpenFal page to 390 × 844. At the smaller width the document measured 390 CSS pixels on all 14 views. Screenshots were inspected for placement, colors, navigation and clipping. This was a visual comparison with public pages, without a pixel-difference score or signed-in reference access.

| Reference or OpenFal route | Observed coverage | Remaining differences |
|---|---|---|
| [Home](https://fal.ai/) · `#home` | Olive hero, cyan heading at left, floating navigation, lime action, artwork, lower brand band. | Original illustration, OpenFal wordmark and copy. Local connection replaces account and enterprise actions. |
| [Explore](https://fal.ai/explore) · `#explore` | Lavender strip, white navigation, full-width 480px feature at desktop, slides, search, task shortcuts, four cards per row. | Featured endpoints and local cards differ. Provider thumbnails depend on network access. |
| [Model](https://fal.ai/models/fal-ai/flux/schnell) · `#detail/fal-ai%2Fflux%2Fschnell` | Live public schema loaded. Endpoint header, metadata, four tabs, separate input and output columns, additional controls, reset, run, preview and JSON. | Provider key flow, defaults, output height and specialized inputs differ. No live paid result. |
| [API](https://fal.ai/models/fal-ai/flux/schnell/api), Examples and MCP | Separate views with code formats, schema, example arguments and setup links. | Simplified reference and examples. MCP setup leads to the provider. |
| [Sandbox](https://fal.ai/sandbox) · `#sandbox` | [Two-width comparison](sandbox/README.md), per-model controls, local endpoints, prompt reuse and an offline ZIP gallery. | Runs are sequential on shared hardware. There is no hosted credit quota. Estimates depend on the provider. |
| `#playground`, `#playground/comfyui`, `#playground/fal`, `#playground/replicate`, `#playground/imagineart` | Browser rendering, local checkpoint controls and three image provider forms. | Independent local tools with different inputs from hosted endpoints. |
| `#history`, `#jobs` | [Searchable pictures, saved queue IDs, progress, retry, confirmed cancellation and original downloads](history/README.md). The local SDK test recovers the same CPU result after reload. | The provider dashboard requires sign-in. Hosted cancellation and expiry use intercepted responses. |

Run `npm test` for browser checks, `node --test tests/*.unit.mjs` for module checks and `npm test --prefix runtime` for service tests. The tests include local pairing and SDK queue requests. Browser tests use fixtures for provider requests and checkpoint downloads. The catalog and schema checks cannot establish compatibility across all endpoints. Paid generation, enterprise administration, cloud deployment, training and collaboration remain unverified. See the [screen inventory](screen-map.md) for additional targets.

The home title started at y=302.58 on a 1440 × 920 viewport and y=217.06 on a 390 × 920 viewport. The measured reference starts were 302.61 and 216.81. This measures one heading. Artwork, wording, logos, button actions and the content below the hero differ. The mobile model prompt field was 2 px below the public view. All seven routes below had no document-level horizontal overflow. The hosted workflow editor requires sign-in, so the local graph uses the controls documented in the product plan.

## Local desktop and mobile captures

These links show the refreshed 29 December captures for the seven routes measured above. Widths are in CSS pixels. The earlier measurements apply to the 28 December build.

| Surface | Desktop | Mobile |
|---|---|---|
| home | [1440](screens/preview/home-1440.jpg) | [390](screens/preview/home-390.jpg) |
| explore | [1440](screens/preview/explore-1440.jpg) | [390](screens/preview/explore-390.jpg) |
| detail | [1440](screens/preview/detail-fal-ai-2Fflux-2Fschnell-1440.jpg) | [390](screens/preview/detail-fal-ai-2Fflux-2Fschnell-390.jpg) |
| workflows | [1440](screens/preview/workflows-1440.jpg) | [390](screens/preview/workflows-390.jpg) |
| sandbox | [1440](screens/preview/sandbox-1440.jpg) | [390](screens/preview/sandbox-390.jpg) |
| history | [1440](screens/preview/history-1440.jpg) | [390](screens/preview/history-390.jpg) |
| jobs | [1440](screens/preview/jobs-1440.jpg) | [390](screens/preview/jobs-390.jpg) |

## Public pages and lower homepage

The [full route capture table](local-screen-check.md) includes the following additions. The desktop homepage section boundaries in CSS pixels measured 800, 988, 1899, 2940, 4145, 5405 and 6631. The corresponding signed-out reference values were 800, 988, 1899, 2939, 4144, 5404 and 6631. The local version uses its own imagery, wordmark, examples, security descriptions and project links.

| Route | Interaction | Remaining difference |
|---|---|---|
| #infrastructure | Follow the serverless overview into local deployments or the real queue. | The chart groups OpenFal catalog records by task. It does not report live usage across a cloud GPU fleet. |
| #rates | Change hours or output units to recalculate totals. Use the pricing tool for a provider estimate. | The local figures are a dated selection of [public prices](https://fal.ai/pricing). Actual charges depend on provider settings. |
| #enterprise-hub | Select a use case and follow it into the relevant tool. | Team accounts, enterprise contracts and provider support are external. |
| #worlds | Select an example, drop a panorama, rotate with the keyboard or mouse, adjust the camera, save a view in Assets or download PNG. | The viewer uses [Three.js](https://github.com/mrdoob/three.js) 0.188.0 with a software fallback. It maps an image onto a sphere. Model-based 3D generation requires a separate provider. |

[Public router](../web/src/public-router.js) loads the page modules on demand. Supply an override with contract 1, version and a loader that resolves to a mount function. A mount function receives the host and route and can return a cleanup callback. The router releases WebGL resources on departure and ignores an import that resolves after navigation.

## Directory, browser tools and queue

The 28 December review covered 102 routes and filter states, including every bundled lab and collection. That build passed 20 Playwright checks, 7 module tests and 25 runner tests. See the [desktop and mobile gallery](local-screen-check.md) for the expanded set.

| Reference | Local route | Checked behavior and limits |
| --- | --- | --- |
| [Explore](https://fal.ai/explore) and [model labs](https://fal.ai/explore/labs) | `#explore`, `#models/lab=all` | Eight featured links, 32 curated sections, four or eight cards per section, 22 lab filters and local quick starts. The first eight public links per section are a point-in-time selection. Six missing endpoint IDs link to the provider for an availability check. |
| [Search](https://fal.ai/explore/search) | `#models` | Search bar and shortcuts above a capability sidebar, grid/list toggle and result controls. 16 public API pages yielded 1,502 active IDs. The registry classified 1,356 as inference and 49 as training. Another 97 had no kind. Search ordering follows the snapshot. The refreshed catalog uses [locally bundled artwork](studio-art.md) for both online and offline searches. Inactive entries are excluded. |
| [Image playground](https://fal.ai/models/fal-ai/flux-pro/kontext) | `#detail/fal-ai%2Fflux-pro%2Fkontext` | Chrome checked the live schema. A fixture checked single and multiple file fields, switching between form and JSON, retaining drafts across tabs, declining a request, editing output and recovering it after reload. Test images stayed local or went to an intercepted request. |
| [Tools](https://fal.ai/tools) | `#tools` | Four photo editors, nine model-specific generators and three general video editors. The [video review](tools-layout/video-generators.md) covers the eight video pages, a local caption preview and both UGC reference fields. Hosted drafts and estimates require review before submission. |
| [Background removal](https://fal.ai/tools/background-remover) | `#tools/background-remover` | Chrome ran MediaPipe on the portrait and [U²-Net on four pictures](real-runs/subjects/verified.json). The masks included both transparent and opaque pixels. Check hair and fine edges before saving. |
| [Upscaling](https://fal.ai/tools/image-upscaler), [extension](https://fal.ai/tools/image-extender) and [resizing](https://fal.ai/tools/resize-image) | `#tools/image-upscaler`, `#tools/image-extender`, `#tools/resize-image` | Verified a 2× resize, 1,080 × 1,080 extension, 650 × 480 crop, PNG download and save to Assets. Pica resamples pixels. The browser extender fills borders with blur, a color or transparency. **Generate on my computer** uses a paired model and a mask. The [recorded local edit](real-runs/extended.json) used Z-Image Turbo. |
| [Queue API](https://fal.ai/docs/documentation/model-apis/inference/queue) | `#deployments`, `#local` | An isolated runner accepted a request through the installed fal SDK, rendered a local CPU image and returned the request ID, revision, logs and PNG. Tests covered wrong endpoint, paused deployment, cancellation, missing credentials and blocked outbound SDK endpoints. [Usage and limits](operator.md#queue-http-interface). |

The initial hardware probe offered SDXL Base. The [current chooser](../web/src/model-choice.js) limits automatic recommendations to Apache-2.0 Z-Image Turbo. SDXL and Stable Diffusion 1.5 downloads remain manual choices with their own license review.

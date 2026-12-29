# Photo tools at 1,440 and 390 pixels

29 December 2026 · Chrome · Signed out

Compared each public page with OpenFal side by side at both widths. The measurements use the main page at the top of the document before uploading a file, with questions closed. External pictures and motion were suppressed for the reference captures. Their spaces, computed sizes and controls were still visible. The screenshots below contain only OpenFal. The pictures are our original studio examples or the existing licensed portrait. The comparison covers sections and controls. It does not assert the same artwork, typeface, model quality, or account benefits.

| Public page | Local evidence | Original gaps and corrections | Reference / local full height at 1,440 and 390 |
| --- | --- | --- | --- |
| [Upscaler](https://fal.ai/tools/image-upscaler) | [Wide](image-upscaler-1440.jpg) · [Phone](image-upscaler-390.jpg) | A generic settings card displaced the upload area. The sample is a movable, keyboard-accessible before and after comparison. Additional comparisons use the real 3× model. Blue tips, developer area, seven answers and related tools now follow it. | 10,568 / 10,569 · 11,970 / 11,970 |
| [Cutout](https://fal.ai/tools/background-remover) | [Wide](background-remover-1440.jpg) · [Phone](background-remover-390.jpg) | A portrait-only preview lacked the animated cutout and product examples. The current page has a play and pause control, a transparent PNG from each of four runs, purple backgrounds and seven questions. It honors reduced motion. | 10,568 / 10,569 · 12,090 / 12,091 |
| [Extender](https://fal.ai/tools/image-extender) | [Wide](image-extender-1440.jpg) · [Phone](image-extender-390.jpg) | Added a pink guide with four draggable comparisons, different orientations, ten answers and original images usable from each example. The sample shows a local blur. Generative fill needs a local model. | 10,734 / 10,734 · 12,255 / 12,258 |
| [Resizer](https://fal.ai/tools/resize-image) | [Wide](resize-image-1440.jpg) · [Phone](resize-image-390.jpg) | The numeric crop was missing drag, zoom, several sizes, quality and file type controls. Added Cropper.js, file size readout, return to the same framing, four framed samples, nine answers and a lime guide. | 10,817 / 10,817 · 12,173 / 12,174 |

The upload control and sample switch order on phones. The earlier generic card list, repeated questions and unrelated blue banner have been replaced by four example rows, three steps, four tips, an automation panel, a tool-specific FAQ and 15 related destinations. Example rows alternate on wide screens and put the picture first on phones. In the local build, the top of each main section and the footer were within three CSS pixels of the reference. Small text wraps differently with the browser's serif fallback. The developer panel uses OpenFal workflows and a model detail link. A download can run without sign-in. Choosing the local or hosted engine remains explicit.

## Checks

After installing the app and runner dependencies, run the following in OpenFal.

```sh
npm run build
SCREEN_REVIEW=1 npx playwright test tests/photo-pages.spec.js
npx playwright test tests/framing.spec.js tests/local-expansion.spec.js tests/subject-edit.spec.js tests/tools.spec.js tests/tool-directory.spec.js
node --test tests/subjects.unit.mjs
```

The [page test](../../tests/photo-pages.spec.js) checks the hero, the position of each section, colors, image decoding, keyboard interaction, sample loading, navigation and overflow. The [crop test](../../tests/framing.spec.js) checks drag and zoom, the downloaded bytes of JPEG and WebP files, and editing after download. [Image expansion](../../tests/local-expansion.spec.js) tests a simulated full-frame paint to ensure the center stays intact. The [cutout results](../real-runs/subjects/verified.json) came from a real local model with outside network access blocked.

[Cropper.js](https://github.com/fengyuanchen/cropperjs) handles movement and touch. [img-comparison-slider](https://github.com/sneas/img-comparison-slider) handles comparison gestures. The editors use the existing [Pica](https://github.com/nodeca/pica) and [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) adapters. The same image functions are callable by Workflows.

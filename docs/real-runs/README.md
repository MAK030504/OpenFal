# Local model runs

Chrome opened the local launcher on an ephemeral loopback port. An isolated browser profile blocked outbound connections, including the worker. The test opened the tool from model selection, typed a prompt, pressed Run and saved the native download. Timing includes the click, worker startup and generation until Download was available. See [the script](../../scripts/prove-local.mjs).

| Model | Native download | Desktop | Phone | Record |
|---|---|---|---|---|
| Mini Pixel Art L-P1 | [16 × 16 PNG](sprite.png) | [1440 px](sprite.jpg) | [390 px](sprite-390.jpg) | [Prompt, time and SHA-256](sprite.json) |
| Pixel badge | [512 × 512 PNG](workflow.png) | [1440 px](workflow.jpg) | [390 px](workflow-390.jpg) | [Workflow run](workflow.json) |

The sprite uses [AnticPan's sampler](https://github.com/AnticPan/mini-pixel-art/tree/b0ba29f8994082ab1af89351bcce9f2d86919269) with [MIT weights](https://huggingface.co/AnticPan/mini-pixel-art), [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) and a loader adapted from [massless](https://github.com/ChuckGPTX/massless). The browser enlarges only the preview. The PNG is the direct output of the 16-step model and palette decoder.

To validate the saved result, run `node scripts/check-generation.mjs sprite`. To regenerate, install both packages from the lockfiles and build the app, then place the pinned model.onnx from l-p1, palette.bin and vocab.json under models/mini-pixel-art in your ComfyUI directory. Run `node scripts/prove-local.mjs sprite`. This separate offline test requires Chrome. Normal browser use fetches the verified assets on demand.

The [Pixel badge](https://imagine-art.github.io/OpenFal/#workflows/sprite) test saved a project named Golden crown, left the editor, reloaded it and reopened the saved project by name. All five steps ran without cached outputs. Mini Pixel Art generated the image, then the editor applied warm colors and scaled it to 512 pixels with nearest-neighbor sampling. Use `node scripts/prove-local.mjs workflow` to repeat that test with the same model files.

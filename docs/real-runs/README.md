# Local model runs

Chrome opened the packaged launcher on an ephemeral loopback port. An isolated browser profile blocked outbound connections, including the worker. The test opened the tool from model selection, typed a prompt, pressed Run and saved the native download. Timing includes the click, worker startup and generation until Download was available. See [the script](../../scripts/prove-local.mjs).

| Model | Native download | Desktop | Phone | Record |
|---|---|---|---|---|
| Mini Pixel Art L-P1 | [16 × 16 PNG](sprite.png) | [1440 px](sprite.jpg) | [390 px](sprite-390.jpg) | [Prompt, time and SHA-256](sprite.json) |

The sprite uses [AnticPan's sampler](https://github.com/AnticPan/mini-pixel-art/tree/b0ba29f8994082ab1af89351bcce9f2d86919269) with [MIT weights](https://huggingface.co/AnticPan/mini-pixel-art), [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) and a loader adapted from [massless](https://github.com/ChuckGPTX/massless). The browser enlarges only the preview. The PNG is the direct output of the 16-step model and palette decoder.

To validate the saved result, run `node scripts/check-generation.mjs sprite`. To regenerate, install both packages from the lockfiles and build the app, then place the pinned model.onnx from l-p1, palette.bin and vocab.json under models/mini-pixel-art in your ComfyUI directory. Run `node scripts/prove-local.mjs sprite`. This separate offline test requires Chrome. Normal browser use fetches the verified assets on demand.

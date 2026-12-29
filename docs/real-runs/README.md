# Local model runs

Chrome opened the local launcher on an ephemeral loopback port. An isolated browser profile blocked outbound connections, including the worker. The test opened the tool from model selection, typed a prompt, pressed Run and saved the native download. Timing includes the click, worker startup and generation until Download was available. See [the script](../../scripts/prove-local.mjs).

| Model | Native download | Desktop | Phone | Record |
|---|---|---|---|---|
| Z-Image Turbo | [768 × 768 PNG](zimage.png) | [1440 px](zimage.jpg) | [390 px](zimage-390.jpg) | [Prompt, time and SHA-256](zimage.json) |
| Mini Pixel Art L-P1 | [16 × 16 PNG](sprite.png) | [1440 px](sprite.jpg) | [390 px](sprite-390.jpg) | [Prompt, time and SHA-256](sprite.json) |
| Pixel badge | [512 × 512 PNG](workflow.png) | [1440 px](workflow.jpg) | [390 px](workflow-390.jpg) | [Workflow run](workflow.json) |
| Kokoro 82M | [24 kHz WAV](speech.wav) | [1440 px](speech.jpg) | [390 px](speech-390.jpg) | [Speech run](speech.json) |

## A full-size image on Apple silicon

An M4 Pro with 24 GB of shared memory ran [Z-Image Turbo](https://huggingface.co/Comfy-Org/Z-Image-Turbo) through the local app and ComfyUI. From the chooser we opened the Playground, chose square and full detail, typed the prompt and pressed Run. It took **71.08 seconds** from the click to the download becoming available. That excludes installation. The 768 × 768 latent went through eight sampling steps. The downloaded PNG matched the original ComfyUI file byte for byte.

Verify the saved picture with `node scripts/check-generation.mjs zimage`. With the [verified pack](../../runtime/workflows/z-image.files.json) already installed, an idle ComfyUI and Chrome, `node scripts/prove-local.mjs zimage` starts a new generation from the app and replaces this record.

## Extending the teapot

[Open Image Extender](https://imagine-art.github.io/OpenFal/#tools/image-extender) and upload the [square original](zimage.png). Set the output to 1152 × 768, select **Generate on my computer** under **Fill**, describe the background and press **Apply**.

[![Extended teapot and the edit controls](extended.jpg)](extended.png)

The [downloaded PNG](extended.png) took **51.75 seconds** from Apply to Download on the same Mac. [Prompt, sizes and hashes](extended.json) accompany the result. Z-Image Turbo filled the margins using a 512 × 336 reference and mask. OpenFal then blended the new edges at output size. The 768 × 768 center matches the original, down to each of its 589,824 pixels. Details in the extension can look softer, and straight lines such as the window frame can change direction.

Run `node scripts/prove-extension.mjs` to check the hashes, dimensions, source pixels, joins and filled margins. With the local runner dependencies, built app, Chrome and a running ComfyUI with Z-Image installed, add `--capture` to generate another version from the editor and replace the saved result.

## Small browser models

The sprite uses [AnticPan's sampler](https://github.com/AnticPan/mini-pixel-art/tree/b0ba29f8994082ab1af89351bcce9f2d86919269) with [MIT weights](https://huggingface.co/AnticPan/mini-pixel-art), [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) and a loader adapted from [massless](https://github.com/ChuckGPTX/massless). The browser enlarges only the preview. The PNG is the direct output of the 16-step model and palette decoder.

To validate the saved result, run `node scripts/check-generation.mjs sprite`. To regenerate, install both packages from the lockfiles and build the app, then place the pinned model.onnx from l-p1, palette.bin and vocab.json under models/mini-pixel-art in your ComfyUI directory. Run `node scripts/prove-local.mjs sprite`. This separate offline test requires Chrome. Normal browser use fetches the verified assets on demand.

The [Pixel badge](https://imagine-art.github.io/OpenFal/#workflows/sprite) test saved a project named Golden crown, left the editor, reloaded it and reopened the saved project by name. All five steps ran without cached outputs. Mini Pixel Art generated the image, then the editor applied warm colors and scaled it to 512 pixels with nearest-neighbor sampling. Use `node scripts/prove-local.mjs workflow` to repeat that test with the same model files.

[Speech](https://imagine-art.github.io/OpenFal/#speech) used the Heart voice. The 92.4 MB Q8 model produced 4.585 seconds of speech in 7.4 seconds. The smaller q8f16 model produced invalid samples twice on this sentence, so the browser uses the [quantized ONNX model](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231/onnx) with full-precision arithmetic. It verifies bytes before running and rejects silent or nonfinite results. The normal browser path loads the model, a selected voice and a pronunciation dictionary on demand. For a local-only proof, put model_quantized.onnx, af_heart.bin and cmudict.dict from the [pinned list](../../web/src/on-device/files.ts) under models/kokoro in ComfyUI and run `node scripts/prove-local.mjs speech`.

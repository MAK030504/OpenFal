# Static build screen check

29 December 2026 · 127 routes and screen states · [Public comparison inventory](public-screen-inventory.md) · [Screen map](screen-map.md)

Chrome loaded the production build from a project subdirectory on a loopback server. The images show the first viewport at the listed CSS widths. The check flags empty pages, uncaught JavaScript exceptions and horizontal document overflow. It uses an empty browser profile without pairing or provider accounts. Empty, permission and setup states are expected. The captures do not verify all interactions, paid services, account-only screens or visual equivalence.

## Search the screenshots

Open [guide.html](screens/guide.html) from a local checkout. Search by route and use the arrow keys to switch screens. **Copy route** gives you the fragment to append to a studio URL. The guide reads its images from this folder and works offline.

The Pages workflow also includes the guide under `screen-guide/`, with a button to open each route. To prepare a site manually, build the production app first and then run `node docs/build-screen-guide.mjs --site` from the repository root. After changing the screenshot table, run `node docs/build-screen-guide.mjs` to refresh the route list.

## Workflow checks and limits

107 checks passed across 50 browser cases, 20 module tests and 37 runner tests. Chrome exported playable MP4 and WebM clips. The connected LTX inventory check found four missing files. A simulated ComfyUI service exercised the video submission and return path. Chrome ran the ONNX upscaler in the browser and the Real-ESRGAN model through local ComfyUI on a Mac. Paid calls and diffusion checkpoint installations used fixtures. [See evidence and remaining differences](verification.md).

### Hardware recommendation

The production build connected to the shared image runner at `127.0.0.1:8789` in Chrome. One status check on an Apple Silicon Mac with 24 GB of unified memory returned SDXL Base, a 1024 px target and batch size 1. The test confirmed that the pairing token stayed out of local storage and session storage. It made no install or generation request. The [phone example](screens/model-picker.png) uses a sample status response with illustrative free disk space.

## Repeat the screen check

Build the production files in `dist` as described in the [README](../README.md). The [screen checker](check-screens.mjs) reads the table below, serves the build beneath a local project path and saves new captures in a temporary directory. It leaves the reviewed images unchanged. Use Node.js 22, Chrome and playwright-core. If playwright-core is missing, install it in a separate tools directory and set NODE_PATH to that directory’s node_modules. Run either command from this repository’s root.

```sh
node docs/check-screens.mjs
node docs/check-screens.mjs '#sandbox'
```

## Desktop and phone captures

| Route | Desktop | Mobile | Check |
|---|---|---|---|
| `#home` | [1440](screens/preview/home-1440.jpg) | [390](screens/preview/home-390.jpg) | Rendered |
| `#setup` | [1440](screens/preview/setup-1440.jpg) | [390](screens/preview/setup-390.jpg) | Rendered |
| `#setup/manual` | [1440](screens/preview/setup-manual-1440.jpg) | [390](screens/preview/setup-manual-390.jpg) | Rendered |
| `#speech` | [1440](screens/preview/speech-1440.jpg) | [390](screens/preview/speech-390.jpg) | Rendered |
| `#speech/british` | [1440](screens/preview/speech-british-1440.jpg) | [390](screens/preview/speech-british-390.jpg) | Rendered |
| `#audio` | [1440](screens/preview/audio-1440.jpg) | [390](screens/preview/audio-390.jpg) | Rendered |
| `#mesh` | [1440](screens/preview/mesh-1440.jpg) | [390](screens/preview/mesh-390.jpg) | Rendered |
| `#explore` | [1440](screens/preview/explore-1440.jpg) | [390](screens/preview/explore-390.jpg) | Rendered |
| `#tools` | [1440](screens/preview/tools-1440.jpg) | [390](screens/preview/tools-390.jpg) | Rendered |
| `#tools/background-remover` | [1440](screens/preview/tools-background-remover-1440.jpg) | [390](screens/preview/tools-background-remover-390.jpg) | Rendered |
| `#tools/image-upscaler` | [1440](screens/preview/tools-image-upscaler-1440.jpg) | [390](screens/preview/tools-image-upscaler-390.jpg) | Rendered |
| `#tools/image-extender` | [1440](screens/preview/tools-image-extender-1440.jpg) | [390](screens/preview/tools-image-extender-390.jpg) | Rendered |
| `#tools/resize-image` | [1440](screens/preview/tools-resize-image-1440.jpg) | [390](screens/preview/tools-resize-image-390.jpg) | Rendered |
| `#tools/ai-image-generator` | [1440](screens/preview/tools-ai-image-generator-1440.jpg) | [390](screens/preview/tools-ai-image-generator-390.jpg) | Rendered |
| `#tools/flux-video` | [1440](screens/preview/tools-flux-video-1440.jpg) | [390](screens/preview/tools-flux-video-390.jpg) | Rendered |
| `#tools/grok-imagine-free` | [1440](screens/preview/tools-grok-imagine-free-1440.jpg) | [390](screens/preview/tools-grok-imagine-free-390.jpg) | Rendered |
| `#tools/minimax-h3-max` | [1440](screens/preview/tools-minimax-h3-max-1440.jpg) | [390](screens/preview/tools-minimax-h3-max-390.jpg) | Rendered |
| `#tools/minimax-h3-image` | [1440](screens/preview/tools-minimax-h3-image-1440.jpg) | [390](screens/preview/tools-minimax-h3-image-390.jpg) | Rendered |
| `#tools/kling-image-4` | [1440](screens/preview/tools-kling-image-4-1440.jpg) | [390](screens/preview/tools-kling-image-4-390.jpg) | Rendered |
| `#tools/mai-image-2.7` | [1440](screens/preview/tools-mai-image-2-7-1440.jpg) | [390](screens/preview/tools-mai-image-2-7-390.jpg) | Rendered |
| `#tools/seedance-2.0-free` | [1440](screens/preview/tools-seedance-2-0-free-1440.jpg) | [390](screens/preview/tools-seedance-2-0-free-390.jpg) | Rendered |
| `#tools/seedance-2.5-free` | [1440](screens/preview/tools-seedance-2-5-free-1440.jpg) | [390](screens/preview/tools-seedance-2-5-free-390.jpg) | Rendered |
| `#tools/ugc` | [1440](screens/preview/tools-ugc-1440.jpg) | [390](screens/preview/tools-ugc-390.jpg) | Rendered |
| `#tools/ai-video-generator` | [1440](screens/preview/tools-ai-video-generator-1440.jpg) | [390](screens/preview/tools-ai-video-generator-390.jpg) | Rendered |
| `#tools/text-to-video` | [1440](screens/preview/tools-text-to-video-1440.jpg) | [390](screens/preview/tools-text-to-video-390.jpg) | Rendered |
| `#models` | [1440](screens/preview/models-1440.jpg) | [390](screens/preview/models-390.jpg) | Rendered |
| `#models/view=list` | [1440](screens/preview/models-view-list-1440.jpg) | [390](screens/preview/models-view-list-390.jpg) | Rendered |
| `#models/lab=all` | [1440](screens/preview/models-lab-all-1440.jpg) | [390](screens/preview/models-lab-all-390.jpg) | Rendered |
| `#models/collection=new-and-noteworthy` | [1440](screens/preview/models-collection-new-and-noteworthy-1440.jpg) | [390](screens/preview/models-collection-new-and-noteworthy-390.jpg) | Rendered |
| `#models/collection=flux-3-max-by-fal` | [1440](screens/preview/models-collection-flux-3-max-by-fal-1440.jpg) | [390](screens/preview/models-collection-flux-3-max-by-fal-390.jpg) | Rendered |
| `#models/collection=h3-max-by-fal` | [1440](screens/preview/models-collection-h3-max-by-fal-1440.jpg) | [390](screens/preview/models-collection-h3-max-by-fal-390.jpg) | Rendered |
| `#models/collection=worlds` | [1440](screens/preview/models-collection-worlds-1440.jpg) | [390](screens/preview/models-collection-worlds-390.jpg) | Rendered |
| `#models/collection=seedance-2.5` | [1440](screens/preview/models-collection-seedance-2-5-1440.jpg) | [390](screens/preview/models-collection-seedance-2-5-390.jpg) | Rendered |
| `#models/collection=trending` | [1440](screens/preview/models-collection-trending-1440.jpg) | [390](screens/preview/models-collection-trending-390.jpg) | Rendered |
| `#models/collection=recently-added` | [1440](screens/preview/models-collection-recently-added-1440.jpg) | [390](screens/preview/models-collection-recently-added-390.jpg) | Rendered |
| `#models/collection=video` | [1440](screens/preview/models-collection-video-1440.jpg) | [390](screens/preview/models-collection-video-390.jpg) | Rendered |
| `#models/collection=image` | [1440](screens/preview/models-collection-image-1440.jpg) | [390](screens/preview/models-collection-image-390.jpg) | Rendered |
| `#models/collection=audio` | [1440](screens/preview/models-collection-audio-1440.jpg) | [390](screens/preview/models-collection-audio-390.jpg) | Rendered |
| `#models/collection=3d` | [1440](screens/preview/models-collection-3d-1440.jpg) | [390](screens/preview/models-collection-3d-390.jpg) | Rendered |
| `#models/collection=grok-imagine` | [1440](screens/preview/models-collection-grok-imagine-1440.jpg) | [390](screens/preview/models-collection-grok-imagine-390.jpg) | Rendered |
| `#models/collection=best-ai-image-generators` | [1440](screens/preview/models-collection-best-ai-image-generators-1440.jpg) | [390](screens/preview/models-collection-best-ai-image-generators-390.jpg) | Rendered |
| `#models/collection=best-image-editing-models` | [1440](screens/preview/models-collection-best-image-editing-models-1440.jpg) | [390](screens/preview/models-collection-best-image-editing-models-390.jpg) | Rendered |
| `#models/collection=best-of-open-source` | [1440](screens/preview/models-collection-best-of-open-source-1440.jpg) | [390](screens/preview/models-collection-best-of-open-source-390.jpg) | Rendered |
| `#models/collection=seedance-2.0` | [1440](screens/preview/models-collection-seedance-2-0-1440.jpg) | [390](screens/preview/models-collection-seedance-2-0-390.jpg) | Rendered |
| `#models/collection=text-to-speech-apis` | [1440](screens/preview/models-collection-text-to-speech-apis-1440.jpg) | [390](screens/preview/models-collection-text-to-speech-apis-390.jpg) | Rendered |
| `#models/collection=ai-image-generator-apis` | [1440](screens/preview/models-collection-ai-image-generator-apis-1440.jpg) | [390](screens/preview/models-collection-ai-image-generator-apis-390.jpg) | Rendered |
| `#models/collection=text-to-video-apis` | [1440](screens/preview/models-collection-text-to-video-apis-1440.jpg) | [390](screens/preview/models-collection-text-to-video-apis-390.jpg) | Rendered |
| `#models/collection=image-to-video-apis` | [1440](screens/preview/models-collection-image-to-video-apis-1440.jpg) | [390](screens/preview/models-collection-image-to-video-apis-390.jpg) | Rendered |
| `#models/collection=best-image-models` | [1440](screens/preview/models-collection-best-image-models-1440.jpg) | [390](screens/preview/models-collection-best-image-models-390.jpg) | Rendered |
| `#models/collection=background-remover-apis` | [1440](screens/preview/models-collection-background-remover-apis-1440.jpg) | [390](screens/preview/models-collection-background-remover-apis-390.jpg) | Rendered |
| `#models/collection=marquee-video-models` | [1440](screens/preview/models-collection-marquee-video-models-1440.jpg) | [390](screens/preview/models-collection-marquee-video-models-390.jpg) | Rendered |
| `#models/collection=best-avatar-models` | [1440](screens/preview/models-collection-best-avatar-models-1440.jpg) | [390](screens/preview/models-collection-best-avatar-models-390.jpg) | Rendered |
| `#models/collection=audio-models` | [1440](screens/preview/models-collection-audio-models-1440.jpg) | [390](screens/preview/models-collection-audio-models-390.jpg) | Rendered |
| `#models/collection=text-to-music-apis` | [1440](screens/preview/models-collection-text-to-music-apis-1440.jpg) | [390](screens/preview/models-collection-text-to-music-apis-390.jpg) | Rendered |
| `#models/collection=best-lora-trainers` | [1440](screens/preview/models-collection-best-lora-trainers-1440.jpg) | [390](screens/preview/models-collection-best-lora-trainers-390.jpg) | Rendered |
| `#models/collection=virtual-try-on-apis` | [1440](screens/preview/models-collection-virtual-try-on-apis-1440.jpg) | [390](screens/preview/models-collection-virtual-try-on-apis-390.jpg) | Rendered |
| `#models/collection=image-to-3d-model-apis` | [1440](screens/preview/models-collection-image-to-3d-model-apis-1440.jpg) | [390](screens/preview/models-collection-image-to-3d-model-apis-390.jpg) | Rendered |
| `#models/collection=text-to-3d-model-apis` | [1440](screens/preview/models-collection-text-to-3d-model-apis-1440.jpg) | [390](screens/preview/models-collection-text-to-3d-model-apis-390.jpg) | Rendered |
| `#models/collection=best-utility-models` | [1440](screens/preview/models-collection-best-utility-models-1440.jpg) | [390](screens/preview/models-collection-best-utility-models-390.jpg) | Rendered |
| `#models/collection=text-to-image-apis` | [1440](screens/preview/models-collection-text-to-image-apis-1440.jpg) | [390](screens/preview/models-collection-text-to-image-apis-390.jpg) | Rendered |
| `#models/lab=fal` | [1440](screens/preview/models-lab-fal-1440.jpg) | [390](screens/preview/models-lab-fal-390.jpg) | Rendered |
| `#models/lab=meta` | [1440](screens/preview/models-lab-meta-1440.jpg) | [390](screens/preview/models-lab-meta-390.jpg) | Rendered |
| `#models/lab=mirelo-ai` | [1440](screens/preview/models-lab-mirelo-ai-1440.jpg) | [390](screens/preview/models-lab-mirelo-ai-390.jpg) | Rendered |
| `#models/lab=kling` | [1440](screens/preview/models-lab-kling-1440.jpg) | [390](screens/preview/models-lab-kling-390.jpg) | Rendered |
| `#models/lab=minimax` | [1440](screens/preview/models-lab-minimax-1440.jpg) | [390](screens/preview/models-lab-minimax-390.jpg) | Rendered |
| `#models/lab=robbyant` | [1440](screens/preview/models-lab-robbyant-1440.jpg) | [390](screens/preview/models-lab-robbyant-390.jpg) | Rendered |
| `#models/lab=topaz-labs` | [1440](screens/preview/models-lab-topaz-labs-1440.jpg) | [390](screens/preview/models-lab-topaz-labs-390.jpg) | Rendered |
| `#models/lab=ltx` | [1440](screens/preview/models-lab-ltx-1440.jpg) | [390](screens/preview/models-lab-ltx-390.jpg) | Rendered |
| `#models/lab=xai` | [1440](screens/preview/models-lab-xai-1440.jpg) | [390](screens/preview/models-lab-xai-390.jpg) | Rendered |
| `#models/lab=openai` | [1440](screens/preview/models-lab-openai-1440.jpg) | [390](screens/preview/models-lab-openai-390.jpg) | Rendered |
| `#models/lab=krea` | [1440](screens/preview/models-lab-krea-1440.jpg) | [390](screens/preview/models-lab-krea-390.jpg) | Rendered |
| `#models/lab=elevenlabs` | [1440](screens/preview/models-lab-elevenlabs-1440.jpg) | [390](screens/preview/models-lab-elevenlabs-390.jpg) | Rendered |
| `#models/lab=bytedance` | [1440](screens/preview/models-lab-bytedance-1440.jpg) | [390](screens/preview/models-lab-bytedance-390.jpg) | Rendered |
| `#models/lab=alibaba` | [1440](screens/preview/models-lab-alibaba-1440.jpg) | [390](screens/preview/models-lab-alibaba-390.jpg) | Rendered |
| `#models/lab=google` | [1440](screens/preview/models-lab-google-1440.jpg) | [390](screens/preview/models-lab-google-390.jpg) | Rendered |
| `#models/lab=black-forest-labs` | [1440](screens/preview/models-lab-black-forest-labs-1440.jpg) | [390](screens/preview/models-lab-black-forest-labs-390.jpg) | Rendered |
| `#models/lab=bria-ai` | [1440](screens/preview/models-lab-bria-ai-1440.jpg) | [390](screens/preview/models-lab-bria-ai-390.jpg) | Rendered |
| `#models/lab=veed` | [1440](screens/preview/models-lab-veed-1440.jpg) | [390](screens/preview/models-lab-veed-390.jpg) | Rendered |
| `#models/lab=heygen` | [1440](screens/preview/models-lab-heygen-1440.jpg) | [390](screens/preview/models-lab-heygen-390.jpg) | Rendered |
| `#models/lab=luma-ai` | [1440](screens/preview/models-lab-luma-ai-1440.jpg) | [390](screens/preview/models-lab-luma-ai-390.jpg) | Rendered |
| `#models/lab=ideogram` | [1440](screens/preview/models-lab-ideogram-1440.jpg) | [390](screens/preview/models-lab-ideogram-390.jpg) | Rendered |
| `#models/lab=pixverse` | [1440](screens/preview/models-lab-pixverse-1440.jpg) | [390](screens/preview/models-lab-pixverse-390.jpg) | Rendered |
| `#workflows` | [1440](screens/preview/workflows-1440.jpg) | [390](screens/preview/workflows-390.jpg) | Rendered |
| `#workflows/clip` | [1440](screens/preview/workflows-clip-1440.jpg) | [390](screens/preview/workflows-clip-390.jpg) | Rendered |
| `#workflows/postcard` | [1440](screens/preview/workflows-postcard-1440.jpg) | [390](screens/preview/workflows-postcard-390.jpg) | Rendered |
| `#workflows/remix` | [1440](screens/preview/workflows-remix-1440.jpg) | [390](screens/preview/workflows-remix-390.jpg) | Rendered |
| `#workflows/localEdit` | [1440](screens/preview/workflows-localEdit-1440.jpg) | [390](screens/preview/workflows-localEdit-390.jpg) | Rendered |
| `#workflows/movie` | [1440](screens/preview/workflows-movie-1440.jpg) | [390](screens/preview/workflows-movie-390.jpg) | Rendered |
| `#workflows/ltx` | [1440](screens/preview/workflows-ltx-1440.jpg) | [390](screens/preview/workflows-ltx-390.jpg) | Rendered |
| `#sandbox` | [1440](screens/preview/sandbox-1440.jpg) | [390](screens/preview/sandbox-390.jpg) | Rendered |
| `#colab` | [1440](screens/preview/colab-1440.jpg) | [390](screens/preview/colab-390.jpg) | Rendered |
| `#history` | [1440](screens/preview/history-1440.jpg) | [390](screens/preview/history-390.jpg) | Rendered |
| `#jobs` | [1440](screens/preview/jobs-1440.jpg) | [390](screens/preview/jobs-390.jpg) | Rendered |
| `#playground/browser` | [1440](screens/preview/playground-browser-1440.jpg) | [390](screens/preview/playground-browser-390.jpg) | Rendered |
| `#playground/comfyui` | [1440](screens/preview/playground-comfyui-1440.jpg) | [390](screens/preview/playground-comfyui-390.jpg) | Rendered |
| `#playground/fal` | [1440](screens/preview/playground-fal-1440.jpg) | [390](screens/preview/playground-fal-390.jpg) | Rendered |
| `#playground/replicate` | [1440](screens/preview/playground-replicate-1440.jpg) | [390](screens/preview/playground-replicate-390.jpg) | Rendered |
| `#playground/imagineart` | [1440](screens/preview/playground-imagineart-1440.jpg) | [390](screens/preview/playground-imagineart-390.jpg) | Rendered |
| `#detail/fal-ai%2Fflux%2Fschnell` | [1440](screens/preview/detail-fal-ai-2Fflux-2Fschnell-1440.jpg) | [390](screens/preview/detail-fal-ai-2Fflux-2Fschnell-390.jpg) | Rendered |
| `#detail/fal-ai%2Fflux%2Fschnell/api` | [1440](screens/preview/detail-fal-ai-2Fflux-2Fschnell-api-1440.jpg) | [390](screens/preview/detail-fal-ai-2Fflux-2Fschnell-api-390.jpg) | Rendered |
| `#detail/fal-ai%2Fflux%2Fschnell/examples` | [1440](screens/preview/detail-fal-ai-2Fflux-2Fschnell-examples-1440.jpg) | [390](screens/preview/detail-fal-ai-2Fflux-2Fschnell-examples-390.jpg) | Rendered |
| `#detail/fal-ai%2Fflux%2Fschnell/mcp` | [1440](screens/preview/detail-fal-ai-2Fflux-2Fschnell-mcp-1440.jpg) | [390](screens/preview/detail-fal-ai-2Fflux-2Fschnell-mcp-390.jpg) | Rendered |
| `#detail/fal-ai%2Fflux-pro%2Fkontext` | [1440](screens/preview/detail-fal-ai-2Fflux-pro-2Fkontext-1440.jpg) | [390](screens/preview/detail-fal-ai-2Fflux-pro-2Fkontext-390.jpg) | Rendered |
| `#detail/fal-ai%2Fwan%2Fv2.2-5b%2Fimage-to-video` | [1440](screens/preview/detail-fal-ai-2Fwan-2Fv2-2-5b-2Fimage-to-video-1440.jpg) | [390](screens/preview/detail-fal-ai-2Fwan-2Fv2-2-5b-2Fimage-to-video-390.jpg) | Rendered |
| `#infrastructure` | [1440](screens/preview/infrastructure-1440.jpg) | [390](screens/preview/infrastructure-390.jpg) | Rendered |
| `#rates` | [1440](screens/preview/rates-1440.jpg) | [390](screens/preview/rates-390.jpg) | Rendered |
| `#enterprise-hub` | [1440](screens/preview/enterprise-hub-1440.jpg) | [390](screens/preview/enterprise-hub-390.jpg) | Rendered |
| `#connectors` | [1440](screens/preview/connectors-1440.jpg) | [390](screens/preview/connectors-390.jpg) | Rendered |
| `#worlds` | [1440](screens/preview/worlds-1440.jpg) | [390](screens/preview/worlds-390.jpg) | Rendered |
| `#dashboard` | [1440](screens/preview/dashboard-1440.jpg) | [390](screens/preview/dashboard-390.jpg) | Rendered |
| `#requests` | [1440](screens/preview/requests-1440.jpg) | [390](screens/preview/requests-390.jpg) | Rendered |
| `#assets` | [1440](screens/preview/assets-1440.jpg) | [390](screens/preview/assets-390.jpg) | Rendered |
| `#agent` | [1440](screens/preview/agent-1440.jpg) | [390](screens/preview/agent-390.jpg) | Rendered |
| `#editor` | [1440](screens/preview/editor-1440.jpg) | [390](screens/preview/editor-390.jpg) | Rendered |
| `#training` | [1440](screens/preview/training-1440.jpg) | [390](screens/preview/training-390.jpg) | Rendered |
| `#serverless` | [1440](screens/preview/serverless-1440.jpg) | [390](screens/preview/serverless-390.jpg) | Rendered |
| `#deployments` | [1440](screens/preview/deployments-1440.jpg) | [390](screens/preview/deployments-390.jpg) | Rendered |
| `#local` | [1440](screens/preview/local-1440.jpg) | [390](screens/preview/local-390.jpg) | Rendered |
| `#compute` | [1440](screens/preview/compute-1440.jpg) | [390](screens/preview/compute-390.jpg) | Rendered |
| `#usage` | [1440](screens/preview/usage-1440.jpg) | [390](screens/preview/usage-390.jpg) | Rendered |
| `#pricing` | [1440](screens/preview/pricing-1440.jpg) | [390](screens/preview/pricing-390.jpg) | Rendered |
| `#spending` | [1440](screens/preview/spending-1440.jpg) | [390](screens/preview/spending-390.jpg) | Rendered |
| `#keys` | [1440](screens/preview/keys-1440.jpg) | [390](screens/preview/keys-390.jpg) | Rendered |
| `#hooks` | [1440](screens/preview/hooks-1440.jpg) | [390](screens/preview/hooks-390.jpg) | Rendered |
| `#mcp` | [1440](screens/preview/mcp-1440.jpg) | [390](screens/preview/mcp-390.jpg) | Rendered |
| `#catalog-guide` | [1440](screens/preview/catalog-guide-1440.jpg) | [390](screens/preview/catalog-guide-390.jpg) | Rendered |
| `#release-notes` | [1440](screens/preview/release-notes-1440.jpg) | [390](screens/preview/release-notes-390.jpg) | Rendered |

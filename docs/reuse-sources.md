# OpenFal research sources

28 December 2026 · [Product and module decisions](reuse-research.md) · [Deployment and model fit](runtime-options.md) · [Screen evidence](screen-map.md)

This index contains **86 GitHub candidates** and **539 public reference links**. Start with the product decisions for the recommended combination. The tables include alternatives, comparators and exclusions. A source path establishes where to inspect a module. It does not certify compatibility, runtime performance, permission to use weights or exact parity.

[Jump to the HTTP operation checklist](#http-operation-checklist)

## GitHub candidates

Each path points to the default branch commit returned during research. The adjacent short hash identifies that snapshot. License labels start with GitHub metadata, with manual flags for exceptions. Open the linked terms before adopting anything. Check nested notices, model cards, datasets, UI assets, codecs and hosted dependencies separately. Preserve upstream notices and record local changes. Missing or ambiguous permissions stay out of the distribution pending review. A separate process alone does not resolve license obligations.

### Execution and storage

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [workingprototype/Fuobe](https://github.com/workingprototype/Fuobe) | [`workflows`](https://github.com/workingprototype/Fuobe/tree/bad7364c8a70495e61ce4323b824b45e78428db1/workflows) · bad7364c | [MIT](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/LICENSE) | Fuobe workflow packs and local or hosted engine selection |
| [Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI) | [`comfy_execution`](https://github.com/Comfy-Org/ComfyUI/tree/f0c5e28f8d8e083bff003c144175964b94e40eaf/comfy_execution) · f0c5e28f | [GPL-3.0](https://github.com/Comfy-Org/ComfyUI/blob/f0c5e28f8d8e083bff003c144175964b94e40eaf/LICENSE) | ComfyUI graph execution, review GPL distribution separately |
| [googlecolab/colabtools](https://github.com/googlecolab/colabtools) | [`notebooks`](https://github.com/googlecolab/colabtools/tree/b82964b68358d9e6304689cc3db59b5e035a88ad/notebooks) · b82964b6 | [Apache-2.0](https://github.com/googlecolab/colabtools/blob/b82964b68358d9e6304689cc3db59b5e035a88ad/LICENSE) | Colab notebook examples for interactive runs |
| [FFmpeg/FFmpeg](https://github.com/FFmpeg/FFmpeg) | [`libavfilter`](https://github.com/FFmpeg/FFmpeg/tree/af0e760de077e781286603f4da79b59923933ac2/libavfilter) · af0e760d | [Build dependent](https://github.com/FFmpeg/FFmpeg/blob/af0e760de077e781286603f4da79b59923933ac2/LICENSE.md) | Media filters and export, record build flags and linked codecs |
| [transloadit/uppy](https://github.com/transloadit/uppy) | [`packages`](https://github.com/transloadit/uppy/tree/81501f8d41fc32de757f44d3f02b620f74d0fadc/packages) · 81501f8d | [MIT](https://github.com/transloadit/uppy/blob/81501f8d41fc32de757f44d3f02b620f74d0fadc/LICENSE) | Browser file selection and resumable uploads |
| [tus/tusd](https://github.com/tus/tusd) | [`pkg`](https://github.com/tus/tusd/tree/35065a452268df562a35f95ef096ae44fe986eac/pkg) · 35065a45 | [MIT](https://github.com/tus/tusd/blob/35065a452268df562a35f95ef096ae44fe986eac/LICENSE.txt) | Companion upload endpoint for large inputs |
| [seaweedfs/seaweedfs](https://github.com/seaweedfs/seaweedfs) | [`docker`](https://github.com/seaweedfs/seaweedfs/tree/35ccd279afabad7dfffa915da0d0cf6b2635dde8/docker) · 35ccd279 | [Apache-2.0](https://github.com/seaweedfs/seaweedfs/blob/35ccd279afabad7dfffa915da0d0cf6b2635dde8/LICENSE) | Optional private object store, test S3 compatibility |
| [postgres/postgres](https://github.com/postgres/postgres) | [`src`](https://github.com/postgres/postgres/tree/3ad2af9495aa1e3ef924a23e0b5cd947e884d85c/src) · 3ad2af94 | [PostgreSQL](https://github.com/postgres/postgres/blob/3ad2af9495aa1e3ef924a23e0b5cd947e884d85c/COPYRIGHT) | Durable project, job and ownership metadata on a user host |
| [keycloak/keycloak](https://github.com/keycloak/keycloak) | [`federation`](https://github.com/keycloak/keycloak/tree/a7a0e8276455bef1e02e2f89808b07cbfe57f445/federation) · a7a0e827 | [Apache-2.0](https://github.com/keycloak/keycloak/blob/a7a0e8276455bef1e02e2f89808b07cbfe57f445/LICENSE.txt) | Workspace sign-in and identity federation |
| [openfga/openfga](https://github.com/openfga/openfga) | [`pkg`](https://github.com/openfga/openfga/tree/aba82634ceb31e8bde33b9a07c4f176b37290e7d/pkg) · aba82634 | [Apache-2.0](https://github.com/openfga/openfga/blob/aba82634ceb31e8bde33b9a07c4f176b37290e7d/LICENSE) | Share and role checks for remote assets |
| [modelcontextprotocol/typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk) | [`examples`](https://github.com/modelcontextprotocol/typescript-sdk/tree/09a097deb995baa66467bf044d21b62c1f9a0eef/examples) · 09a097de | [Mixed MIT / Apache](https://github.com/modelcontextprotocol/typescript-sdk/blob/09a097deb995baa66467bf044d21b62c1f9a0eef/LICENSE) | Tool discovery and invocation over MCP |
| [langchain-ai/langgraph](https://github.com/langchain-ai/langgraph) | [`libs`](https://github.com/langchain-ai/langgraph/tree/b792412387b682fae4e5468f39e197d6bafccd52/libs) · b7924123 | [MIT](https://github.com/langchain-ai/langgraph/blob/b792412387b682fae4e5468f39e197d6bafccd52/LICENSE) | Agent planning, resumable approval and tool calls |

### Generation and processing

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [huggingface/diffusers](https://github.com/huggingface/diffusers) | [`src/diffusers/pipelines`](https://github.com/huggingface/diffusers/tree/487cf6385ccf61d2bd0d957129084f4106fe4b14/src/diffusers/pipelines) · 487cf638 | [Apache-2.0](https://github.com/huggingface/diffusers/blob/487cf6385ccf61d2bd0d957129084f4106fe4b14/LICENSE) | Image and video pipeline implementations |
| [QwenLM/Qwen-Image](https://github.com/QwenLM/Qwen-Image) | [`src`](https://github.com/QwenLM/Qwen-Image/tree/6b5e1f5cec987d404be5ac6657db3b9aacb56a89/src) · 6b5e1f5c | [Apache-2.0](https://github.com/QwenLM/Qwen-Image/blob/6b5e1f5cec987d404be5ac6657db3b9aacb56a89/LICENSE) | Image generation and editing reference |
| [Wan-Video/Wan2.1](https://github.com/Wan-Video/Wan2.1) | [`generate.py`](https://github.com/Wan-Video/Wan2.1/blob/9737cba9c1c3c4d04b33fcad41c111989865d315/generate.py) · 9737cba9 | [Apache-2.0](https://github.com/Wan-Video/Wan2.1/blob/9737cba9c1c3c4d04b33fcad41c111989865d315/LICENSE.txt) | Small text-to-video baseline |
| [Wan-Video/Wan2.2](https://github.com/Wan-Video/Wan2.2) | [`generate.py`](https://github.com/Wan-Video/Wan2.2/blob/1ea34ff48f87168174e12956e200b1d908b1c5ff/generate.py) · 1ea34ff4 | [Apache-2.0](https://github.com/Wan-Video/Wan2.2/blob/1ea34ff48f87168174e12956e200b1d908b1c5ff/LICENSE.txt) | Text, image, speech and animation variants with separate requirements |
| [hexgrad/kokoro](https://github.com/hexgrad/kokoro) | [`kokoro`](https://github.com/hexgrad/kokoro/tree/dfb907a02bba8152ca444717ca5d78747ccb4bec/kokoro) · dfb907a0 | [Apache-2.0](https://github.com/hexgrad/kokoro/blob/dfb907a02bba8152ca444717ca5d78747ccb4bec/LICENSE) | Local speech synthesis |
| [ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp) | [`examples`](https://github.com/ggml-org/whisper.cpp/tree/c331e9ca30b539cb5104150cabd654b6d6cd011c/examples) · c331e9ca | [MIT](https://github.com/ggml-org/whisper.cpp/blob/c331e9ca30b539cb5104150cabd654b6d6cd011c/LICENSE) | Portable transcription for CPU and Apple Silicon |
| [SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) | [`faster_whisper`](https://github.com/SYSTRAN/faster-whisper/tree/619594221564e7928c830db85773aa407a047dcc/faster_whisper) · 61959422 | [MIT](https://github.com/SYSTRAN/faster-whisper/blob/619594221564e7928c830db85773aa407a047dcc/LICENSE) | GPU transcription worker |
| [ACE-Music/ACE-Step-1.5](https://github.com/ACE-Music/ACE-Step-1.5) | [`acestep`](https://github.com/ACE-Music/ACE-Step-1.5/tree/2e59c9d00d62c86ddb3d3b779203a20663f001f7/acestep) · 2e59c9d0 | [MIT](https://github.com/ACE-Music/ACE-Step-1.5/blob/2e59c9d00d62c86ddb3d3b779203a20663f001f7/LICENSE) | Music generation candidate, check model terms separately |
| [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | [`realesrgan`](https://github.com/xinntao/Real-ESRGAN/tree/a4abfb2979a7bbff3f69f58f58ae324608821e27/realesrgan) · a4abfb29 | [BSD-3-Clause](https://github.com/xinntao/Real-ESRGAN/blob/a4abfb2979a7bbff3f69f58f58ae324608821e27/LICENSE) | Still-image restoration and tiling |
| [ostris/ai-toolkit](https://github.com/ostris/ai-toolkit) | [`config`](https://github.com/ostris/ai-toolkit/tree/0ac1c820c2c52ee21a0244e5e17569b06ad0b92d/config) · 0ac1c820 | [MIT](https://github.com/ostris/ai-toolkit/blob/0ac1c820c2c52ee21a0244e5e17569b06ad0b92d/LICENSE) | Training job configurations, audit base weights |

### Creative controls and models

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [xyflow/xyflow](https://github.com/xyflow/xyflow) | [`packages/react`](https://github.com/xyflow/xyflow/tree/69efc8ec49fd8521326898377a568ece0870da7b/packages/react) · 69efc8ec | [MIT](https://github.com/xyflow/xyflow/blob/69efc8ec49fd8521326898377a568ece0870da7b/LICENSE) | Graph editor, review Pro assets separately |
| [konvajs/react-konva](https://github.com/konvajs/react-konva) | [`src`](https://github.com/konvajs/react-konva/tree/be9feb46cacfdff6c4c3bb0277b222448c7c94f7/src) · be9feb46 | [MIT](https://github.com/konvajs/react-konva/blob/be9feb46cacfdff6c4c3bb0277b222448c7c94f7/LICENSE) | Layer manipulation on a React canvas |
| [facebookresearch/sam2](https://github.com/facebookresearch/sam2) | [`sam2`](https://github.com/facebookresearch/sam2/tree/2b90b9f5ceec907a1c18123530e92e794ad901a4/sam2) · 2b90b9f5 | [Apache-2.0](https://github.com/facebookresearch/sam2/blob/2b90b9f5ceec907a1c18123530e92e794ad901a4/LICENSE) | Promptable masks and tracked subjects |
| [DepthAnything/Depth-Anything-V2](https://github.com/DepthAnything/Depth-Anything-V2) | [`depth_anything_v2`](https://github.com/DepthAnything/Depth-Anything-V2/tree/a561b849ebae10a6f5ef49e26c83cbbcd36c71bf/depth_anything_v2) · a561b849 | [Apache-2.0](https://github.com/DepthAnything/Depth-Anything-V2/blob/a561b849ebae10a6f5ef49e26c83cbbcd36c71bf/LICENSE) | Depth preview, prefer Small, larger weights have different terms |
| [tencent-ailab/IP-Adapter](https://github.com/tencent-ailab/IP-Adapter) | [`ip_adapter`](https://github.com/tencent-ailab/IP-Adapter/tree/62e4af9d0c1ac7d5f8dd386a0ccf2211346af1a2/ip_adapter) · 62e4af9d | [Apache-2.0](https://github.com/tencent-ailab/IP-Adapter/blob/62e4af9d0c1ac7d5f8dd386a0ccf2211346af1a2/LICENSE) | Appearance conditioning, check encoders per variant |
| [lllyasviel/ControlNet](https://github.com/lllyasviel/ControlNet) | [`cldm`](https://github.com/lllyasviel/ControlNet/tree/ed85cd1e25a5ed592f7d8178495b4483de0331bf/cldm) · ed85cd1e | [Apache-2.0](https://github.com/lllyasviel/ControlNet/blob/ed85cd1e25a5ed592f7d8178495b4483de0331bf/LICENSE) | Structure guidance matched to the base model |
| [Lightricks/LTX-Video](https://github.com/Lightricks/LTX-Video) | [`ltx_video`](https://github.com/Lightricks/LTX-Video/tree/50f0aef1297574a4b29acbdb874e3a363a6d5f2e/ltx_video) · 50f0aef1 | [Apache-2.0](https://github.com/Lightricks/LTX-Video/blob/50f0aef1297574a4b29acbdb874e3a363a6d5f2e/LICENSE) | Alternative video inference path |
| [hzwer/ECCV2022-RIFE](https://github.com/hzwer/ECCV2022-RIFE) | [`model`](https://github.com/hzwer/ECCV2022-RIFE/tree/5d8adbdd40e12c2c8f91930eff838aebe561c086/model) · 5d8adbdd | [MIT](https://github.com/hzwer/ECCV2022-RIFE/blob/5d8adbdd40e12c2c8f91930eff838aebe561c086/LICENSE) | Frame interpolation |
| [ckkelvinchan/RealBasicVSR](https://github.com/ckkelvinchan/RealBasicVSR) | [`realbasicvsr`](https://github.com/ckkelvinchan/RealBasicVSR/tree/b908e08323c84e96b08f0d58621026ab27f56bcb/realbasicvsr) · b908e083 | [Apache-2.0](https://github.com/ckkelvinchan/RealBasicVSR/blob/b908e08323c84e96b08f0d58621026ab27f56bcb/LICENSE) | Temporal restoration for video |
| [VAST-AI-Research/TripoSR](https://github.com/VAST-AI-Research/TripoSR) | [`tsr`](https://github.com/VAST-AI-Research/TripoSR/tree/107cefdc244c39106fa830359024f6a2f1c78871/tsr) · 107cefdc | [MIT](https://github.com/VAST-AI-Research/TripoSR/blob/107cefdc244c39106fa830359024f6a2f1c78871/LICENSE) | Image to mesh baseline |
| [Tencent-Hunyuan/Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2) | [`hy3dgen`](https://github.com/Tencent-Hunyuan/Hunyuan3D-2/tree/f8db63096c8282cb27354314d896feba5ba6ff8a/hy3dgen) · f8db6309 | [Review terms](https://github.com/Tencent-Hunyuan/Hunyuan3D-2/blob/f8db63096c8282cb27354314d896feba5ba6ff8a/LICENSE) | Textured mesh alternative, review model agreement |
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | [`examples`](https://github.com/mrdoob/three.js/tree/3d66caa5ff0c627d69ec4f98b8e5760491fb960b/examples) · 3d66caa5 | [MIT](https://github.com/mrdoob/three.js/blob/3d66caa5ff0c627d69ec4f98b8e5760491fb960b/LICENSE) | Browser viewport and mesh export |
| [huggingface/peft](https://github.com/huggingface/peft) | [`src`](https://github.com/huggingface/peft/tree/ffbece50fa9bb146853a28e92e5cc4cb9f4a31af/src) · ffbece50 | [Apache-2.0](https://github.com/huggingface/peft/blob/ffbece50fa9bb146853a28e92e5cc4cb9f4a31af/LICENSE) | Parameter-efficient adapter training |
| [kohya-ss/sd-scripts](https://github.com/kohya-ss/sd-scripts) | [`networks`](https://github.com/kohya-ss/sd-scripts/tree/88ff6b5391e89822d0463df8769591273d0d28b1/networks) · 88ff6b53 | [Apache-2.0](https://github.com/kohya-ss/sd-scripts/blob/88ff6b5391e89822d0463df8769591273d0d28b1/LICENSE.md) | Compare trainer and adapter formats |
| [SaladTechnologies/comfyui-api](https://github.com/SaladTechnologies/comfyui-api) | [`src`](https://github.com/SaladTechnologies/comfyui-api/tree/0727370b9202bcba7a790466d2d0fa51cc7156bd/src) · 0727370b | [MIT](https://github.com/SaladTechnologies/comfyui-api/blob/0727370b9202bcba7a790466d2d0fa51cc7156bd/LICENSE) | Optional HTTP wrapper for graph workers |

### Inference and training

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [cumulo-autumn/StreamDiffusion](https://github.com/cumulo-autumn/StreamDiffusion) | [`src`](https://github.com/cumulo-autumn/StreamDiffusion/tree/b623251dc055e1fd858d53509aa43e09dfc5cdc0/src) · b623251d | [Apache-2.0](https://github.com/cumulo-autumn/StreamDiffusion/blob/b623251dc055e1fd858d53509aa43e09dfc5cdc0/LICENSE) | Streaming diffusion engine |
| [open-mmlab/Live2Diff](https://github.com/open-mmlab/Live2Diff) | [`live2diff`](https://github.com/open-mmlab/Live2Diff/tree/e40aa03a9a9d17f1232fd7a4566b3ee793e6893f/live2diff) · e40aa03a | [Apache-2.0](https://github.com/open-mmlab/Live2Diff/blob/e40aa03a9a9d17f1232fd7a4566b3ee793e6893f/LICENSE) | Streaming video transformation comparison |
| [huggingface/accelerate](https://github.com/huggingface/accelerate) | [`examples`](https://github.com/huggingface/accelerate/tree/33cafcdb0b124afbf612c2fd32d185cf49146c73/examples) · 33cafcdb | [Apache-2.0](https://github.com/huggingface/accelerate/blob/33cafcdb0b124afbf612c2fd32d185cf49146c73/LICENSE) | Distributed training and offload examples |
| [mlflow/mlflow](https://github.com/mlflow/mlflow) | [`mlflow`](https://github.com/mlflow/mlflow/tree/dbcdf3d5218947fbe37f23718999f25f13abe2ec/mlflow) · dbcdf3d5 | [Apache-2.0](https://github.com/mlflow/mlflow/blob/dbcdf3d5218947fbe37f23718999f25f13abe2ec/LICENSE.txt) | Experiment records and model versions |
| [OpenAPITools/openapi-generator](https://github.com/OpenAPITools/openapi-generator) | [`modules`](https://github.com/OpenAPITools/openapi-generator/tree/48eae50ffe6555b7fb4aadb76221481ea74f5274/modules) · 48eae50f | [Apache-2.0](https://github.com/OpenAPITools/openapi-generator/blob/48eae50ffe6555b7fb4aadb76221481ea74f5274/LICENSE) | Generated clients from reviewed API schemas |
| [svix/svix-webhooks](https://github.com/svix/svix-webhooks) | [`server`](https://github.com/svix/svix-webhooks/tree/e29c845b50985a6a8abaed64e5f31dc4ff247ab1/server) · e29c845b | [MIT](https://github.com/svix/svix-webhooks/blob/e29c845b50985a6a8abaed64e5f31dc4ff247ab1/LICENSE) | Retried notifications and delivery history |
| [openmeterio/openmeter](https://github.com/openmeterio/openmeter) | [`openmeter`](https://github.com/openmeterio/openmeter/tree/19ce7e5a62c9c600f8bc1b642f87f19e6767a1fd/openmeter) · 19ce7e5a | [Apache-2.0](https://github.com/openmeterio/openmeter/blob/19ce7e5a62c9c600f8bc1b642f87f19e6767a1fd/LICENSE) | Usage ledger and budgets |
| [temporalio/temporal](https://github.com/temporalio/temporal) | [`service`](https://github.com/temporalio/temporal/tree/3d5633b060526deb3c357ed5158a7518b1004c45/service) · 3d5633b0 | [MIT](https://github.com/temporalio/temporal/blob/3d5633b060526deb3c357ed5158a7518b1004c45/LICENSE) | Durable workflow and retry state |

### Streaming

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [livekit/livekit](https://github.com/livekit/livekit) | [`pkg`](https://github.com/livekit/livekit/tree/59d5b8cc0c52e8325b08966eaba82f272d31bd24/pkg) · 59d5b8cc | [Apache-2.0](https://github.com/livekit/livekit/blob/59d5b8cc0c52e8325b08966eaba82f272d31bd24/LICENSE) | WebRTC transport and media rooms |

### API and console

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [fal-ai/fal](https://github.com/fal-ai/fal) | [`projects/fal_client`](https://github.com/fal-ai/fal/tree/7a594b4981a4ead310116e2c23d6cd677759531b/projects/fal_client) · 7a594b49 | [Apache-2.0](https://github.com/fal-ai/fal/blob/7a594b4981a4ead310116e2c23d6cd677759531b/LICENSE) | Python wire compatibility reference |
| [fal-ai/fal-js](https://github.com/fal-ai/fal-js) | [`libs/client`](https://github.com/fal-ai/fal-js/tree/b0f587d6efe5558ae15980d5ba1b8399f587502f/libs/client) · b0f587d6 | [MIT](https://github.com/fal-ai/fal-js/blob/b0f587d6efe5558ae15980d5ba1b8399f587502f/LICENSE) | JavaScript queue and realtime compatibility |
| [fal-ai/fal-java](https://github.com/fal-ai/fal-java) | [`client`](https://github.com/fal-ai/fal-java/tree/c998c353acf133178c11b6a337efe61d075f6fe9/client) · c998c353 | [MIT](https://github.com/fal-ai/fal-java/blob/c998c353acf133178c11b6a337efe61d075f6fe9/LICENSE) | JVM SDK comparison |
| [fastapi/fastapi](https://github.com/fastapi/fastapi) | [`fastapi`](https://github.com/fastapi/fastapi/tree/5c97a0b147fbb15e502a0d4497371dc531a5b2b0/fastapi) · 5c97a0b1 | [MIT](https://github.com/fastapi/fastapi/blob/5c97a0b147fbb15e502a0d4497371dc531a5b2b0/LICENSE) | Validation and OpenAPI surface |
| [scalar/scalar](https://github.com/scalar/scalar) | [`packages`](https://github.com/scalar/scalar/tree/63c27efece3ddccbd467c90f7f662644d36d02f7/packages) · 63c27efe | [MIT](https://github.com/scalar/scalar/blob/63c27efece3ddccbd467c90f7f662644d36d02f7/LICENSE) | API explorer and request examples |
| [gradio-app/gradio](https://github.com/gradio-app/gradio) | [`gradio`](https://github.com/gradio-app/gradio/tree/9482133f6e64dfa87af9af30e16c01a877c60395/gradio) · 9482133f | [Apache-2.0](https://github.com/gradio-app/gradio/blob/9482133f6e64dfa87af9af30e16c01a877c60395/LICENSE) | Quick model playground widgets |
| [envoyproxy/envoy](https://github.com/envoyproxy/envoy) | [`source`](https://github.com/envoyproxy/envoy/tree/63324db96a89c87c392d3770ef8062a2e7cd5cfe/source) · 63324db9 | [Apache-2.0](https://github.com/envoyproxy/envoy/blob/63324db96a89c87c392d3770ef8062a2e7cd5cfe/LICENSE) | Edge routing and quotas |
| [pgvector/pgvector](https://github.com/pgvector/pgvector) | [`src`](https://github.com/pgvector/pgvector/tree/e0ad4e01eb0177d3f2506463f80a28d244bf8779/src) · e0ad4e01 | [PostgreSQL](https://github.com/pgvector/pgvector/blob/e0ad4e01eb0177d3f2506463f80a28d244bf8779/LICENSE) | Similarity search over private assets |
| [open-policy-agent/opa](https://github.com/open-policy-agent/opa) | [`bundle`](https://github.com/open-policy-agent/opa/tree/229de47370d1f7b118a06d6cf7108cccdaef9edf/bundle) · 229de473 | [Apache-2.0](https://github.com/open-policy-agent/opa/blob/229de47370d1f7b118a06d6cf7108cccdaef9edf/LICENSE) | Policy rules for deployments and model access |
| [open-telemetry/opentelemetry-collector](https://github.com/open-telemetry/opentelemetry-collector) | [`exporter`](https://github.com/open-telemetry/opentelemetry-collector/tree/b9b1982ddf5d86996b4edfd8a2c57de36e1eca42/exporter) · b9b1982d | [Apache-2.0](https://github.com/open-telemetry/opentelemetry-collector/blob/b9b1982ddf5d86996b4edfd8a2c57de36e1eca42/LICENSE) | Metrics and trace forwarding |
| [prometheus/prometheus](https://github.com/prometheus/prometheus) | [`rules`](https://github.com/prometheus/prometheus/tree/af9983c9b63dba93ac6ae78f1bc2b806bce8aec5/rules) · af9983c9 | [Apache-2.0](https://github.com/prometheus/prometheus/blob/af9983c9b63dba93ac6ae78f1bc2b806bce8aec5/LICENSE) | Alerting on latency, failures and GPU saturation |

### Deployment and compute

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [WaveSpeedAI/waverless](https://github.com/WaveSpeedAI/waverless) | [`web-ui`](https://github.com/WaveSpeedAI/waverless/tree/78288071e6229c2d09dc3711c46250b07bdb03c8/web-ui) · 78288071 | [Apache-2.0](https://github.com/WaveSpeedAI/waverless/blob/78288071e6229c2d09dc3711c46250b07bdb03c8/LICENSE) | GPU queue dashboard and worker orchestration, README says MIT while LICENSE says Apache-2.0 |
| [bentoml/BentoML](https://github.com/bentoml/BentoML) | [`examples`](https://github.com/bentoml/BentoML/tree/adb91c7c8169b00ee04c1f0a804afebe0c845cfd/examples) · adb91c7c | [Apache-2.0](https://github.com/bentoml/BentoML/blob/adb91c7c8169b00ee04c1f0a804afebe0c845cfd/LICENSE) | Python inference packaging |
| [replicate/cog](https://github.com/replicate/cog) | [`python`](https://github.com/replicate/cog/tree/97710e12d81ad2db86fd570cdd1736f4a99a9764/python) · 97710e12 | [Apache-2.0](https://github.com/replicate/cog/blob/97710e12d81ad2db86fd570cdd1736f4a99a9764/LICENSE) | OCI prediction container contract |
| [buildpacks/pack](https://github.com/buildpacks/pack) | [`builder`](https://github.com/buildpacks/pack/tree/de7494632b8193e29f23e00fe1ff43d253aa8061/builder) · de749463 | [Apache-2.0](https://github.com/buildpacks/pack/blob/de7494632b8193e29f23e00fe1ff43d253aa8061/LICENSE) | Buildpack-based image creation |
| [goharbor/harbor](https://github.com/goharbor/harbor) | [`src`](https://github.com/goharbor/harbor/tree/d6fb13fa7adfb8575490e8b2de95d38e16b1785e/src) · d6fb13fa | [Apache-2.0](https://github.com/goharbor/harbor/blob/d6fb13fa7adfb8575490e8b2de95d38e16b1785e/LICENSE) | Private image registry |
| [kubernetes/kubernetes](https://github.com/kubernetes/kubernetes) | [`pkg`](https://github.com/kubernetes/kubernetes/tree/61b3841fb8dc311affbbc448a5a98760ee44a363/pkg) · 61b3841f | [Apache-2.0](https://github.com/kubernetes/kubernetes/blob/61b3841fb8dc311affbbc448a5a98760ee44a363/LICENSE) | Cluster workload management |
| [NVIDIA/k8s-device-plugin](https://github.com/NVIDIA/k8s-device-plugin) | [`cmd`](https://github.com/NVIDIA/k8s-device-plugin/tree/c1969123a5d3b48578b2f624871eed5b0a2273a3/cmd) · c1969123 | [Apache-2.0](https://github.com/NVIDIA/k8s-device-plugin/blob/c1969123a5d3b48578b2f624871eed5b0a2273a3/LICENSE) | GPU resource advertisement |
| [kserve/kserve](https://github.com/kserve/kserve) | [`pkg`](https://github.com/kserve/kserve/tree/eeed4e8f899c0ab22632135fe9c2059ce7ed1540/pkg) · eeed4e8f | [Apache-2.0](https://github.com/kserve/kserve/blob/eeed4e8f899c0ab22632135fe9c2059ce7ed1540/LICENSE) | Kubernetes model serving and revisions |
| [knative/serving](https://github.com/knative/serving) | [`pkg`](https://github.com/knative/serving/tree/603bfcc03e54b5562882b6bdedb184e665af2910/pkg) · 603bfcc0 | [Apache-2.0](https://github.com/knative/serving/blob/603bfcc03e54b5562882b6bdedb184e665af2910/LICENSE) | HTTP scale-to-zero serving |
| [kubernetes-sigs/kueue](https://github.com/kubernetes-sigs/kueue) | [`pkg`](https://github.com/kubernetes-sigs/kueue/tree/b821d22a1c5033d5fcfcac429af632606f572d72/pkg) · b821d22a | [Apache-2.0](https://github.com/kubernetes-sigs/kueue/blob/b821d22a1c5033d5fcfcac429af632606f572d72/LICENSE) | Batch quota and admission |
| [kubernetes-sigs/jobset](https://github.com/kubernetes-sigs/jobset) | [`api`](https://github.com/kubernetes-sigs/jobset/tree/97b0a52133ba8eeabeab5eb36ca6321e6ad2604e/api) · 97b0a521 | [Apache-2.0](https://github.com/kubernetes-sigs/jobset/blob/97b0a52133ba8eeabeab5eb36ca6321e6ad2604e/LICENSE) | Multi-job orchestration |
| [volcano-sh/volcano](https://github.com/volcano-sh/volcano) | [`pkg`](https://github.com/volcano-sh/volcano/tree/709d14d1a46b762d6f5efe6d82e9778b8725ef2a/pkg) · 709d14d1 | [Apache-2.0](https://github.com/volcano-sh/volcano/blob/709d14d1a46b762d6f5efe6d82e9778b8725ef2a/LICENSE) | Alternative distributed scheduling |
| [kedacore/keda](https://github.com/kedacore/keda) | [`pkg`](https://github.com/kedacore/keda/tree/1e969bdbfe876867d530fd23066f091ba4c22bfc/pkg) · 1e969bdb | [Apache-2.0](https://github.com/kedacore/keda/blob/1e969bdbfe876867d530fd23066f091ba4c22bfc/LICENSE) | Event-driven scaling alternative |
| [ray-project/ray](https://github.com/ray-project/ray) | [`python/ray/serve`](https://github.com/ray-project/ray/tree/b0190aefc5fe90096a76fa2a5ed05464aab42206/python/ray/serve) · b0190aef | [Apache-2.0](https://github.com/ray-project/ray/blob/b0190aefc5fe90096a76fa2a5ed05464aab42206/LICENSE) | Multi-replica model serving alternative |
| [dstackai/dstack](https://github.com/dstackai/dstack) | [`runner`](https://github.com/dstackai/dstack/tree/dcfb284a7e689cb4f98abfcb3a3b14acb8edb0a6/runner) · dcfb284a | [MPL-2.0](https://github.com/dstackai/dstack/blob/dcfb284a7e689cb4f98abfcb3a3b14acb8edb0a6/LICENSE.md) | Dedicated compute provisioning candidate |
| [firecracker-microvm/firecracker](https://github.com/firecracker-microvm/firecracker) | [`src`](https://github.com/firecracker-microvm/firecracker/tree/4c4355622379786165d92128ee3c452cc8362fd1/src) · 4c435562 | [Apache-2.0](https://github.com/firecracker-microvm/firecracker/blob/4c4355622379786165d92128ee3c452cc8362fd1/LICENSE) | MicroVM isolation reference, check accelerator access |
| [ServerlessLLM/ServerlessLLM](https://github.com/ServerlessLLM/ServerlessLLM) | [`sllm`](https://github.com/ServerlessLLM/ServerlessLLM/tree/9f50241baa5386e06a9321c51f19a9ef5f964c2b/sllm) · 9f50241b | [Apache-2.0](https://github.com/ServerlessLLM/ServerlessLLM/blob/9f50241baa5386e06a9321c51f19a9ef5f964c2b/LICENSE) | Model loading experiments for LLM workloads |
| [SeldonIO/seldon-core](https://github.com/SeldonIO/seldon-core) | [`operator`](https://github.com/SeldonIO/seldon-core/tree/402619eb9064b2ced678539fa3c0a1a0bd8f723a/operator) · 402619eb | [Review terms](https://github.com/SeldonIO/seldon-core/blob/402619eb9064b2ced678539fa3c0a1a0bd8f723a/LICENSE) | Serving alternative, check version-specific licensing |

### Connection and file handling

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [googlecolab/google-colab-cli](https://github.com/googlecolab/google-colab-cli) | [`docs`](https://github.com/googlecolab/google-colab-cli/tree/8ba63ff1702dc15a7ac47bf68d187ca826f1d9b7/docs) · 8ba63ff1 | [Apache-2.0](https://github.com/googlecolab/google-colab-cli/blob/8ba63ff1702dc15a7ac47bf68d187ca826f1d9b7/LICENSE) | Google CLI for bounded remote jobs and file exchange, subject to plan restrictions |
| [replicate/replicate-javascript](https://github.com/replicate/replicate-javascript) | [`index.d.ts`](https://github.com/replicate/replicate-javascript/blob/2fd6f3944f5e252f2eb7cd4e9e5416786b9c4861/index.d.ts) · 2fd6f394 | [Apache-2.0](https://github.com/replicate/replicate-javascript/blob/2fd6f3944f5e252f2eb7cd4e9e5416786b9c4861/LICENSE) | Replicate prediction types and status handling |
| [101arrowz/fflate](https://github.com/101arrowz/fflate) | [`src`](https://github.com/101arrowz/fflate/tree/cdd3dcc97a2441145b8195fdf11119e9275e95c4/src) · cdd3dcc9 | [MIT](https://github.com/101arrowz/fflate/blob/cdd3dcc97a2441145b8195fdf11119e9275e95c4/LICENSE) | Project archive import and export |
| [rjsf-team/react-jsonschema-form](https://github.com/rjsf-team/react-jsonschema-form) | [`packages`](https://github.com/rjsf-team/react-jsonschema-form/tree/4f0e9df16e51e211bd14eadb97dd57d85211b4f4/packages) · 4f0e9df1 | [Apache-2.0](https://github.com/rjsf-team/react-jsonschema-form/blob/4f0e9df16e51e211bd14eadb97dd57d85211b4f4/LICENSE.md) | Model-specific forms from schema |

### Operations alternatives

| Repository | Pinned entry | Code terms | What to check |
|---|---|---|---|
| [fal-ai-community/genmedia-cli](https://github.com/fal-ai-community/genmedia-cli) | [`README.md`](https://github.com/fal-ai-community/genmedia-cli/blob/66f7bf73b973038ecd2975a9fbefa1a3b1752dde/README.md) · 66f7bf73 | [MIT](https://github.com/fal-ai-community/genmedia-cli/blob/66f7bf73b973038ecd2975a9fbefa1a3b1752dde/LICENSE) | Media CLI and API key discovery |
| [temporalio/sdk-python](https://github.com/temporalio/sdk-python) | [`temporalio`](https://github.com/temporalio/sdk-python/tree/93fc7628e7dffbc14f5e97157a7af50a7bada570/temporalio) · 93fc7628 | [MIT](https://github.com/temporalio/sdk-python/blob/93fc7628e7dffbc14f5e97157a7af50a7bada570/LICENSE) | Python workflow and activity interfaces |
| [triton-inference-server/server](https://github.com/triton-inference-server/server) | [`docs`](https://github.com/triton-inference-server/server/tree/96069df7d0bb155233858923ec20de1ec9d29bf8/docs) · 96069df7 | [BSD-3-Clause](https://github.com/triton-inference-server/server/blob/96069df7d0bb155233858923ec20de1ec9d29bf8/LICENSE) | Alternative inference runtime |
| [nginx/nginx](https://github.com/nginx/nginx) | [`conf`](https://github.com/nginx/nginx/tree/a6e4d98bcac55fce38eafd4d1541dd56be755a42/conf) · a6e4d98b | [BSD-2-Clause](https://github.com/nginx/nginx/blob/a6e4d98bcac55fce38eafd4d1541dd56be755a42/LICENSE) | Local reverse proxy configuration |
| [open-telemetry/opentelemetry-demo](https://github.com/open-telemetry/opentelemetry-demo) | [`src`](https://github.com/open-telemetry/opentelemetry-demo/tree/312df1f4dd3e8e32800bf1be195d85057e0daf20/src) · 312df1f4 | [Apache-2.0](https://github.com/open-telemetry/opentelemetry-demo/blob/312df1f4dd3e8e32800bf1be195d85057e0daf20/LICENSE) | Telemetry demonstration fixtures |
| [openfaas/faas](https://github.com/openfaas/faas) | [`gateway`](https://github.com/openfaas/faas/tree/ecb338d2973bf226b88dcf600f14bb94ccd171bb/gateway) · ecb338d2 | [Review terms](https://github.com/openfaas/faas/blob/ecb338d2973bf226b88dcf600f14bb94ccd171bb/LICENSE) | Function deployment comparison, check terms and edition |
| [minio/minio](https://github.com/minio/minio) | [`docs`](https://github.com/minio/minio/tree/7aac2a2c5b7c882e68c1ce017d8256be2feea27f/docs) · 7aac2a2c | [AGPL-3.0](https://github.com/minio/minio/blob/7aac2a2c5b7c882e68c1ce017d8256be2feea27f/LICENSE) | Archived storage comparator, avoid a new dependency |

## Search coverage

These 12 queries returned 476 distinct names combined. The search sampled up to 50 repositories per query, ordered by stars. The four studies together used 48 queries. Counts overlap across products. Search results include irrelevant matches, forks and the launch repos themselves. Direct checks of upstream projects, product documentation and references from this workspace supplemented the search. Only selected candidates appear above. No third-party project was installed or benchmarked for this inventory.

| GitHub repository search | Results sampled |
|---|---:|
| ["fal.ai alternative"](https://github.com/search?type=repositories&q=%22fal.ai%20alternative%22&s=stars&o=desc) | 1 |
| [serverless gpu inference](https://github.com/search?type=repositories&q=serverless%20gpu%20inference&s=stars&o=desc) | 50 |
| [diffusion inference server](https://github.com/search?type=repositories&q=diffusion%20inference%20server&s=stars&o=desc) | 37 |
| [comfyui api server](https://github.com/search?type=repositories&q=comfyui%20api%20server&s=stars&o=desc) | 50 |
| [lora training UI](https://github.com/search?type=repositories&q=lora%20training%20UI&s=stars&o=desc) | 50 |
| [GPU inference orchestration](https://github.com/search?type=repositories&q=GPU%20inference%20orchestration&s=stars&o=desc) | 50 |
| [model serving kubernetes](https://github.com/search?type=repositories&q=model%20serving%20kubernetes&s=stars&o=desc) | 50 |
| [serverless GPU platform](https://github.com/search?type=repositories&q=serverless%20GPU%20platform&s=stars&o=desc) | 50 |
| [fal.ai compatible API](https://github.com/search?type=repositories&q=fal.ai%20compatible%20API&s=stars&o=desc) | 5 |
| [AI workflow node editor](https://github.com/search?type=repositories&q=AI%20workflow%20node%20editor&s=stars&o=desc) | 50 |
| [image to 3D reconstruction](https://github.com/search?type=repositories&q=image%20to%203D%20reconstruction&s=stars&o=desc) | 50 |
| [LoRA training diffusion](https://github.com/search?type=repositories&q=LoRA%20training%20diffusion&s=stars&o=desc) | 50 |

## Public surface index

Grouped links come from the vendor’s public documentation or sitemap. Labels use the URL paths, so similarly named models and operations can be distinguished by destination. Each section links back to its discovery index. These are inspection targets, including operations, variants and support pages. A link alone does not establish a separate screen, available model weights, or successful execution.

### Documentation

[Source index](https://fal.ai/docs/_llms/documentation.txt) · 4 links

- [documentation/index](https://fal.ai/docs/documentation/index.md) · [why fal](https://fal.ai/docs/documentation/why-fal.md) · [documentation/quickstart](https://fal.ai/docs/documentation/quickstart.md) · [support](https://fal.ai/docs/documentation/model-apis/support.md)

### Documentation · Setting Up

[Source index](https://fal.ai/docs/_llms/documentation.txt) · 22 links

- [accounts and identity](https://fal.ai/docs/documentation/setting-up/accounts-and-identity.md) · [teams](https://fal.ai/docs/documentation/setting-up/teams.md) · [authentication/index](https://fal.ai/docs/documentation/setting-up/authentication/index.md) · [key based](https://fal.ai/docs/documentation/model-apis/authentication/key-based.md) · [genmedia](https://fal.ai/docs/documentation/setting-up/genmedia.md) · [resources](https://fal.ai/docs/documentation/setting-up/resources.md)
- [mcp](https://fal.ai/docs/documentation/setting-up/mcp.md) · [chatgpt](https://fal.ai/docs/documentation/setting-up/mcp/chatgpt.md) · [claude](https://fal.ai/docs/documentation/setting-up/mcp/claude.md) · [claude code](https://fal.ai/docs/documentation/setting-up/mcp/claude-code.md) · [codex cli](https://fal.ai/docs/documentation/setting-up/mcp/codex-cli.md) · [cursor](https://fal.ai/docs/documentation/setting-up/mcp/cursor.md)
- [grok bot](https://fal.ai/docs/documentation/setting-up/mcp/grok-bot.md) · [omp](https://fal.ai/docs/documentation/setting-up/mcp/omp.md) · [pi](https://fal.ai/docs/documentation/setting-up/mcp/pi.md) · [replit](https://fal.ai/docs/documentation/setting-up/mcp/replit.md) · [chat agents](https://fal.ai/docs/documentation/setting-up/mcp/chat-agents.md) · [other clients](https://fal.ai/docs/documentation/setting-up/mcp/other-clients.md)
- [codex plugin](https://fal.ai/docs/documentation/setting-up/codex-plugin.md) · [platform mcp](https://fal.ai/docs/documentation/setting-up/platform-mcp.md) · [agent surfaces](https://fal.ai/docs/documentation/setting-up/agent-surfaces.md) · [agent plans and retention](https://fal.ai/docs/documentation/setting-up/agent-plans-and-retention.md)

### Documentation · Model APIs

[Source index](https://fal.ai/docs/_llms/documentation.txt) · 26 links

- [model apis/overview](https://fal.ai/docs/documentation/model-apis/overview.md) · [models](https://fal.ai/docs/documentation/model-apis/models.md) · [playground](https://fal.ai/docs/documentation/model-apis/playground.md) · [common parameters](https://fal.ai/docs/documentation/model-apis/common-parameters.md) · [request tags](https://fal.ai/docs/documentation/model-apis/request-tags.md) · [model arguments](https://fal.ai/docs/documentation/model-apis/model-arguments.md)
- [fal cdn](https://fal.ai/docs/documentation/model-apis/fal-cdn.md) · [media expiration](https://fal.ai/docs/documentation/model-apis/media-expiration.md) · [file access controls](https://fal.ai/docs/documentation/model-apis/file-access-controls.md) · [concurrency limits](https://fal.ai/docs/documentation/model-apis/concurrency-limits.md) · [workflows](https://fal.ai/docs/documentation/model-apis/workflows.md) · [sandbox](https://fal.ai/docs/documentation/model-apis/sandbox.md)
- [pricing](https://fal.ai/docs/documentation/model-apis/pricing.md) · [faq](https://fal.ai/docs/documentation/model-apis/faq.md) · [inference/index](https://fal.ai/docs/documentation/model-apis/inference/index.md) · [client setup](https://fal.ai/docs/documentation/model-apis/inference/client-setup.md) · [proxy setup](https://fal.ai/docs/documentation/model-apis/inference/proxy-setup.md) · [synchronous](https://fal.ai/docs/documentation/model-apis/inference/synchronous.md)
- [fallback chains](https://fal.ai/docs/documentation/model-apis/inference/fallback-chains.md) · [streaming](https://fal.ai/docs/documentation/model-apis/inference/streaming.md) · [real time](https://fal.ai/docs/documentation/model-apis/inference/real-time.md) · [queue](https://fal.ai/docs/documentation/model-apis/inference/queue.md) · [webhooks](https://fal.ai/docs/documentation/model-apis/inference/webhooks.md) · [reliability](https://fal.ai/docs/documentation/model-apis/inference/reliability.md)
- [errors](https://fal.ai/docs/documentation/model-apis/errors.md) · [request errors](https://fal.ai/docs/documentation/model-apis/request-errors.md)

### Documentation · Serverless

[Source index](https://fal.ai/docs/_llms/documentation.txt) · 87 links

- [serverless/index](https://fal.ai/docs/documentation/serverless/index.md) · [publishing to marketplace](https://fal.ai/docs/documentation/serverless/publishing-to-marketplace.md) · [faq](https://fal.ai/docs/documentation/serverless/faq.md) · [app lifecycle](https://fal.ai/docs/documentation/development/app-lifecycle.md) · [calling your endpoints](https://fal.ai/docs/documentation/development/calling-your-endpoints.md) · [logging](https://fal.ai/docs/documentation/development/logging.md)
- [data retention](https://fal.ai/docs/documentation/serverless/data-retention.md) · [manage secrets securely](https://fal.ai/docs/documentation/development/manage-secrets-securely.md) · [environment variables](https://fal.ai/docs/documentation/development/environment-variables.md) · [request headers](https://fal.ai/docs/documentation/development/request-headers.md) · [installation](https://fal.ai/docs/documentation/development/getting-started/installation.md) · [quick start](https://fal.ai/docs/documentation/development/getting-started/quick-start.md)
- [deploy your first image generator](https://fal.ai/docs/documentation/development/getting-started/deploy-your-first-image-generator.md) · [migrating to fal](https://fal.ai/docs/documentation/development/migrating-to-fal.md) · [migrate external docker server](https://fal.ai/docs/documentation/development/migrate-external-docker-server.md) · [migrate from replicate](https://fal.ai/docs/documentation/development/migrate-from-replicate.md) · [migrate from modal](https://fal.ai/docs/documentation/development/migrate-from-modal.md) · [migrate from runpod](https://fal.ai/docs/documentation/development/migrate-from-runpod.md)
- [migrate from baseten](https://fal.ai/docs/documentation/development/migrate-from-baseten.md) · [container setup](https://fal.ai/docs/documentation/development/container-setup.md) · [use custom container image](https://fal.ai/docs/documentation/development/use-custom-container-image.md) · [docker templates](https://fal.ai/docs/documentation/development/docker-templates.md) · [private registries](https://fal.ai/docs/documentation/development/private-registries.md) · [fal runtime](https://fal.ai/docs/documentation/development/fal-runtime.md)
- [import code](https://fal.ai/docs/documentation/development/import-code.md) · [app setup](https://fal.ai/docs/documentation/development/app-setup.md) · [use persistent storage](https://fal.ai/docs/documentation/development/use-persistent-storage.md) · [download model weights and files](https://fal.ai/docs/documentation/development/download-model-weights-and-files.md) · [endpoints overview](https://fal.ai/docs/documentation/development/endpoints-overview.md) · [handle inputs and outputs](https://fal.ai/docs/documentation/development/handle-inputs-and-outputs.md)
- [working with files](https://fal.ai/docs/documentation/development/working-with-files.md) · [latency paths](https://fal.ai/docs/documentation/serverless/latency-paths.md) · [streaming](https://fal.ai/docs/documentation/development/streaming.md) · [realtime](https://fal.ai/docs/documentation/development/realtime.md) · [wma](https://fal.ai/docs/documentation/development/wma.md) · [wma browser](https://fal.ai/docs/documentation/development/wma-browser.md)
- [test models and endpoints](https://fal.ai/docs/documentation/development/test-models-and-endpoints.md) · [add health check endpoint](https://fal.ai/docs/documentation/development/add-health-check-endpoint.md) · [handle cancellations](https://fal.ai/docs/documentation/development/handle-cancellations.md) · [optimize routing behavior](https://fal.ai/docs/documentation/development/advanced/optimize-routing-behavior.md) · [multi app routing](https://fal.ai/docs/documentation/development/multi-app-routing.md) · [use kv store](https://fal.ai/docs/documentation/development/use-kv-store.md)
- [connect to tailscale](https://fal.ai/docs/documentation/development/connect-to-tailscale.md) · [document your model](https://fal.ai/docs/documentation/development/document-your-model.md) · [distributed/overview](https://fal.ai/docs/documentation/serverless/distributed/overview.md) · [streaming](https://fal.ai/docs/documentation/serverless/distributed/streaming.md) · [api reference](https://fal.ai/docs/documentation/serverless/distributed/api-reference.md) · [deployment/overview](https://fal.ai/docs/documentation/deployment/overview.md)
- [deploy to production](https://fal.ai/docs/documentation/deployment/deploy-to-production.md) · [machine types](https://fal.ai/docs/documentation/deployment/machine-types.md) · [regions](https://fal.ai/docs/documentation/serverless/regions.md) · [manage deployments](https://fal.ai/docs/documentation/deployment/manage-deployments.md) · [rollbacks](https://fal.ai/docs/documentation/deployment/rollbacks.md) · [manage environments](https://fal.ai/docs/documentation/deployment/manage-environments.md)
- [requests](https://fal.ai/docs/documentation/deployment/requests.md) · [runners](https://fal.ai/docs/documentation/deployment/runners.md) · [debug runners](https://fal.ai/docs/documentation/deployment/debug-runners.md) · [caching](https://fal.ai/docs/documentation/deployment/caching.md) · [scale your application](https://fal.ai/docs/documentation/deployment/scale-your-application.md) · [scaling configuration](https://fal.ai/docs/documentation/deployment/scaling-configuration.md)
- [retries](https://fal.ai/docs/documentation/serverless/reliability/retries.md) · [gpu health](https://fal.ai/docs/documentation/serverless/reliability/gpu-health.md) · [rate limits](https://fal.ai/docs/documentation/serverless/reliability/rate-limits.md) · [monitor performance](https://fal.ai/docs/documentation/serverless/observability/monitor-performance.md) · [debug with ai](https://fal.ai/docs/documentation/serverless/observability/debug-with-ai.md) · [aggregate analytics](https://fal.ai/docs/documentation/serverless/observability/aggregate-analytics.md)
- [app analytics](https://fal.ai/docs/documentation/serverless/observability/app-analytics.md) · [runner analytics](https://fal.ai/docs/documentation/serverless/observability/runner-analytics.md) · [error analytics](https://fal.ai/docs/documentation/serverless/observability/error-analytics.md) · [logs](https://fal.ai/docs/documentation/serverless/observability/logs.md) · [app events](https://fal.ai/docs/documentation/serverless/observability/app-events.md) · [exporting metrics](https://fal.ai/docs/documentation/serverless/observability/exporting-metrics.md)
- [log drains](https://fal.ai/docs/documentation/serverless/observability/log-drains.md) · [slack notifications](https://fal.ai/docs/documentation/serverless/observability/slack-notifications.md) · [opentelemetry traces](https://fal.ai/docs/documentation/serverless/observability/opentelemetry-traces.md) · [opentelemetry cross service](https://fal.ai/docs/documentation/serverless/observability/opentelemetry-cross-service.md) · [opentelemetry production](https://fal.ai/docs/documentation/serverless/observability/opentelemetry-production.md) · [optimize cold starts](https://fal.ai/docs/documentation/serverless/optimizations/optimize-cold-starts.md)
- [cold start scaling](https://fal.ai/docs/documentation/serverless/optimizations/cold-start-scaling.md) · [optimize container images](https://fal.ai/docs/documentation/serverless/optimizations/optimize-container-images.md) · [optimize startup with compiled caches](https://fal.ai/docs/documentation/serverless/optimizations/optimize-startup-with-compiled-caches.md) · [flashpack](https://fal.ai/docs/documentation/serverless/optimizations/flashpack.md) · [parallel file loading](https://fal.ai/docs/documentation/serverless/optimizations/parallel-file-loading.md) · [restore](https://fal.ai/docs/documentation/serverless/optimizations/restore.md)
- [pricing](https://fal.ai/docs/documentation/serverless/pricing.md) · [reservations](https://fal.ai/docs/documentation/serverless/reservations.md) · [optimizing costs](https://fal.ai/docs/documentation/serverless/optimizations/optimizing-costs.md)

### Documentation · Compute

[Source index](https://fal.ai/docs/_llms/documentation.txt) · 4 links

- [compute/index](https://fal.ai/docs/documentation/compute/index.md) · [compute/quickstart](https://fal.ai/docs/documentation/compute/quickstart.md) · [pricing](https://fal.ai/docs/documentation/compute/pricing.md) · [metrics](https://fal.ai/docs/documentation/compute/metrics.md)

### Documentation · Organizations

[Source index](https://fal.ai/docs/_llms/documentation.txt) · 5 links

- [organizations/index](https://fal.ai/docs/documentation/organizations/index.md) · [managing teams](https://fal.ai/docs/documentation/organizations/managing-teams.md) · [access controls](https://fal.ai/docs/documentation/organizations/access-controls.md) · [spending controls](https://fal.ai/docs/documentation/organizations/spending-controls.md) · [audit log](https://fal.ai/docs/documentation/organizations/audit-log.md)

### Documentation · fal Agent

[Source index](https://fal.ai/docs/_llms/documentation.txt) · 45 links

- [agent/index](https://fal.ai/docs/documentation/agent/index.md) · [agent/quickstart](https://fal.ai/docs/documentation/agent/quickstart.md) · [access and pricing](https://fal.ai/docs/documentation/agent/access-and-pricing.md) · [assets and characters](https://fal.ai/docs/documentation/agent/assets-and-characters.md) · [settings](https://fal.ai/docs/documentation/agent/settings.md) · [retention](https://fal.ai/docs/documentation/agent/retention.md)
- [faq](https://fal.ai/docs/documentation/agent/faq.md) · [sdk/index](https://fal.ai/docs/documentation/agent/sdk/index.md) · [sdk/quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart.md) · [configuration](https://fal.ai/docs/documentation/agent/sdk/configuration.md) · [responses](https://fal.ai/docs/documentation/agent/sdk/responses.md) · [inputs](https://fal.ai/docs/documentation/agent/sdk/inputs.md)
- [plans](https://fal.ai/docs/documentation/agent/sdk/plans.md) · [media](https://fal.ai/docs/documentation/agent/sdk/media.md) · [resources](https://fal.ai/docs/documentation/agent/sdk/resources.md) · [projects](https://fal.ai/docs/documentation/agent/sdk/projects.md) · [settings](https://fal.ai/docs/documentation/agent/sdk/settings.md) · [queue](https://fal.ai/docs/documentation/agent/sdk/queue.md)
- [library](https://fal.ai/docs/documentation/agent/sdk/library.md) · [skills](https://fal.ai/docs/documentation/agent/sdk/skills.md) · [activity](https://fal.ai/docs/documentation/agent/sdk/activity.md) · [errors](https://fal.ai/docs/documentation/agent/sdk/errors.md) · [for agents](https://fal.ai/docs/documentation/agent/sdk/for-agents.md) · [methods](https://fal.ai/docs/documentation/agent/sdk/methods.md)
- [types](https://fal.ai/docs/documentation/agent/sdk/types.md) · [interface](https://fal.ai/docs/documentation/agent/chats/interface.md) · [composer](https://fal.ai/docs/documentation/agent/chats/composer.md) · [queue](https://fal.ai/docs/documentation/agent/chats/queue.md) · [sharing](https://fal.ai/docs/documentation/agent/chats/sharing.md) · [models and generation](https://fal.ai/docs/documentation/agent/models-and-generation.md)
- [plan cards](https://fal.ai/docs/documentation/agent/plan-cards.md) · [spending caps](https://fal.ai/docs/documentation/agent/spending-caps.md) · [generations/overview](https://fal.ai/docs/documentation/agent/generations/overview.md) · [media viewer](https://fal.ai/docs/documentation/agent/generations/media-viewer.md) · [export](https://fal.ai/docs/documentation/agent/generations/export.md) · [projects/index](https://fal.ai/docs/documentation/agent/projects/index.md)
- [memory](https://fal.ai/docs/documentation/agent/projects/memory.md) · [skills/index](https://fal.ai/docs/documentation/agent/skills/index.md) · [custom skills](https://fal.ai/docs/documentation/agent/skills/custom-skills.md) · [sandbox](https://fal.ai/docs/documentation/agent/tools/sandbox.md) · [web](https://fal.ai/docs/documentation/agent/tools/web.md) · [video understanding](https://fal.ai/docs/documentation/agent/tools/video-understanding.md)
- [video sequences](https://fal.ai/docs/documentation/agent/tools/video-sequences.md) · [connectors](https://fal.ai/docs/documentation/agent/tools/connectors.md) · [training](https://fal.ai/docs/documentation/agent/tools/training.md)

### Documentation · fal Assets

[Source index](https://fal.ai/docs/_llms/documentation.txt) · 19 links

- [assets/index](https://fal.ai/docs/documentation/assets/index.md) · [assets/quickstart](https://fal.ai/docs/documentation/assets/quickstart.md) · [access](https://fal.ai/docs/documentation/assets/access.md) · [reusing](https://fal.ai/docs/documentation/assets/reusing.md) · [sharing](https://fal.ai/docs/documentation/assets/sharing.md) · [downloading](https://fal.ai/docs/documentation/assets/downloading.md)
- [retention](https://fal.ai/docs/documentation/assets/retention.md) · [api](https://fal.ai/docs/documentation/assets/api.md) · [faq](https://fal.ai/docs/documentation/assets/faq.md) · [adding](https://fal.ai/docs/documentation/assets/library/adding.md) · [browsing](https://fal.ai/docs/documentation/assets/library/browsing.md) · [search](https://fal.ai/docs/documentation/assets/library/search.md)
- [history](https://fal.ai/docs/documentation/assets/library/history.md) · [collections](https://fal.ai/docs/documentation/assets/organizing/collections.md) · [smart collections](https://fal.ai/docs/documentation/assets/organizing/smart-collections.md) · [tags and favorites](https://fal.ai/docs/documentation/assets/organizing/tags-and-favorites.md) · [entities/index](https://fal.ai/docs/documentation/assets/entities/index.md) · [managing](https://fal.ai/docs/documentation/assets/entities/managing.md)
- [using](https://fal.ai/docs/documentation/assets/entities/using.md)

### Overview

[Source index](https://fal.ai/docs/llms.txt) · 1 links

- [documentation.txt](https://fal.ai/docs/_llms/documentation.txt)

### Examples

[Source index](https://fal.ai/docs/llms.txt) · 1 links

- [examples/index](https://fal.ai/docs/examples/index.md)

### Examples · Model APIs

[Source index](https://fal.ai/docs/llms.txt) · 10 links

- [generate images from text](https://fal.ai/docs/examples/image-generation/generate-images-from-text.md) · [generate videos from image](https://fal.ai/docs/examples/video-generation/generate-videos-from-image.md) · [convert speech to text](https://fal.ai/docs/examples/audio-speech/convert-speech-to-text.md) · [use llms](https://fal.ai/docs/examples/integrations/use-llms.md) · [fast flux](https://fal.ai/docs/examples/image-generation/fast-flux.md) · [fast sdxl](https://fal.ai/docs/examples/image-generation/fast-sdxl.md)
- [custom workflow ui](https://fal.ai/docs/examples/integrations/custom-workflow-ui.md) · [n8n](https://fal.ai/docs/examples/integrations/n8n.md) · [nextjs](https://fal.ai/docs/examples/integrations/nextjs.md) · [vercel](https://fal.ai/docs/examples/integrations/vercel.md)

### Examples · Serverless

[Source index](https://fal.ai/docs/llms.txt) · 22 links

- [open models](https://fal.ai/docs/documentation/serverless/open-models.md) · [deploy hugging face model](https://fal.ai/docs/examples/serverless/deploy-hugging-face-model.md) · [deploy models with custom containers](https://fal.ai/docs/examples/deploy-models-with-custom-containers.md) · [run comfyui visual](https://fal.ai/docs/examples/image-generation/run-comfyui-visual.md) · [deploy comfyui server](https://fal.ai/docs/examples/image-generation/deploy-comfyui-server.md) · [serve llm vllm sglang](https://fal.ai/docs/examples/serverless/serve-llm-vllm-sglang.md)
- [deploy text to image model](https://fal.ai/docs/examples/image-generation/deploy-text-to-image-model.md) · [deploy multi gpu inference](https://fal.ai/docs/examples/video-generation/deploy-multi-gpu-inference.md) · [deploy text to video model](https://fal.ai/docs/examples/video-generation/deploy-text-to-video-model.md) · [deploy wan lora training](https://fal.ai/docs/examples/image-generation/deploy-wan-lora-training.md) · [multi gpu video](https://fal.ai/docs/examples/serverless/multi-gpu-video.md) · [deploy realtime video restyle](https://fal.ai/docs/examples/video-generation/deploy-realtime-video-restyle.md)
- [deploy 3d progressive rendering](https://fal.ai/docs/examples/video-generation/deploy-3d-progressive-rendering.md) · [deploy text to speech model](https://fal.ai/docs/examples/audio-speech/deploy-text-to-speech-model.md) · [deploy text to music model](https://fal.ai/docs/examples/audio-speech/deploy-text-to-music-model.md) · [deploy realtime voice chat](https://fal.ai/docs/examples/audio-speech/deploy-realtime-voice-chat.md) · [deploy realtime world model](https://fal.ai/docs/examples/video-generation/deploy-realtime-world-model.md) · [deploy robot world model](https://fal.ai/docs/examples/video-generation/deploy-robot-world-model.md)
- [cut cold starts](https://fal.ai/docs/examples/serverless/cut-cold-starts.md) · [deploy from ci cd](https://fal.ai/docs/examples/serverless/deploy-from-ci-cd.md) · [deploy prometheus pushgateway](https://fal.ai/docs/examples/serverless/deploy-prometheus-pushgateway.md) · [model api reference.txt](https://fal.ai/docs/_llms/model-api-reference.txt)

### SDK Reference

[Source index](https://fal.ai/docs/llms.txt) · 1 links

- [api reference/index](https://fal.ai/docs/api-reference/index.md)

### SDK Reference · Client Libraries

[Source index](https://fal.ai/docs/llms.txt) · 20 links

- [client libraries/index](https://fal.ai/docs/api-reference/client-libraries/index.md) · [swift/index](https://fal.ai/docs/api-reference/client-libraries/swift/index.md) · [kotlin/index](https://fal.ai/docs/api-reference/client-libraries/kotlin/index.md) · [dart/index](https://fal.ai/docs/api-reference/client-libraries/dart/index.md) · [python/index](https://fal.ai/docs/api-reference/client-libraries/python/index.md) · [fal_client](https://fal.ai/docs/api-reference/client-libraries/python/fal_client.md)
- [javascript/index](https://fal.ai/docs/api-reference/client-libraries/javascript/index.md) · [auth](https://fal.ai/docs/api-reference/client-libraries/javascript/auth.md) · [client](https://fal.ai/docs/api-reference/client-libraries/javascript/client.md) · [config](https://fal.ai/docs/api-reference/client-libraries/javascript/config.md) · [middleware](https://fal.ai/docs/api-reference/client-libraries/javascript/middleware.md) · [queue](https://fal.ai/docs/api-reference/client-libraries/javascript/queue.md)
- [realtime](https://fal.ai/docs/api-reference/client-libraries/javascript/realtime.md) · [response](https://fal.ai/docs/api-reference/client-libraries/javascript/response.md) · [retry](https://fal.ai/docs/api-reference/client-libraries/javascript/retry.md) · [storage](https://fal.ai/docs/api-reference/client-libraries/javascript/storage.md) · [streaming](https://fal.ai/docs/api-reference/client-libraries/javascript/streaming.md) · [types.client](https://fal.ai/docs/api-reference/client-libraries/javascript/types.client.md)
- [types.common](https://fal.ai/docs/api-reference/client-libraries/javascript/types.common.md) · [utils](https://fal.ai/docs/api-reference/client-libraries/javascript/utils.md)

### SDK Reference · CLI Reference

[Source index](https://fal.ai/docs/llms.txt) · 25 links

- [cli/index](https://fal.ai/docs/api-reference/cli/index.md) · [installation](https://fal.ai/docs/api-reference/cli/installation.md) · [auth](https://fal.ai/docs/api-reference/cli/auth.md) · [deploy](https://fal.ai/docs/api-reference/cli/deploy.md) · [environments](https://fal.ai/docs/api-reference/cli/environments.md) · [files](https://fal.ai/docs/api-reference/cli/files.md)
- [run](https://fal.ai/docs/api-reference/cli/run.md) · [queue](https://fal.ai/docs/api-reference/cli/queue.md) · [keys](https://fal.ai/docs/api-reference/cli/keys.md) · [profile](https://fal.ai/docs/api-reference/cli/profile.md) · [secrets](https://fal.ai/docs/api-reference/cli/secrets.md) · [doctor](https://fal.ai/docs/api-reference/cli/doctor.md)
- [create](https://fal.ai/docs/api-reference/cli/create.md) · [runners](https://fal.ai/docs/api-reference/cli/runners.md) · [teams](https://fal.ai/docs/api-reference/cli/teams.md) · [api](https://fal.ai/docs/api-reference/cli/api.md) · [list](https://fal.ai/docs/api-reference/cli/apps/list.md) · [list rev](https://fal.ai/docs/api-reference/cli/apps/list-rev.md)
- [set rev](https://fal.ai/docs/api-reference/cli/apps/set-rev.md) · [rollout](https://fal.ai/docs/api-reference/cli/apps/rollout.md) · [scale](https://fal.ai/docs/api-reference/cli/apps/scale.md) · [runners](https://fal.ai/docs/api-reference/cli/apps/runners.md) · [gpus](https://fal.ai/docs/api-reference/cli/apps/gpus.md) · [delete](https://fal.ai/docs/api-reference/cli/apps/delete.md)
- [delete rev](https://fal.ai/docs/api-reference/cli/apps/delete-rev.md)

### SDK Reference · Python SDK

[Source index](https://fal.ai/docs/llms.txt) · 9 links

- [fal app reference](https://fal.ai/docs/api-reference/python-sdk/fal-app-reference.md) · [pyproject toml](https://fal.ai/docs/api-reference/python-sdk/pyproject-toml.md) · [client](https://fal.ai/docs/api-reference/python-sdk/client.md) · [api reference](https://fal.ai/docs/api-reference/python-sdk/api-reference.md) · [fal](https://fal.ai/docs/api-reference/python-sdk/fal.md) · [fal distributed](https://fal.ai/docs/api-reference/python-sdk/fal-distributed.md)
- [fal exceptions](https://fal.ai/docs/api-reference/python-sdk/fal-exceptions.md) · [fal toolkit](https://fal.ai/docs/api-reference/python-sdk/fal-toolkit.md) · [fal toolkit image nsfw filter](https://fal.ai/docs/api-reference/python-sdk/fal-toolkit-image-nsfw-filter.md)

### Inference API

[Source index](https://fal.ai/docs/llms.txt) · 1 links

- [inference api/index](https://fal.ai/docs/api-reference/inference-api/index.md)

### Inference API · Queue API

[Source index](https://fal.ai/docs/llms.txt) · 6 links

- [submit](https://fal.ai/docs/api-reference/inference-api/queue/submit.md) · [submit path](https://fal.ai/docs/api-reference/inference-api/queue/submit-path.md) · [status](https://fal.ai/docs/api-reference/inference-api/queue/status.md) · [status stream](https://fal.ai/docs/api-reference/inference-api/queue/status-stream.md) · [result](https://fal.ai/docs/api-reference/inference-api/queue/result.md) · [cancel](https://fal.ai/docs/api-reference/inference-api/queue/cancel.md)

### Inference API · Synchronous API

[Source index](https://fal.ai/docs/llms.txt) · 2 links

- [run](https://fal.ai/docs/api-reference/inference-api/sync/run.md) · [run path](https://fal.ai/docs/api-reference/inference-api/sync/run-path.md)

### Platform API

[Source index](https://fal.ai/docs/llms.txt) · 3 links

- [platform apis/index](https://fal.ai/docs/api-reference/platform-apis/index.md) · [platform apis/authentication](https://fal.ai/docs/api-reference/platform-apis/authentication.md) · [platform apis/openapi schema](https://fal.ai/docs/api-reference/platform-apis/openapi-schema.md)

### Platform API · API Endpoints

[Source index](https://fal.ai/docs/llms.txt) · 85 links

- [platform apis/meta](https://fal.ai/docs/api-reference/platform-apis/meta.md) · [platform apis/for models](https://fal.ai/docs/api-reference/platform-apis/for-models.md) · [v1/models](https://fal.ai/docs/platform-apis/v1/models.md) · [models/pricing](https://fal.ai/docs/platform-apis/v1/models/pricing.md) · [pricing/estimate](https://fal.ai/docs/platform-apis/v1/models/pricing/estimate.md) · [models/usage](https://fal.ai/docs/platform-apis/v1/models/usage.md)
- [models/billing events](https://fal.ai/docs/platform-apis/v1/models/billing-events.md) · [models/analytics](https://fal.ai/docs/platform-apis/v1/models/analytics.md) · [requests/by endpoint](https://fal.ai/docs/platform-apis/v1/models/requests/by-endpoint.md) · [requests/payloads](https://fal.ai/docs/platform-apis/v1/models/requests/payloads.md) · [platform apis/for assets](https://fal.ai/docs/api-reference/platform-apis/for-assets.md) · [v1/assets](https://fal.ai/docs/platform-apis/v1/assets.md)
- [assets/uploads](https://fal.ai/docs/platform-apis/v1/assets/uploads.md) · [assets/get](https://fal.ai/docs/platform-apis/v1/assets/get.md) · [assets/favorite](https://fal.ai/docs/platform-apis/v1/assets/favorite.md) · [assets/unfavorite](https://fal.ai/docs/platform-apis/v1/assets/unfavorite.md) · [assets/collections](https://fal.ai/docs/platform-apis/v1/assets/collections.md) · [collections/create](https://fal.ai/docs/platform-apis/v1/assets/collections/create.md)
- [collections/get](https://fal.ai/docs/platform-apis/v1/assets/collections/get.md) · [collections/update](https://fal.ai/docs/platform-apis/v1/assets/collections/update.md) · [collections/delete](https://fal.ai/docs/platform-apis/v1/assets/collections/delete.md) · [collections/favorite](https://fal.ai/docs/platform-apis/v1/assets/collections/favorite.md) · [collections/unfavorite](https://fal.ai/docs/platform-apis/v1/assets/collections/unfavorite.md) · [collections/assets](https://fal.ai/docs/platform-apis/v1/assets/collections/assets.md)
- [assets/add](https://fal.ai/docs/platform-apis/v1/assets/collections/assets/add.md) · [assets/remove](https://fal.ai/docs/platform-apis/v1/assets/collections/assets/remove.md) · [assets/characters](https://fal.ai/docs/platform-apis/v1/assets/characters.md) · [characters/create](https://fal.ai/docs/platform-apis/v1/assets/characters/create.md) · [characters/get](https://fal.ai/docs/platform-apis/v1/assets/characters/get.md) · [characters/update](https://fal.ai/docs/platform-apis/v1/assets/characters/update.md)
- [characters/delete](https://fal.ai/docs/platform-apis/v1/assets/characters/delete.md) · [characters/favorite](https://fal.ai/docs/platform-apis/v1/assets/characters/favorite.md) · [characters/unfavorite](https://fal.ai/docs/platform-apis/v1/assets/characters/unfavorite.md) · [assets/tags](https://fal.ai/docs/platform-apis/v1/assets/tags.md) · [tags/create](https://fal.ai/docs/platform-apis/v1/assets/tags/create.md) · [tags/set for asset](https://fal.ai/docs/platform-apis/v1/assets/tags/set-for-asset.md)
- [tags/update](https://fal.ai/docs/platform-apis/v1/assets/tags/update.md) · [tags/delete](https://fal.ai/docs/platform-apis/v1/assets/tags/delete.md) · [tags/list for asset](https://fal.ai/docs/platform-apis/v1/assets/tags/list-for-asset.md) · [tags/assign](https://fal.ai/docs/platform-apis/v1/assets/tags/assign.md) · [tags/unassign](https://fal.ai/docs/platform-apis/v1/assets/tags/unassign.md) · [platform apis/for storage](https://fal.ai/docs/api-reference/platform-apis/for-storage.md)
- [acl/get](https://fal.ai/docs/platform-apis/v1/storage/files/acl/get.md) · [acl/set](https://fal.ai/docs/platform-apis/v1/storage/files/acl/set.md) · [files/sign](https://fal.ai/docs/platform-apis/v1/storage/files/sign.md) · [settings/get](https://fal.ai/docs/platform-apis/v1/storage/settings/get.md) · [settings/update](https://fal.ai/docs/platform-apis/v1/storage/settings/update.md) · [platform apis/for workflows](https://fal.ai/docs/api-reference/platform-apis/for-workflows.md)
- [v1/workflows](https://fal.ai/docs/platform-apis/v1/workflows.md) · [workflows/create](https://fal.ai/docs/platform-apis/v1/workflows/create.md) · [workflows/get](https://fal.ai/docs/platform-apis/v1/workflows/get.md) · [platform apis/for serverless](https://fal.ai/docs/api-reference/platform-apis/for-serverless.md) · [apps/queue](https://fal.ai/docs/platform-apis/v1/serverless/apps/queue.md) · [apps/flush queue](https://fal.ai/docs/platform-apis/v1/serverless/apps/flush-queue.md)
- [apps/revisions](https://fal.ai/docs/platform-apis/v1/serverless/apps/revisions.md) · [serverless/metrics](https://fal.ai/docs/platform-apis/v1/serverless/metrics.md) · [serverless/analytics](https://fal.ai/docs/platform-apis/v1/serverless/analytics.md) · [serverless/usage](https://fal.ai/docs/platform-apis/v1/serverless/usage.md) · [requests/by endpoint](https://fal.ai/docs/platform-apis/v1/serverless/requests/by-endpoint.md) · [files/list](https://fal.ai/docs/platform-apis/v1/serverless/files/list.md)
- [list/directory](https://fal.ai/docs/platform-apis/v1/serverless/files/list/directory.md) · [file/download](https://fal.ai/docs/platform-apis/v1/serverless/files/file/download.md) · [file/upload from url](https://fal.ai/docs/platform-apis/v1/serverless/files/file/upload-from-url.md) · [file/upload local](https://fal.ai/docs/platform-apis/v1/serverless/files/file/upload-local.md) · [logs/history](https://fal.ai/docs/platform-apis/v1/serverless/logs/history.md) · [logs/stream](https://fal.ai/docs/platform-apis/v1/serverless/logs/stream.md)
- [platform apis/for compute](https://fal.ai/docs/api-reference/platform-apis/for-compute.md) · [instances/list](https://fal.ai/docs/platform-apis/v1/compute/instances/list.md) · [instances/get](https://fal.ai/docs/platform-apis/v1/compute/instances/get.md) · [instances/delete](https://fal.ai/docs/platform-apis/v1/compute/instances/delete.md) · [compute/metrics](https://fal.ai/docs/platform-apis/v1/compute/metrics.md) · [platform apis/for keys](https://fal.ai/docs/api-reference/platform-apis/for-keys.md)
- [keys/list](https://fal.ai/docs/platform-apis/v1/keys/list.md) · [keys/create](https://fal.ai/docs/platform-apis/v1/keys/create.md) · [keys/revoke](https://fal.ai/docs/platform-apis/v1/keys/revoke.md) · [platform apis/for accounts](https://fal.ai/docs/api-reference/platform-apis/for-accounts.md) · [account/billing](https://fal.ai/docs/platform-apis/v1/account/billing.md) · [account/focus](https://fal.ai/docs/platform-apis/v1/account/focus.md)
- [account/model access controls](https://fal.ai/docs/platform-apis/v1/account/model-access-controls.md) · [platform apis/for organization](https://fal.ai/docs/api-reference/platform-apis/for-organization.md) · [organization/teams](https://fal.ai/docs/platform-apis/v1/organization/teams.md) · [organization/usage](https://fal.ai/docs/platform-apis/v1/organization/usage.md) · [organization/focus](https://fal.ai/docs/platform-apis/v1/organization/focus.md) · [organization/billing events](https://fal.ai/docs/platform-apis/v1/organization/billing-events.md)
- [organization/audit events](https://fal.ai/docs/platform-apis/v1/organization/audit-events.md)

### OpenAPI Specs

[Source index](https://fal.ai/docs/llms.txt) · 3 links

- [queue.json](https://fal.ai/docs/api-reference/inference-api/openapi/queue.json) · [sync.json](https://fal.ai/docs/api-reference/inference-api/openapi/sync.json) · [openapi/v1.json](https://fal.ai/docs/api-reference/platform-apis/openapi/v1.json)

### Model API Reference

[Source index](https://fal.ai/docs/_llms/model-api-reference.txt) · 1 links

- [index](https://fal.ai/docs/model-api-reference/index.md)

### Model API Reference · Video Generation

[Source index](https://fal.ai/docs/_llms/model-api-reference.txt) · 60 links

- [overview](https://fal.ai/docs/model-api-reference/video-generation-api/overview.md) · [birefnet v2](https://fal.ai/docs/model-api-reference/video-generation-api/birefnet-v2.md) · [bria video](https://fal.ai/docs/model-api-reference/video-generation-api/bria-video.md) · [bytedance dreamactor](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-dreamactor.md) · [bytedance omnihuman](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-omnihuman.md) · [bytedance video stylize](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-video-stylize.md)
- [bytedance seedance v1 lite](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-v1-lite.md) · [bytedance seedance v1 pro fast](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-v1-pro-fast.md) · [bytedance seedance v1 pro image to video](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-v1-pro-image-to-video.md) · [bytedance seedance v1 pro text to video](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-v1-pro-text-to-video.md) · [bytedance seedance v1.5 pro](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-v1.5-pro.md) · [bytedance seedance 2.0 fast](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-2.0-fast.md)
- [bytedance seedance 2.0 image to video](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-2.0-image-to-video.md) · [bytedance seedance 2.0 reference to video](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-2.0-reference-to-video.md) · [bytedance seedance 2.0 text to video](https://fal.ai/docs/model-api-reference/video-generation-api/bytedance-seedance-2.0-text-to-video.md) · [kling video lipsync](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-lipsync.md) · [kling video ai avatar v2](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-ai-avatar-v2.md) · [kling video o1 image to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o1-image-to-video.md)
- [kling video o1 reference to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o1-reference-to-video.md) · [kling video o1 video to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o1-video-to-video.md) · [kling video o1 standard image to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o1-standard-image-to-video.md) · [kling video o1 standard reference to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o1-standard-reference-to-video.md) · [kling video o1 standard video to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o1-standard-video-to-video.md) · [kling video o3 pro image to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o3-pro-image-to-video.md)
- [kling video o3 pro reference to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o3-pro-reference-to-video.md) · [kling video o3 pro text to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o3-pro-text-to-video.md) · [kling video o3 pro video to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o3-pro-video-to-video.md) · [kling video o3 standard image to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o3-standard-image-to-video.md) · [kling video o3 standard reference to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o3-standard-reference-to-video.md) · [kling video o3 standard text to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o3-standard-text-to-video.md)
- [kling video o3 standard video to video](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-o3-standard-video-to-video.md) · [kling video v1 pro](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v1-pro.md) · [kling video v1 standard](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v1-standard.md) · [kling video v1.5 pro](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v1.5-pro.md) · [kling video v1.6 pro](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v1.6-pro.md) · [kling video v1.6 standard](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v1.6-standard.md)
- [kling video v2 master](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v2-master.md) · [kling video v2.1 master](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v2.1-master.md) · [kling video v2.1 pro](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v2.1-pro.md) · [kling video v2.1 standard](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v2.1-standard.md) · [kling video v2.5 turbo pro](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v2.5-turbo-pro.md) · [kling video v2.5 turbo standard](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v2.5-turbo-standard.md)
- [kling video v2.6 pro](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v2.6-pro.md) · [kling video v2.6 standard](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v2.6-standard.md) · [kling video v3 pro](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v3-pro.md) · [kling video v3 standard](https://fal.ai/docs/model-api-reference/video-generation-api/kling-video-v3-standard.md) · [seedvr upscale](https://fal.ai/docs/model-api-reference/video-generation-api/seedvr-upscale.md) · [sora 2 characters](https://fal.ai/docs/model-api-reference/video-generation-api/sora-2-characters.md)
- [sora 2 image to video](https://fal.ai/docs/model-api-reference/video-generation-api/sora-2-image-to-video.md) · [sora 2 text to video](https://fal.ai/docs/model-api-reference/video-generation-api/sora-2-text-to-video.md) · [sora 2 video to video](https://fal.ai/docs/model-api-reference/video-generation-api/sora-2-video-to-video.md) · [topaz upscale](https://fal.ai/docs/model-api-reference/video-generation-api/topaz-upscale.md) · [veo3.1](https://fal.ai/docs/model-api-reference/video-generation-api/veo3.1.md) · [veo3.1 extend video](https://fal.ai/docs/model-api-reference/video-generation-api/veo3.1-extend-video.md)
- [veo3.1 fast](https://fal.ai/docs/model-api-reference/video-generation-api/veo3.1-fast.md) · [veo3.1 first last frame to video](https://fal.ai/docs/model-api-reference/video-generation-api/veo3.1-first-last-frame-to-video.md) · [veo3.1 image to video](https://fal.ai/docs/model-api-reference/video-generation-api/veo3.1-image-to-video.md) · [veo3.1 lite](https://fal.ai/docs/model-api-reference/video-generation-api/veo3.1-lite.md) · [veo3.1 reference to video](https://fal.ai/docs/model-api-reference/video-generation-api/veo3.1-reference-to-video.md) · [xai grok imagine video](https://fal.ai/docs/model-api-reference/video-generation-api/xai-grok-imagine-video.md)

### Model API Reference · Image Generation

[Source index](https://fal.ai/docs/_llms/model-api-reference.txt) · 60 links

- [overview](https://fal.ai/docs/model-api-reference/image-generation-api/overview.md) · [birefnet](https://fal.ai/docs/model-api-reference/image-generation-api/birefnet.md) · [florence 2 large](https://fal.ai/docs/model-api-reference/image-generation-api/florence-2-large.md) · [flux 2 pro](https://fal.ai/docs/model-api-reference/image-generation-api/flux-2-pro.md) · [flux lora](https://fal.ai/docs/model-api-reference/image-generation-api/flux-lora.md) · [gemini 3 pro image preview](https://fal.ai/docs/model-api-reference/image-generation-api/gemini-3-pro-image-preview.md)
- [gpt image 1.5](https://fal.ai/docs/model-api-reference/image-generation-api/gpt-image-1.5.md) · [imageutils](https://fal.ai/docs/model-api-reference/image-generation-api/imageutils.md) · [nano banana](https://fal.ai/docs/model-api-reference/image-generation-api/nano-banana.md) · [nano banana 2](https://fal.ai/docs/model-api-reference/image-generation-api/nano-banana-2.md) · [nano banana pro](https://fal.ai/docs/model-api-reference/image-generation-api/nano-banana-pro.md) · [bria background](https://fal.ai/docs/model-api-reference/image-generation-api/bria-background.md)
- [bria embed product](https://fal.ai/docs/model-api-reference/image-generation-api/bria-embed-product.md) · [bria eraser](https://fal.ai/docs/model-api-reference/image-generation-api/bria-eraser.md) · [bria expand](https://fal.ai/docs/model-api-reference/image-generation-api/bria-expand.md) · [bria fibo](https://fal.ai/docs/model-api-reference/image-generation-api/bria-fibo.md) · [bria fibo edit](https://fal.ai/docs/model-api-reference/image-generation-api/bria-fibo-edit.md) · [bria fibo lite](https://fal.ai/docs/model-api-reference/image-generation-api/bria-fibo-lite.md)
- [bria genfill](https://fal.ai/docs/model-api-reference/image-generation-api/bria-genfill.md) · [bria product shot](https://fal.ai/docs/model-api-reference/image-generation-api/bria-product-shot.md) · [bria reimagine](https://fal.ai/docs/model-api-reference/image-generation-api/bria-reimagine.md) · [bria replace background](https://fal.ai/docs/model-api-reference/image-generation-api/bria-replace-background.md) · [bria text to image](https://fal.ai/docs/model-api-reference/image-generation-api/bria-text-to-image.md) · [bytedance dreamina v3.1](https://fal.ai/docs/model-api-reference/image-generation-api/bytedance-dreamina-v3.1.md)
- [bytedance seedream v3](https://fal.ai/docs/model-api-reference/image-generation-api/bytedance-seedream-v3.md) · [bytedance seedream v4](https://fal.ai/docs/model-api-reference/image-generation-api/bytedance-seedream-v4.md) · [bytedance seedream v4.5](https://fal.ai/docs/model-api-reference/image-generation-api/bytedance-seedream-v4.5.md) · [bytedance seedream v5 lite](https://fal.ai/docs/model-api-reference/image-generation-api/bytedance-seedream-v5-lite.md) · [flux dev](https://fal.ai/docs/model-api-reference/image-generation-api/flux-dev.md) · [flux krea](https://fal.ai/docs/model-api-reference/image-generation-api/flux-krea.md)
- [flux schnell](https://fal.ai/docs/model-api-reference/image-generation-api/flux-schnell.md) · [flux srpo](https://fal.ai/docs/model-api-reference/image-generation-api/flux-srpo.md) · [flux pro v1](https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-v1.md) · [flux pro v1.1](https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-v1.1.md) · [flux pro v1.1 ultra](https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-v1.1-ultra.md) · [flux pro v1.1 ultra finetuned](https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-v1.1-ultra-finetuned.md)
- [flux pro kontext](https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-kontext.md) · [flux pro kontext max](https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-kontext-max.md) · [flux pro kontext multi](https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-kontext-multi.md) · [flux pro kontext text to image](https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-kontext-text-to-image.md) · [ideogram character](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-character.md) · [ideogram upscale](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-upscale.md)
- [ideogram v3](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-v3.md) · [ideogram v2](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-v2.md) · [ideogram v2 edit](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-v2-edit.md) · [ideogram v2 remix](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-v2-remix.md) · [ideogram v2 turbo](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-v2-turbo.md) · [ideogram v2a](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-v2a.md)
- [ideogram v2a remix](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-v2a-remix.md) · [ideogram v2a turbo](https://fal.ai/docs/model-api-reference/image-generation-api/ideogram-v2a-turbo.md) · [seedvr upscale image](https://fal.ai/docs/model-api-reference/image-generation-api/seedvr-upscale-image.md) · [topaz upscale](https://fal.ai/docs/model-api-reference/image-generation-api/topaz-upscale.md) · [xai grok imagine image](https://fal.ai/docs/model-api-reference/image-generation-api/xai-grok-imagine-image.md) · [z image base](https://fal.ai/docs/model-api-reference/image-generation-api/z-image-base.md)
- [z image turbo](https://fal.ai/docs/model-api-reference/image-generation-api/z-image-turbo.md) · [z image turbo controlnet](https://fal.ai/docs/model-api-reference/image-generation-api/z-image-turbo-controlnet.md) · [z image turbo image to image](https://fal.ai/docs/model-api-reference/image-generation-api/z-image-turbo-image-to-image.md) · [z image turbo inpaint](https://fal.ai/docs/model-api-reference/image-generation-api/z-image-turbo-inpaint.md) · [z image turbo lora](https://fal.ai/docs/model-api-reference/image-generation-api/z-image-turbo-lora.md) · [z image turbo tiling](https://fal.ai/docs/model-api-reference/image-generation-api/z-image-turbo-tiling.md)

### Model API Reference · Audio

[Source index](https://fal.ai/docs/_llms/model-api-reference.txt) · 6 links

- [overview](https://fal.ai/docs/model-api-reference/audio-api/overview.md) · [whisper](https://fal.ai/docs/model-api-reference/audio-api/whisper.md) · [kling video create voice](https://fal.ai/docs/model-api-reference/audio-api/kling-video-create-voice.md) · [kling video v1](https://fal.ai/docs/model-api-reference/audio-api/kling-video-v1.md) · [kling video video to audio](https://fal.ai/docs/model-api-reference/audio-api/kling-video-video-to-audio.md) · [xai tts](https://fal.ai/docs/model-api-reference/audio-api/xai-tts.md)

### Model API Reference · Vision

[Source index](https://fal.ai/docs/_llms/model-api-reference.txt) · 4 links

- [overview](https://fal.ai/docs/model-api-reference/vision-api/overview.md) · [florence 2 large](https://fal.ai/docs/model-api-reference/vision-api/florence-2-large.md) · [imageutils](https://fal.ai/docs/model-api-reference/vision-api/imageutils.md) · [openrouter router](https://fal.ai/docs/model-api-reference/vision-api/openrouter-router.md)

### Model API Reference · 3D

[Source index](https://fal.ai/docs/_llms/model-api-reference.txt) · 7 links

- [overview](https://fal.ai/docs/model-api-reference/3d-api/overview.md) · [trellis](https://fal.ai/docs/model-api-reference/3d-api/trellis.md) · [trellis 2](https://fal.ai/docs/model-api-reference/3d-api/trellis-2.md) · [hunyuan 3d v3.1 part](https://fal.ai/docs/model-api-reference/3d-api/hunyuan-3d-v3.1-part.md) · [hunyuan 3d v3.1 pro](https://fal.ai/docs/model-api-reference/3d-api/hunyuan-3d-v3.1-pro.md) · [hunyuan 3d v3.1 rapid](https://fal.ai/docs/model-api-reference/3d-api/hunyuan-3d-v3.1-rapid.md)
- [hunyuan 3d v3.1 smart topology](https://fal.ai/docs/model-api-reference/3d-api/hunyuan-3d-v3.1-smart-topology.md)

## HTTP operation checklist

The published specifications contained **98 method and path pairs** on the review date. All are verification targets. For each method capture the source schema revision, accepted and rejected inputs, authentication scope, expected status and payload, side effects, timeout handling and recovery. Count synchronous and queue paths separately. Test status streaming, realtime sockets, uploads, signed callbacks and request replay in addition to simple HTTP results.

### fal.run

[Official schema](https://fal.ai/docs/api-reference/inference-api/openapi/sync.json) · 2 operations on 2 paths

| Relative path | Methods to verify |
|---|---|
| `/{owner}/{app}` | POST |
| `/{owner}/{app}/{path}` | POST |

### queue.fal.run

[Official schema](https://fal.ai/docs/api-reference/inference-api/openapi/queue.json) · 6 operations on 6 paths

| Relative path | Methods to verify |
|---|---|
| `/{owner}/{app}` | POST |
| `/{owner}/{app}/{path}` | POST |
| `/{owner}/{app}/requests/{request_id}/status` | GET |
| `/{owner}/{app}/requests/{request_id}/status/stream` | GET |
| `/{owner}/{app}/requests/{request_id}` | GET |
| `/{owner}/{app}/requests/{request_id}/cancel` | PUT |

### api.fal.ai/v1

[Official schema](https://fal.ai/docs/api-reference/platform-apis/openapi/v1.json) · 90 operations on 69 paths

| Relative path | Methods to verify |
|---|---|
| `/models/insights` | GET |
| `/models` | GET |
| `/models/pricing` | GET |
| `/models/pricing/estimate` | POST |
| `/models/usage` | GET |
| `/models/analytics` | GET |
| `/models/billing-events` | GET |
| `/models/requests/{request_id}/payloads` | DELETE |
| `/models/requests/by-endpoint` | GET |
| `/models/requests/search` | GET |
| `/workflows` | GET, POST |
| `/workflows/{username}/{workflow_name}` | GET |
| `/assets` | GET |
| `/assets/collections` | GET, POST |
| `/assets/collections/{collection_id}` | GET, PATCH, DELETE |
| `/assets/collections/{collection_id}/hierarchy` | GET |
| `/assets/collections/{collection_id}/favorite` | POST |
| `/assets/collections/{collection_id}/unfavorite` | POST |
| `/assets/collections/{collection_id}/move` | POST |
| `/assets/collections/{collection_id}/assets` | GET, POST, DELETE |
| `/assets/characters` | GET, POST |
| `/assets/characters/{character_id}` | PATCH, GET, DELETE |
| `/assets/characters/{character_id}/favorite` | POST |
| `/assets/characters/{character_id}/unfavorite` | POST |
| `/assets/entities` | GET, POST |
| `/assets/entities/{entity_id}` | GET, PATCH, DELETE |
| `/assets/tags` | GET, POST, PUT |
| `/assets/tags/{tag_id}` | PATCH, DELETE |
| `/assets/uploads` | POST |
| `/assets/{asset_id}` | GET |
| `/assets/{asset_id}/lineage` | GET |
| `/assets/favorite` | POST |
| `/assets/unfavorite` | POST |
| `/assets/{asset_id}/tags` | GET |
| `/assets/tags/{tag_id}/assign` | POST, DELETE |
| `/storage/files/acl` | GET, PUT |
| `/storage/files/sign` | POST |
| `/storage/settings` | GET, PUT |
| `/serverless/analytics` | GET |
| `/serverless/apps` | GET |
| `/serverless/apps/{owner}/{name}/queue` | GET, DELETE |
| `/serverless/apps/{owner}/{name}/runners/history` | GET |
| `/serverless/apps/{owner}/{name}/events` | GET |
| `/serverless/apps/{owner}/{name}/revisions` | GET |
| `/serverless/files/list` | GET |
| `/serverless/files/list/{dir}` | GET |
| `/serverless/files/file/{file}` | GET |
| `/serverless/files/file/url/{file}` | POST |
| `/serverless/files/file/local/{target_path}` | POST |
| `/serverless/metrics` | GET |
| `/serverless/logs/history` | POST |
| `/serverless/logs/stream` | POST |
| `/serverless/requests/by-endpoint` | GET |
| `/serverless/usage` | GET |
| `/compute/metrics` | GET |
| `/compute/instances` | GET |
| `/compute/instances/{id}` | GET, DELETE |
| `/keys` | GET, POST |
| `/keys/{key_id}/revoke` | POST |
| `/keys/{key_id}` | DELETE (deprecated) |
| `/account/billing` | GET |
| `/account/focus` | GET |
| `/account/model-access-controls` | GET |
| `/organization/audit-events` | GET |
| `/organization/billing-events` | GET |
| `/organization/focus` | GET |
| `/organization/teams` | GET |
| `/organization/usage` | GET |
| `/meta` | GET |

## Connector guide

The [public fal MCP page](https://fal.ai/mcp) informed the placement of the connector bar, setup panels, examples and FAQ. The [local page stylesheet](../web/src/connectors/style.css) requests the two static poster images from the reference CDN at runtime and provides a color fallback. These images remain third-party material outside the code license. Replace those URLs with your own cleared artwork for a fully self-hosted edition. The connection guide links to the provider’s external setup flow. The local process uses [the MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) with [its own tools](../runtime/mcp.mjs).

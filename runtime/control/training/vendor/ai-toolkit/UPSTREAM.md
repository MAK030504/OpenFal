# AI Toolkit

[ostris/ai-toolkit at 0f955ad8f92bad6edab81dc33e7e7cdd942aaa4e](https://github.com/ostris/ai-toolkit/tree/0f955ad8f92bad6edab81dc33e7e7cdd942aaa4e) · MIT, Ostris, LLC. See LICENSE.

The CLI, pip manifests, example under config/examples, toolkit/job.py, jobs,
sd_trainer and diffusion_models/z_image Python sources are unmodified. The
Linux installer copies these sources into a private environment on the GPU
machine. It checks out the remaining toolkit helpers, model registry, flex2
and configuration from the same commit. The web UI, manager, unrelated
trainers, notebooks, artwork, model weights and training data are omitted.

The image-only installation applies image.patch to the checkout to omit the
Mutagen music metadata dependency. The adapter fills the upstream LoRA example
with local folders and paired captions, uses the Z-Image settings from
extensions_built_in/diffusion_models/ui.tsx and replaces the example prompts.
No Hub publishing, cloud logs or remote datasets. Only setup needs the network.

The model is [Tongyi-MAI/Z-Image](https://huggingface.co/Tongyi-MAI/Z-Image/tree/04cc4abb7c5069926f75c9bfde9ef43d49423021)
(Apache-2.0). Keep the original model licence with any redistributed weights.
The Apple Silicon and hosted trainers have separate job formats.

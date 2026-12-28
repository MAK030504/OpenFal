# OpenFal public screen inventory

29 December 2026 · [Current build and screenshots](local-screen-check.md) · [Comparison notes](verification.md)

A follow-up compared the public [home](https://fal.ai/), [tools directory](https://fal.ai/tools), [upscaler](https://fal.ai/tools/image-upscaler) and [model reference](https://fal.ai/models/fal-ai/flux/schnell/api) with the local desktop and phone layouts. See the [route map](screen-map.md#tool-pages-and-model-reference) for the generator pages. The older automated landmarks below can miss client-rendered controls.

28 December 2026 · [Screen map](screen-map.md) · [Runtime choices](runtime-options.md)

This is a comparison checklist. Each row is open until the corresponding local page passes a visual and interaction review. A public page responding to a request proves neither sign-in access nor local feature support.

Chrome sampled public pages at 1440 × 900 without login. Images and videos were blocked in this layout pass. The first visible header, main region, semantic sections, navigation, headings, tab lists and footer were measured after a short load. Geometry may change with content or fonts. Overlapping or nested landmarks count separately. Transparent backgrounds inherit the surrounding surface. Text excerpts are shortened to identify controls.

| Public path | HTTP | Landmarks | Named controls |
|---|---:|---:|---:|
| [/](https://fal.ai/) | 200 | 30 | 0 |
| [/dashboard](https://fal.ai/dashboard) | 200 | 0 | 0 |
| [/enterprise-hub](https://fal.ai/enterprise-hub) | 200 | 21 | 4 |
| [/explore](https://fal.ai/explore) | 200 | 0 | 0 |
| [/mcp](https://fal.ai/mcp) | 200 | 28 | 10 |
| [/models/fal-ai/flux/schnell](https://fal.ai/models/fal-ai/flux/schnell) | 200 | 10 | 18 |
| [/models/fal-ai/flux/schnell/api](https://fal.ai/models/fal-ai/flux/schnell/api) | 200 | 0 | 0 |
| [/models/fal-ai/flux/schnell/examples](https://fal.ai/models/fal-ai/flux/schnell/examples) | 200 | 0 | 0 |
| [/models/fal-ai/flux/schnell/mcp](https://fal.ai/models/fal-ai/flux/schnell/mcp) | 200 | 10 | 15 |
| [/pricing](https://fal.ai/pricing) | 200 | 16 | 51 |
| [/sandbox](https://fal.ai/sandbox) | 200 | 0 | 0 |
| [/serverless](https://fal.ai/serverless) | 200 | 38 | 0 |
| [/training](https://fal.ai/training) | 404 | 0 | 0 |
| [/workflows](https://fal.ai/workflows) | 200 | 5 | 1 |
| [/worlds](https://fal.ai/worlds) | 200 | 6 | 0 |

## /

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| MAIN |  | 0,0,1440,6631 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,0,1440,800 · 13.7143px rgb(255, 255, 255) on rgb(64, 55, 0) |
| H1 | Create and build with | 69,298,557,146 · 80.9999px rgb(153, 237, 255) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,800,1440,188 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,988,1440,911 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Access, deploy and train | 69,1056,823,106 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,1899,1440,1041 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Explore 1500+ state of | 69,1967,823,106 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Explore all models | 69,2318,218,25 · 27.4286px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | H3 Max | 75,2632,98,25 · 27.4286px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Seedance 2.5 | 444,2632,161,25 · 27.4286px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Meshy 7.1 | 812,2632,115,25 · 27.4286px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Flux 3 Image Edit | 1181,2632,206,25 · 27.4286px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | GPT Image 2.6 | 1550,2632,178,25 · 27.4286px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | MiniMax H3 | 1919,2632,153,25 · 27.4286px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,2939,1440,1205 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Why choose fal? | 69,3008,823,53 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Lightning-fast inference for diffusion | 83,3131,315,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | On-demand GPUs, serverless deployments | 682,3131,307,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Built for developers | 83,3630,139,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | RTX, H100s, H200s, B200s | 682,3630,355,31 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,4144,1440,1260 · 13.7143px rgb(255, 255, 255) on rgb(0, 0, 0) |
| H2 | Built for enterprise scale | 69,4240,823,53 · 59.1429px rgb(255, 255, 255) on rgba(0, 0, 0, 0) |
| H3 | SOC 2 &amp; enterprise | 69,4626,549,89 · 42px rgb(255, 255, 255) on rgba(0, 0, 0, 0) |
| H3 | Usage-based or reserved pricing | 69,4798,549,89 · 42px rgb(255, 255, 255) on rgba(0, 0, 0, 0) |
| H3 | Forward-deployed generative media experts | 69,4969,549,89 · 42px rgb(255, 255, 255) on rgba(0, 0, 0, 0) |
| H3 | Private model endpoints | 69,5140,643,45 · 42px rgb(255, 255, 255) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,5404,1440,1226 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Build, deploy, and train | 86,6232,823,49 · 54px rgb(64, 55, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,6631,1440,537 · 13.7143px rgb(0, 0, 0) on rgb(255, 196, 216) |

## /dashboard

Redirected to [/login](https://fal.ai/login).

No visible landmarks measured. Check for redirects, authentication, loading or a different route.


## /enterprise-hub

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| MAIN |  | 0,0,1440,5033 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,0,1440,597 · 13.7143px rgb(255, 255, 255) on rgb(87, 24, 192) |
| H1 | Generative media for enterprise. | 69,208,1029,146 · 80.9998px rgb(255, 255, 255) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,597,1440,188 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,784,1440,667 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| DIV |  | 69,925,1303,37 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,1451,1440,1747 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Enterprise Solutions | 69,1520,823,53 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Powerful generative media APIs | 83,1747,227,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Private model hosting | 682,1747,155,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Inference and training kernels | 83,2238,211,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Foundational model research | 682,2238,207,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | SOC2 Certification | 83,2728,137,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,3198,1440,966 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Increased data privacy | 69,3442,549,45 · 42px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Enhanced security | 69,3642,549,45 · 42px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Single sign-on (SSO) | 69,3822,549,45 · 42px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | User management | 69,3982,643,45 · 42px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,4164,1440,869 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Ready to build with | 69,4239,886,49 · 53.9999px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,5033,1440,537 · 13.7143px rgb(0, 0, 0) on rgb(255, 196, 216) |

### Controls to exercise

- [ ] Quora
- [ ] Genspark
- [ ] Bria
- [ ] Layer

## /explore

No visible landmarks measured. Check for redirects, authentication, loading or a different route.


## /mcp

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| MAIN |  | 0,0,1440,4832 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,0,1440,656 · 13.7143px rgb(0, 0, 0) on rgb(229, 236, 231) |
| H1 | Create with fal MCP | 69,154,700,219 · 80.9998px rgb(64, 55, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,656,1440,1256 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 69,724,1303,1154 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Connect fal to your | 69,724,1303,53 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| DIV |  | 69,899,1155,45 · 13.7143px rgb(0, 0, 0) on rgb(229, 236, 231) |
| H3 | Add fal to ChatGPT | 86,974,500,43 · 20.5714px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Read the MCP docs | 294,1598,774,29 · 29.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | MCP &amp; connectors | 294,1709,774,29 · 29.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Join the fal Discord | 294,1820,774,29 · 29.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,1912,1440,1167 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 69,1946,1303,1099 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | What your agent can | 69,1946,1303,106 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Compare models for your | 83,2199,217,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Check cost first | 682,2199,113,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Build a creative workflow | 83,2653,179,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Find and reuse your | 682,2653,187,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,3079,1440,587 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 69,3114,1303,519 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | What will you make? | 69,3114,1303,53 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Examples | 69,3261,402,81 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,3667,1440,701 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 69,3701,1303,632 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | FAQ | 69,3715,1303,53 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,4368,1440,464 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Build with the fastest | 86,4419,823,97 · 53.9999px rgb(64, 55, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,4832,1440,537 · 13.7143px rgb(0, 0, 0) on rgb(255, 196, 216) |

### Controls to exercise

- [ ] ChatGPT
- [ ] Claude
- [ ] Grok Bot
- [ ] Cursor
- [ ] Replit
- [ ] Muse
- [ ] Devin
- [ ] Instinct
- [ ] Coding agents
- [ ] Any MCP client

## /models/fal-ai/flux/schnell

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| HEADER |  | 0,32,1440,48 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| NAV |  | 44,32,459,48 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| MAIN |  | 0,80,1440,5329 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H1 | fal-ai/flux/schnell | 16,96,288,32 · 20px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| DIV |  | 16,234,300,40 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Input | 33,310,36,24 · 16px rgb(32, 32, 32) on rgba(0, 0, 0, 0) |
| H2 | Result | 753,310,44,24 · 16px rgb(32, 32, 32) on rgba(0, 0, 0, 0) |
| H3 | What would you like | 753,886,654,24 · 16px rgb(32, 32, 32) on rgba(0, 0, 0, 0) |
| H3 | Readme | 41,1120,1358,32 · 20px lab(8.11897 0.811279 -12.254) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,5489,1440,537 · 13.7143px rgb(0, 0, 0) on rgb(255, 196, 216) |

### Controls to exercise

- [ ] Dismiss Meta Muse Video 2 offer
- [ ] Products
- [ ] Resources
- [ ] Copy
- [ ] Model endpoint
- [ ] Onboard your agent: copy a setup prompt for your coding agent
- [ ] More agent options
- [ ] Playground
- [ ] API
- [ ] Examples
- [ ] MCP
- [ ] Form
- [ ] Write your prompt here...
- [ ] More
- [ ] Reset
- [ ] Preview
- [ ] JSON
- [ ] Download

## /models/fal-ai/flux/schnell/api

No visible landmarks measured. Check for redirects, authentication, loading or a different route.


## /models/fal-ai/flux/schnell/examples

No visible landmarks measured. Check for redirects, authentication, loading or a different route.


## /models/fal-ai/flux/schnell/mcp

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| HEADER |  | 0,32,1440,48 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| NAV |  | 44,32,459,48 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| MAIN |  | 0,80,1440,1549 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H1 | fal-ai/flux/schnell | 16,96,288,32 · 20px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| DIV |  | 16,234,300,40 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | FLUX.1 (schnell) MCP setup | 336,321,768,28 · 18px rgb(32, 32, 32) on rgba(0, 0, 0, 0) |
| H3 | Set up every coding | 356,975,728,20 · 14px rgb(32, 32, 32) on rgba(0, 0, 0, 0) |
| H3 | Try your first generation | 356,1251,728,20 · 14px rgb(32, 32, 32) on rgba(0, 0, 0, 0) |
| H3 | Active MCP account | 356,1453,728,20 · 14px rgb(32, 32, 32) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,1709,1440,537 · 13.7143px rgb(0, 0, 0) on rgb(255, 196, 216) |

### Controls to exercise

- [ ] Dismiss Meta Muse Video 2 offer
- [ ] Products
- [ ] Resources
- [ ] Copy
- [ ] Model endpoint
- [ ] Onboard your agent: copy a setup prompt for your coding agent
- [ ] More agent options
- [ ] Playground
- [ ] API
- [ ] Examples
- [ ] MCP
- [ ] Copy MCP installer
- [ ] Copy MCP installer for Windows
- [ ] Copy generation prompt
- [ ] How account selection works

## /pricing

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| MAIN |  | 0,0,1440,6656 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,0,1440,597 · 13.7143px rgb(0, 0, 0) on rgb(255, 196, 216) |
| H1 | Fast, reliable, and cost-efficient. | 69,266,1029,73 · 80.9999px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,597,1440,188 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,784,1440,835 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Serverless &amp; Compute Pricing | 69,853,823,53 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Competitive pricing for custom | 69,961,306,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,1620,1440,4538 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Model APIs Pricing | 69,1688,823,53 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Video Models | 69,1796,94,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Image Models | 69,2951,98,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Audio Models | 69,4220,95,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | 3D Models | 69,5175,75,16 · 16.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,6157,1440,498 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Build with the fastest | 86,6209,823,97 · 54px rgb(64, 55, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,6656,1440,537 · 13.7143px rgb(0, 0, 0) on rgb(255, 196, 216) |

### Controls to exercise

- [ ] Sort by GPU
- [ ] Sort by VRAM
- [ ] Sort by List Price
- [ ] Sort by As low as
- [ ] Sort by Model
- [ ] Sort by Price
- [ ] Sort by Example run
- [ ] Sort by Per $1
- [ ] Rates by resolution: 720p $0.17 / second, 1080p $0.29 / second, 1440p $0
- [ ] resolution
- [ ] Rates by resolution: 768p $0.08 / second, 480p $0.05 / second, 1080p $0.
- [ ] Rates by resolution: 768p $0.04 / second, 480p $0.025 / second, 1080p $0
- [ ] Rates by audio: audio $0.17 / second, no audio $0.11 / second, custom vo
- [ ] Example run: audio on, custom voice off
- [ ] audio
- [ ] Per $1: audio on, custom voice off
- [ ] Rates by audio: audio $0.13 / second, no audio $0.084 / second, custom v
- [ ] Show more
- [ ] Rates: output image tokens $0.000034 / output image token, input image t
- [ ] Example run · 1 image: 1,024 output image tokens $0.035, 1,024 input ima
- [ ] Per $1: Each image costs $0.043, Images per $1 23.09, Whole images 23
- [ ] Rates by resolution: 1K $0.08 / image, 0.5K $0.06 / image, 2K $0.12 / im
- [ ] Per $1: Each image costs $0.08, Images per $1 12.5, Whole images 12, res
- [ ] Rates by resolution: 1K $0.048 / image, 0.75K $0.041 / image, 1.5K $0.07
- [ ] Per $1: Each image costs $0.048, Images per $1 20.83, Whole images 20, r
- [ ] Rates: output image tokens $0.00003 / output image token, input image to
- [ ] Example run · 1 image: 7,024 output image tokens $0.21, 1,024 input imag
- [ ] Per $1: Each image costs $0.22, Images per $1 4.56, Whole images 4
- [ ] Per $1: Each image costs $0.04, Images per $1 25, Whole images 25
- [ ] Rates: output image tokens $0.00003 / output image token, input text tok
- [ ] Example run · 1 image: 4,815 output image tokens $0.14, 34 input text to
- [ ] Per $1: Each image costs $0.14, Images per $1 6.91, Whole images 6
- [ ] Rates by resolution: 1K $0.15 / image, 2K $0.15 / image, 4K $0.30 / imag
- [ ] Per $1: Each image costs $0.15, Images per $1 6.67, Whole images 6, reso
- [ ] Per $1: Each image costs $0.04, Images per $1 25.13, Whole images 25
- [ ] Price: texture standard, geometry standard, mode triangle
- [ ] Example run: texture standard, geometry standard, mode triangle
- [ ] Per $1: texture standard, geometry standard, mode triangle
- [ ] Rates by pbr: no pbr $0.50 / generation, pbr $0.70 / generation, mode im
- [ ] Example run: pbr off, mode image, texture standard, geometry standard
- [ ] pbr
- [ ] Per $1: pbr off, mode image, texture standard, geometry standard
- [ ] Rates by pbr: no pbr $0.50 / generation, pbr $0.70 / generation, texture
- [ ] Example run: pbr off, texture standard, geometry standard
- [ ] Per $1: pbr off, texture standard, geometry standard
- [ ] Price: geometry 1024
- [ ] Example run: geometry 1024
- [ ] Per $1: geometry 1024
- [ ] Rates by texture: standard $1.20 / generation, none $0.80 / generation
- [ ] texture
- [ ] Rates by texture: standard $0.60 / generation, none $0.40 / generation

## /sandbox

No visible landmarks measured. Check for redirects, authentication, loading or a different route.


## /serverless

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| H1 | The inference platform for | 240,123,960,173 · 96px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| MAIN |  | 219,578,1002,762 · 13.7143px rgb(26, 26, 26) on rgba(255, 255, 255, 0.055) |
| SECTION |  | 236,595,968,229 · 13.7143px rgb(26, 26, 26) on rgb(255, 255, 255) |
| SECTION |  | 236,834,316,249 · 13.7143px rgb(26, 26, 26) on rgb(255, 255, 255) |
| SECTION |  | 562,834,316,249 · 13.7143px rgb(26, 26, 26) on rgb(255, 255, 255) |
| SECTION |  | 888,835,316,249 · 13.7143px rgb(26, 26, 26) on rgb(255, 255, 255) |
| SECTION |  | 236,1094,968,230 · 13.7143px rgb(26, 26, 26) on rgb(255, 255, 255) |
| H2 | Everything you need to | 304,1643,717,110 · 54.8571px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Pay for what runs | 330,6402,428,55 · 54.8571px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,6716,1440,851 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Inference infrastructure that keeps | 10,8470,741,110 · 54.8571px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Optimized in production, every | 32,8922,451,106 · 48px rgb(153, 237, 255) on rgba(0, 0, 0, 0) |
| H3 | Evergreen by necessity | 32,9215,576,53 · 48px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Trusted by teams building | 32,9456,576,106 · 48px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Purpose-built for every media | 69,9750,741,110 · 54.8571px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Video | 262,10012,207,74 · 82.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Realtime | 118,10098,305,74 · 82.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Comfy UI | 262,10184,337,74 · 82.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | World-Models | 406,10270,508,74 · 82.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | 3D | 334,10356,109,74 · 82.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | LoRA Training | 435,10442,493,74 · 82.2857px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Try live endpoints, built | 10,10591,683,106 · 59.1429px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Explore all models | 10,10762,218,25 · 27.4286px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | Our first customer was | 322,11359,425,110 · 54.8571px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Inference runtime is born | 322,11549,720,35 · 32px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | 100+ models deployed | 322,11700,720,35 · 32px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Expanded to realtime and | 322,11851,720,35 · 32px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Multi-GPU and next-gen hardware | 322,12001,720,35 · 32px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | World Model Accelerator | 322,12152,720,35 · 32px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | FAQ | 144,12394,1152,55 · 54.8571px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | What is serverless inference? | 144,12507,313,29 · 24px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | What’s the best platform | 144,12768,577,29 · 24px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | Which platform has the | 144,13051,851,29 · 24px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | How am I billed | 144,13245,330,29 · 24px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H3 | How easy is it | 144,13416,518,29 · 24px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,13778,1440,484 · 13.7143px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H2 | We built fal Serverless | 86,13864,823,49 · 54px rgb(64, 55, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,14262,1440,537 · 13.7143px rgb(0, 0, 0) on rgb(255, 196, 216) |

## /training

No visible landmarks measured. Check for redirects, authentication, loading or a different route.


## /workflows

Redirected to [/login](https://fal.ai/login).

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| HEADER |  | 0,0,1440,64 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| NAV |  | 1131,18,293,28 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| MAIN |  | 16,64,696,756 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H1 | Welcome to fal | 164,354,400,27 · 36px rgb(32, 32, 32) on rgba(0, 0, 0, 0) |
| FOOTER |  | 16,820,696,64 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |

### Controls to exercise

- [ ] Use SSO

## /worlds

| Element | Short identifier | x, y, width, height in px · type size, foreground and background |
|---|---|---|
| MAIN |  | 0,0,1440,4358 · 16px rgb(0, 0, 0) on rgb(255, 255, 255) |
| SECTION |  | 0,0,1440,743 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| H1 | Worlds | 7,368,1408,375 · 475.2px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| SECTION |  | 0,428,1440,3930 · 16px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| FOOTER |  | 10,843,1420,47 · 27.5933px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |
| NAV |  | 1210,843,220,47 · 27.5933px rgb(0, 0, 0) on rgba(0, 0, 0, 0) |

## Additional destinations

These same-host paths were found in links. They include content, docs and dynamic records. They are unverified candidates for separate review, not a count of unique app screens.

- [ ] [/agent](https://fal.ai/agent)
- [ ] [/api/auth/v2/connect/github](https://fal.ai/api/auth/v2/connect/github)
- [ ] [/api/auth/v2/connect/google](https://fal.ai/api/auth/v2/connect/google)
- [ ] [/api/auth/v2/connect/microsoft](https://fal.ai/api/auth/v2/connect/microsoft)
- [ ] [/api/openapi/queue/openapi.json](https://fal.ai/api/openapi/queue/openapi.json)
- [ ] [/blog](https://fal.ai/blog)
- [ ] [/careers](https://fal.ai/careers)
- [ ] [/case-studies](https://fal.ai/case-studies)
- [ ] [/case-studies/autohdr](https://fal.ai/case-studies/autohdr)
- [ ] [/case-studies/bria](https://fal.ai/case-studies/bria)
- [ ] [/case-studies/dream-labs](https://fal.ai/case-studies/dream-labs)
- [ ] [/case-studies/facetune](https://fal.ai/case-studies/facetune)
- [ ] [/case-studies/genspark](https://fal.ai/case-studies/genspark)
- [ ] [/case-studies/layer](https://fal.ai/case-studies/layer)
- [ ] [/case-studies/quora](https://fal.ai/case-studies/quora)
- [ ] [/changelog](https://fal.ai/changelog)
- [ ] [/contact-sales](https://fal.ai/contact-sales)
- [ ] [/docs/api-reference/platform-apis/for-serverless](https://fal.ai/docs/api-reference/platform-apis/for-serverless)
- [ ] [/docs/documentation](https://fal.ai/docs/documentation)
- [ ] [/docs/documentation/compute](https://fal.ai/docs/documentation/compute)
- [ ] [/docs/documentation/deployment/deploy-to-production](https://fal.ai/docs/documentation/deployment/deploy-to-production)
- [ ] [/docs/documentation/deployment/machine-types](https://fal.ai/docs/documentation/deployment/machine-types)
- [ ] [/docs/documentation/deployment/scale-your-application](https://fal.ai/docs/documentation/deployment/scale-your-application)
- [ ] [/docs/documentation/development/migrate-external-docker-server](https://fal.ai/docs/documentation/development/migrate-external-docker-server)
- [ ] [/docs/documentation/development/migrate-from-modal](https://fal.ai/docs/documentation/development/migrate-from-modal)
- [ ] [/docs/documentation/development/migrate-from-replicate](https://fal.ai/docs/documentation/development/migrate-from-replicate)
- [ ] [/docs/documentation/development/migrate-from-runpod](https://fal.ai/docs/documentation/development/migrate-from-runpod)
- [ ] [/docs/documentation/development/migrating-to-fal](https://fal.ai/docs/documentation/development/migrating-to-fal)
- [ ] [/docs/documentation/development/use-custom-container-image](https://fal.ai/docs/documentation/development/use-custom-container-image)
- [ ] [/docs/documentation/development/use-persistent-storage](https://fal.ai/docs/documentation/development/use-persistent-storage)
- [ ] [/docs/documentation/serverless](https://fal.ai/docs/documentation/serverless)
- [ ] [/docs/documentation/serverless/faq](https://fal.ai/docs/documentation/serverless/faq)
- [ ] [/docs/documentation/serverless/observability/app-analytics](https://fal.ai/docs/documentation/serverless/observability/app-analytics)
- [ ] [/docs/documentation/serverless/observability/exporting-metrics](https://fal.ai/docs/documentation/serverless/observability/exporting-metrics)
- [ ] [/docs/documentation/serverless/observability/slack-notifications](https://fal.ai/docs/documentation/serverless/observability/slack-notifications)
- [ ] [/docs/documentation/serverless/optimizations/cold-start-scaling](https://fal.ai/docs/documentation/serverless/optimizations/cold-start-scaling)
- [ ] [/docs/documentation/serverless/optimizations/flashpack](https://fal.ai/docs/documentation/serverless/optimizations/flashpack)
- [ ] [/docs/documentation/serverless/optimizations/optimize-cold-starts](https://fal.ai/docs/documentation/serverless/optimizations/optimize-cold-starts)
- [ ] [/docs/documentation/serverless/optimizations/optimize-startup-with-compiled-caches](https://fal.ai/docs/documentation/serverless/optimizations/optimize-startup-with-compiled-caches)
- [ ] [/docs/documentation/serverless/pricing](https://fal.ai/docs/documentation/serverless/pricing)
- [ ] [/docs/documentation/setting-up/mcp](https://fal.ai/docs/documentation/setting-up/mcp)
- [ ] [/docs/examples/image-generation/deploy-wan-lora-training](https://fal.ai/docs/examples/image-generation/deploy-wan-lora-training)
- [ ] [/docs/examples/image-generation/run-comfyui-visual](https://fal.ai/docs/examples/image-generation/run-comfyui-visual)
- [ ] [/docs/examples/video-generation/deploy-3d-progressive-rendering](https://fal.ai/docs/examples/video-generation/deploy-3d-progressive-rendering)
- [ ] [/docs/examples/video-generation/deploy-realtime-video-to-video-model](https://fal.ai/docs/examples/video-generation/deploy-realtime-video-to-video-model)
- [ ] [/docs/examples/video-generation/deploy-realtime-world-model](https://fal.ai/docs/examples/video-generation/deploy-realtime-world-model)
- [ ] [/docs/examples/video-generation/deploy-text-to-video-model](https://fal.ai/docs/examples/video-generation/deploy-text-to-video-model)
- [ ] [/enterprise](https://fal.ai/enterprise)
- [ ] [/events](https://fal.ai/events)
- [ ] [/explore/alibaba](https://fal.ai/explore/alibaba)
- [ ] [/explore/best-image-models](https://fal.ai/explore/best-image-models)
- [ ] [/explore/black-forest-labs](https://fal.ai/explore/black-forest-labs)
- [ ] [/explore/bytedance](https://fal.ai/explore/bytedance)
- [ ] [/explore/elevenlabs](https://fal.ai/explore/elevenlabs)
- [ ] [/explore/google](https://fal.ai/explore/google)
- [ ] [/explore/kling](https://fal.ai/explore/kling)
- [ ] [/explore/meta](https://fal.ai/explore/meta)
- [ ] [/explore/openai](https://fal.ai/explore/openai)
- [ ] [/explore/worlds](https://fal.ai/explore/worlds)
- [ ] [/explore/xai](https://fal.ai/explore/xai)
- [ ] [/flux-3-max](https://fal.ai/flux-3-max)
- [ ] [/gen-media-report-volume-2](https://fal.ai/gen-media-report-volume-2)
- [ ] [/gpt-image-2.6](https://fal.ai/gpt-image-2.6)
- [ ] [/grants](https://fal.ai/grants)
- [ ] [/grok-imagine-free](https://fal.ai/grok-imagine-free)
- [ ] [/happy-wan](https://fal.ai/happy-wan)
- [ ] [/inference](https://fal.ai/inference)
- [ ] [/kling-4](https://fal.ai/kling-4)
- [ ] [/krea-3](https://fal.ai/krea-3)
- [ ] [/learn](https://fal.ai/learn)
- [ ] [/legal](https://fal.ai/legal)
- [ ] [/legal/privacy-policy](https://fal.ai/legal/privacy-policy)
- [ ] [/legal/terms-of-service](https://fal.ai/legal/terms-of-service)
- [ ] [/legal/trust-and-safety](https://fal.ai/legal/trust-and-safety)
- [ ] [/login](https://fal.ai/login)
- [ ] [/ltx-2.5](https://fal.ai/ltx-2.5)
- [ ] [/minimax-h3-max](https://fal.ai/minimax-h3-max)
- [ ] [/models/alibaba/wan-3.0-prime/image-to-video](https://fal.ai/models/alibaba/wan-3.0-prime/image-to-video)
- [ ] [/models/alibaba/wan-3.0/image-to-video](https://fal.ai/models/alibaba/wan-3.0/image-to-video)
- [ ] [/models/alibaba/wan-3.0/reference-to-video](https://fal.ai/models/alibaba/wan-3.0/reference-to-video)
- [ ] [/models/blackforestlabs/flux-3-max/image-to-video](https://fal.ai/models/blackforestlabs/flux-3-max/image-to-video)
- [ ] [/models/blackforestlabs/flux-3-max/text-to-video](https://fal.ai/models/blackforestlabs/flux-3-max/text-to-video)
- [ ] [/models/blackforestlabs/flux-3/edit-image](https://fal.ai/models/blackforestlabs/flux-3/edit-image)
- [ ] [/models/blackforestlabs/flux-3/text-to-image](https://fal.ai/models/blackforestlabs/flux-3/text-to-image)
- [ ] [/models/bria/fibo-2/edit](https://fal.ai/models/bria/fibo-2/edit)
- [ ] [/models/bytedance/seed-audio-1.0](https://fal.ai/models/bytedance/seed-audio-1.0)
- [ ] [/models/bytedance/seed-audio-1.5/text-to-audio](https://fal.ai/models/bytedance/seed-audio-1.5/text-to-audio)
- [ ] [/models/bytedance/seedance-2.0/fast/image-to-video](https://fal.ai/models/bytedance/seedance-2.0/fast/image-to-video)
- [ ] [/models/bytedance/seedance-2.0/fast/reference-to-video](https://fal.ai/models/bytedance/seedance-2.0/fast/reference-to-video)
- [ ] [/models/bytedance/seedance-2.0/fast/text-to-video](https://fal.ai/models/bytedance/seedance-2.0/fast/text-to-video)
- [ ] [/models/bytedance/seedance-2.0/mini/image-to-video](https://fal.ai/models/bytedance/seedance-2.0/mini/image-to-video)
- [ ] [/models/bytedance/seedance-2.0/mini/reference-to-video](https://fal.ai/models/bytedance/seedance-2.0/mini/reference-to-video)
- [ ] [/models/bytedance/seedance-2.0/mini/text-to-video](https://fal.ai/models/bytedance/seedance-2.0/mini/text-to-video)
- [ ] [/models/bytedance/seedance-2.5/image-to-video](https://fal.ai/models/bytedance/seedance-2.5/image-to-video)
- [ ] [/models/bytedance/seedance-2.5/reference-to-video](https://fal.ai/models/bytedance/seedance-2.5/reference-to-video)
- [ ] [/models/bytedance/seedream/v5/pro/edit](https://fal.ai/models/bytedance/seedream/v5/pro/edit)
- [ ] [/models/bytedance/seedream/v5/pro/text-to-image](https://fal.ai/models/bytedance/seedream/v5/pro/text-to-image)
- [ ] [/models/cassetteai/music-generator](https://fal.ai/models/cassetteai/music-generator)
- [ ] [/models/fal-ai/ace-step/prompt-to-audio](https://fal.ai/models/fal-ai/ace-step/prompt-to-audio)
- [ ] [/models/fal-ai/bria/background/remove](https://fal.ai/models/fal-ai/bria/background/remove)
- [ ] [/models/fal-ai/bytedance/seedance/v1/pro/fast/image-to-video](https://fal.ai/models/fal-ai/bytedance/seedance/v1/pro/fast/image-to-video)
- [ ] [/models/fal-ai/bytedance/seedream/v4.5/edit](https://fal.ai/models/fal-ai/bytedance/seedream/v4.5/edit)
- [ ] [/models/fal-ai/bytedance/seedream/v4.5/text-to-image](https://fal.ai/models/fal-ai/bytedance/seedream/v4.5/text-to-image)
- [ ] [/models/fal-ai/chatterbox/speech-to-speech](https://fal.ai/models/fal-ai/chatterbox/speech-to-speech)
- [ ] [/models/fal-ai/chatterbox/text-to-speech](https://fal.ai/models/fal-ai/chatterbox/text-to-speech)
- [ ] [/models/fal-ai/creatify/aurora](https://fal.ai/models/fal-ai/creatify/aurora)
- [ ] [/models/fal-ai/film](https://fal.ai/models/fal-ai/film)
- [ ] [/models/fal-ai/flux-2](https://fal.ai/models/fal-ai/flux-2)
- [ ] [/models/fal-ai/flux-2/edit](https://fal.ai/models/fal-ai/flux-2/edit)
- [ ] [/models/fal-ai/flux-2/flash](https://fal.ai/models/fal-ai/flux-2/flash)
- [ ] [/models/fal-ai/flux-2/flash/edit](https://fal.ai/models/fal-ai/flux-2/flash/edit)
- [ ] [/models/fal-ai/flux-2/klein/realtime](https://fal.ai/models/fal-ai/flux-2/klein/realtime)
- [ ] [/models/fal-ai/flux-lora](https://fal.ai/models/fal-ai/flux-lora)
- [ ] [/models/fal-ai/flux-lora-fast-training](https://fal.ai/models/fal-ai/flux-lora-fast-training)
- [ ] [/models/fal-ai/flux-lora/image-to-image](https://fal.ai/models/fal-ai/flux-lora/image-to-image)
- [ ] [/models/fal-ai/flux/dev](https://fal.ai/models/fal-ai/flux/dev)
- [ ] [/models/fal-ai/flux/dev/image-to-image](https://fal.ai/models/fal-ai/flux/dev/image-to-image)
- [ ] [/models/fal-ai/heygen/avatar4/image-to-video](https://fal.ai/models/fal-ai/heygen/avatar4/image-to-video)
- [ ] [/models/fal-ai/hunyuan-3d/v3.1/pro/image-to-3d](https://fal.ai/models/fal-ai/hunyuan-3d/v3.1/pro/image-to-3d)
- [ ] [/models/fal-ai/hunyuan-3d/v3.1/pro/text-to-3d](https://fal.ai/models/fal-ai/hunyuan-3d/v3.1/pro/text-to-3d)
- [ ] [/models/fal-ai/hunyuan-3d/v3.1/rapid/image-to-3d](https://fal.ai/models/fal-ai/hunyuan-3d/v3.1/rapid/image-to-3d)
- [ ] [/models/fal-ai/hunyuan-3d/v3.1/rapid/text-to-3d](https://fal.ai/models/fal-ai/hunyuan-3d/v3.1/rapid/text-to-3d)
- [ ] [/models/fal-ai/hunyuan-motion](https://fal.ai/models/fal-ai/hunyuan-motion)
- [ ] [/models/fal-ai/hunyuan3d-v3/image-to-3d](https://fal.ai/models/fal-ai/hunyuan3d-v3/image-to-3d)
- [ ] [/models/fal-ai/hunyuan3d-v3/text-to-3d](https://fal.ai/models/fal-ai/hunyuan3d-v3/text-to-3d)
- [ ] [/models/fal-ai/hunyuan3d/v2/multi-view](https://fal.ai/models/fal-ai/hunyuan3d/v2/multi-view)
- [ ] [/models/fal-ai/hyper3d/rodin](https://fal.ai/models/fal-ai/hyper3d/rodin)
- [ ] [/models/fal-ai/hyper3d/rodin/v2](https://fal.ai/models/fal-ai/hyper3d/rodin/v2)
- [ ] [/models/fal-ai/hyper3d/rodin/v2.5](https://fal.ai/models/fal-ai/hyper3d/rodin/v2.5)
- [ ] [/models/fal-ai/hyper3d/rodin/v2.5/text-to-3d](https://fal.ai/models/fal-ai/hyper3d/rodin/v2.5/text-to-3d)
- [ ] [/models/fal-ai/index-tts-2/text-to-speech](https://fal.ai/models/fal-ai/index-tts-2/text-to-speech)
- [ ] [/models/fal-ai/inworld-tts](https://fal.ai/models/fal-ai/inworld-tts)
- [ ] [/models/fal-ai/kling-video/o3/pro/image-to-video](https://fal.ai/models/fal-ai/kling-video/o3/pro/image-to-video)
- [ ] [/models/fal-ai/kling-video/o3/pro/reference-to-video](https://fal.ai/models/fal-ai/kling-video/o3/pro/reference-to-video)
- [ ] [/models/fal-ai/kling-video/o3/pro/video-to-video/edit](https://fal.ai/models/fal-ai/kling-video/o3/pro/video-to-video/edit)
- [ ] [/models/fal-ai/kling-video/o3/standard/image-to-video](https://fal.ai/models/fal-ai/kling-video/o3/standard/image-to-video)
- [ ] [/models/fal-ai/kling-video/o3/standard/reference-to-video](https://fal.ai/models/fal-ai/kling-video/o3/standard/reference-to-video)
- [ ] [/models/fal-ai/kling-video/o3/standard/text-to-video](https://fal.ai/models/fal-ai/kling-video/o3/standard/text-to-video)
- [ ] [/models/fal-ai/kling-video/o3/standard/video-to-video/edit](https://fal.ai/models/fal-ai/kling-video/o3/standard/video-to-video/edit)
- [ ] [/models/fal-ai/kling-video/v2.5-turbo/pro/image-to-video](https://fal.ai/models/fal-ai/kling-video/v2.5-turbo/pro/image-to-video)
- [ ] [/models/fal-ai/kling-video/v2.6/pro/image-to-video](https://fal.ai/models/fal-ai/kling-video/v2.6/pro/image-to-video)
- [ ] [/models/fal-ai/kling-video/v2.6/pro/text-to-video](https://fal.ai/models/fal-ai/kling-video/v2.6/pro/text-to-video)
- [ ] [/models/fal-ai/kling-video/v3/pro/image-to-video](https://fal.ai/models/fal-ai/kling-video/v3/pro/image-to-video)
- [ ] [/models/fal-ai/kling-video/v3/pro/text-to-video](https://fal.ai/models/fal-ai/kling-video/v3/pro/text-to-video)
- [ ] [/models/fal-ai/kling-video/v3/standard/image-to-video](https://fal.ai/models/fal-ai/kling-video/v3/standard/image-to-video)
- [ ] [/models/fal-ai/kling-video/v3/standard/text-to-video](https://fal.ai/models/fal-ai/kling-video/v3/standard/text-to-video)
- [ ] [/models/fal-ai/kokoro/american-english](https://fal.ai/models/fal-ai/kokoro/american-english)
- [ ] [/models/fal-ai/lyria3/pro](https://fal.ai/models/fal-ai/lyria3/pro)
- [ ] [/models/fal-ai/meshy/rigging](https://fal.ai/models/fal-ai/meshy/rigging)
- [ ] [/models/fal-ai/meshy/v6/image-to-3d](https://fal.ai/models/fal-ai/meshy/v6/image-to-3d)
- [ ] [/models/fal-ai/meshy/v6/multi-image-to-3d](https://fal.ai/models/fal-ai/meshy/v6/multi-image-to-3d)
- [ ] [/models/fal-ai/meshy/v6/text-to-3d](https://fal.ai/models/fal-ai/meshy/v6/text-to-3d)
- [ ] [/models/fal-ai/minimax-music/v2](https://fal.ai/models/fal-ai/minimax-music/v2)
- [ ] [/models/fal-ai/minimax/speech-02-hd](https://fal.ai/models/fal-ai/minimax/speech-02-hd)
- [ ] [/models/fal-ai/minimax/speech-02-turbo](https://fal.ai/models/fal-ai/minimax/speech-02-turbo)
- [ ] [/models/fal-ai/minimax/speech-2.8-hd](https://fal.ai/models/fal-ai/minimax/speech-2.8-hd)
- [ ] [/models/fal-ai/minimax/speech-2.8-turbo](https://fal.ai/models/fal-ai/minimax/speech-2.8-turbo)
- [ ] [/models/fal-ai/moondream-next/detection](https://fal.ai/models/fal-ai/moondream-next/detection)
- [ ] [/models/fal-ai/nano-banana](https://fal.ai/models/fal-ai/nano-banana)
- [ ] [/models/fal-ai/nano-banana-2](https://fal.ai/models/fal-ai/nano-banana-2)
- [ ] [/models/fal-ai/nano-banana-2/edit](https://fal.ai/models/fal-ai/nano-banana-2/edit)
- [ ] [/models/fal-ai/nano-banana-pro](https://fal.ai/models/fal-ai/nano-banana-pro)
- [ ] [/models/fal-ai/nano-banana-pro/edit](https://fal.ai/models/fal-ai/nano-banana-pro/edit)
- [ ] [/models/fal-ai/nano-banana/edit](https://fal.ai/models/fal-ai/nano-banana/edit)
- [ ] [/models/fal-ai/pixverse/v6/extend](https://fal.ai/models/fal-ai/pixverse/v6/extend)
- [ ] [/models/fal-ai/pixverse/v6/image-to-video](https://fal.ai/models/fal-ai/pixverse/v6/image-to-video)
- [ ] [/models/fal-ai/pixverse/v6/text-to-video](https://fal.ai/models/fal-ai/pixverse/v6/text-to-video)
- [ ] [/models/fal-ai/sam-3/3d-body](https://fal.ai/models/fal-ai/sam-3/3d-body)
- [ ] [/models/fal-ai/sam-3/3d-objects](https://fal.ai/models/fal-ai/sam-3/3d-objects)
- [ ] [/models/fal-ai/sam-3/image](https://fal.ai/models/fal-ai/sam-3/image)
- [ ] [/models/fal-ai/sana](https://fal.ai/models/fal-ai/sana)
- [ ] [/models/fal-ai/seedvr/upscale/image](https://fal.ai/models/fal-ai/seedvr/upscale/image)
- [ ] [/models/fal-ai/trellis](https://fal.ai/models/fal-ai/trellis)
- [ ] [/models/fal-ai/trellis-2](https://fal.ai/models/fal-ai/trellis-2)
- [ ] [/models/fal-ai/trellis/multi](https://fal.ai/models/fal-ai/trellis/multi)
- [ ] [/models/fal-ai/veo3.1/fast](https://fal.ai/models/fal-ai/veo3.1/fast)
- [ ] [/models/fal-ai/veo3.1/fast/first-last-frame-to-video](https://fal.ai/models/fal-ai/veo3.1/fast/first-last-frame-to-video)
- [ ] [/models/fal-ai/veo3.1/fast/image-to-video](https://fal.ai/models/fal-ai/veo3.1/fast/image-to-video)
- [ ] [/models/fal-ai/z-image/turbo](https://fal.ai/models/fal-ai/z-image/turbo)
- [ ] [/models/google/nano-banana-2.1](https://fal.ai/models/google/nano-banana-2.1)
- [ ] [/models/google/nano-banana-2.1/edit](https://fal.ai/models/google/nano-banana-2.1/edit)
- [ ] [/models/meshy/v7.1/image-to-3d](https://fal.ai/models/meshy/v7.1/image-to-3d)
- [ ] [/models/meta/muse-video-2/text-to-video](https://fal.ai/models/meta/muse-video-2/text-to-video)
- [ ] [/models/microsoft/mai-image-2.7/edit](https://fal.ai/models/microsoft/mai-image-2.7/edit)
- [ ] [/models/minimax/h3-max-turbo/image-to-video](https://fal.ai/models/minimax/h3-max-turbo/image-to-video)
- [ ] [/models/minimax/h3-max-turbo/text-to-video](https://fal.ai/models/minimax/h3-max-turbo/text-to-video)
- [ ] [/models/minimax/h3-max/image-to-video](https://fal.ai/models/minimax/h3-max/image-to-video)
- [ ] [/models/minimax/h3-max/reference-to-video](https://fal.ai/models/minimax/h3-max/reference-to-video)
- [ ] [/models/minimax/h3-max/text-to-video](https://fal.ai/models/minimax/h3-max/text-to-video)
- [ ] [/models/minimax/h3/text-to-video](https://fal.ai/models/minimax/h3/text-to-video)
- [ ] [/models/openai/gpt-image-2](https://fal.ai/models/openai/gpt-image-2)
- [ ] [/models/openai/gpt-image-2.5/flare/text-to-image](https://fal.ai/models/openai/gpt-image-2.5/flare/text-to-image)
- [ ] [/models/openai/gpt-image-2/edit](https://fal.ai/models/openai/gpt-image-2/edit)
- [ ] [/models/sonilo/v1.1/text-to-music](https://fal.ai/models/sonilo/v1.1/text-to-music)
- [ ] [/models/sonilo/v1.1/text-to-sound-effects](https://fal.ai/models/sonilo/v1.1/text-to-sound-effects)
- [ ] [/models/tripo3d/h3.1/image-to-3d](https://fal.ai/models/tripo3d/h3.1/image-to-3d)
- [ ] [/models/tripo3d/h3.1/multiview-to-3d](https://fal.ai/models/tripo3d/h3.1/multiview-to-3d)
- [ ] [/models/tripo3d/h3.1/text-to-3d](https://fal.ai/models/tripo3d/h3.1/text-to-3d)
- [ ] [/models/tripo3d/p1/image-to-3d](https://fal.ai/models/tripo3d/p1/image-to-3d)
- [ ] [/models/tripo3d/tripo/v2.5/image-to-3d](https://fal.ai/models/tripo3d/tripo/v2.5/image-to-3d)
- [ ] [/models/tripo3d/tripo/v2.5/multiview-to-3d](https://fal.ai/models/tripo3d/tripo/v2.5/multiview-to-3d)
- [ ] [/models/veed/fabric-1.0](https://fal.ai/models/veed/fabric-1.0)
- [ ] [/models/veed/video-background-removal/fast](https://fal.ai/models/veed/video-background-removal/fast)
- [ ] [/models/xai/grok-imagine-video/image-to-video](https://fal.ai/models/xai/grok-imagine-video/image-to-video)
- [ ] [/models/xai/grok-imagine-video/reference-to-video](https://fal.ai/models/xai/grok-imagine-video/reference-to-video)
- [ ] [/models/xai/grok-imagine-video/text-to-video](https://fal.ai/models/xai/grok-imagine-video/text-to-video)
- [ ] [/models/xai/grok-imagine-video/v1.5/image-to-video](https://fal.ai/models/xai/grok-imagine-video/v1.5/image-to-video)
- [ ] [/models/xai/tts/v1](https://fal.ai/models/xai/tts/v1)
- [ ] [/nano-banana-2.1](https://fal.ai/nano-banana-2.1)
- [ ] [/nano-banana-3](https://fal.ai/nano-banana-3)
- [ ] [/pixverse-v6](https://fal.ai/pixverse-v6)
- [ ] [/plugins](https://fal.ai/plugins)
- [ ] [/qwen-image-3](https://fal.ai/qwen-image-3)
- [ ] [/report-content](https://fal.ai/report-content)
- [ ] [/seedance-2.5](https://fal.ai/seedance-2.5)
- [ ] [/seedream-5.0](https://fal.ai/seedream-5.0)
- [ ] [/serverless/demo/apps/overview](https://fal.ai/serverless/demo/apps/overview)
- [ ] [/tools](https://fal.ai/tools)
- [ ] [/tools/ai-video-generator](https://fal.ai/tools/ai-video-generator)
- [ ] [/tools/background-remover](https://fal.ai/tools/background-remover)
- [ ] [/tools/image-extender](https://fal.ai/tools/image-extender)
- [ ] [/tools/image-upscaler](https://fal.ai/tools/image-upscaler)
- [ ] [/verify](https://fal.ai/verify)

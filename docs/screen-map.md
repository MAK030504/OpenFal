# OpenFal screen map

## Setup and media

| Route | Controls | Implementation |
|---|---|---|
| `#setup`, `#setup/manual` | Automatic Z-Image Turbo recommendation on compatible hardware, manual models, optional downloads and provider setup | [Chooser](../web/src/chooser.js), [model selection](../web/src/model-choice.js), [launcher](../runtime/launch.mjs) |
| `#playground/comfyui` | Installed model, prompt, shape and detail, Run, download and history | [Full-size local run](real-runs/README.md#a-full-size-image-on-apple-silicon), [saved pictures](history/README.md) |
| `#speech`, `#speech/british` | Prompt and voice at left, speech waveform and download on the right | [Speech worker](../web/src/media/speech-worker.js) |
| `#audio` | File input, selection playback, trim, fade and WAV export | [Waveform editor](../web/src/media/audio.js) |
| `#mesh` | GLB or photo, orbit camera, depth preview, PNG and GLB export | [3D viewer](../web/src/media/mesh.js) |

[Media modules](../web/src/media/index.js) check contract version 1 before mounting. Speech, depth inference and rendering are independently replaceable. [Usage and source libraries](creator-workflows.md#speech-audio-and-depth).

## Workflow views

Open `#workflows` for the canvas or phone steps. The toolbar saves, imports and exports the graph. Output nodes show the rendered file. The execution log reports failed, skipped and reused nodes.

| Route prefix | Template suffixes | Behavior |
|---|---|---|
| `#workflows/` | `sprite`, `talk`, `story` | Make a pixel badge, spoken message or narrated picture in the browser. See the [saved runs](real-runs/README.md) and [narrated MP4](real-runs/story.mp4). |
| `#workflows/` | `postcard`, `clip` | Save a picture and caption video from a shared branch, or encode a caption sequence. See [video workflows](creator-workflows.md#build-a-video-workflow). |
| `#workflows/` | `localEdit`, `wan`, `ltx` | Use an installed model through ComfyUI for an edit or an animation. |
| `#workflows/` | `pair`, `film` | Combine [two pictures](../web/src/workflows/together.json) or assemble a [short film](../web/src/workflows/local-film.json). Animation requires Wan. An end-to-end native video run remains pending. |
| `#workflows/` | `movie`, `remix` | Animate or edit a picture through a provider. Charges may apply. |

The [template registry](../web/src/workflows/graph.js) defines the routes. See [workflow versions](workflow-versions.md) for instructions on reopening or publishing a saved graph.

## Tool pages and model reference

The [directory](review/tools.md) links 16 tools from `#tools`. The [main image generator](tools-layout/ai-image-generator.md) and [three other image generators](tools-layout/image-models.md) put the prompt and reference picker next to the result. The result follows the form on phones. The [video review](tools-layout/video-generators.md) covers all eight video pages at 1440 and 390 pixels.

| Local route prefix | Suffixes |
|---|---|
| `#tools/` for [photo editing](review/photo-editors.md) | `background-remover`, `image-upscaler`, `image-extender`, `resize-image` |
| `#tools/` for general video editors | `ugc`, `ai-video-generator`, `text-to-video` |
| `#tools/` for image generators | `ai-image-generator`, `minimax-h3-image`, `kling-image-4`, `mai-image-2.7` |
| `#tools/` for video generators | `flux-video`, `grok-imagine-free`, `minimax-h3-max`, `seedance-2.0-free`, `seedance-2.5-free` |
| `#detail/<encoded endpoint>/` | `playground`, `api`, `examples`, `mcp` |

The API page has a desktop section index and a compact section picker on phones. The language control updates the first request and queued examples. **llms.txt** downloads the public contract. See [generator behavior](creator-workflows.md#choose-a-generator) for source media and cost controls.

## Additional routes

The Resources menu opens `#catalog-guide` for searchable tutorials and `#release-notes` for changes to this implementation. Choose a category or search, then follow an article to the relevant editor. The [upscaler](creator-workflows.md#enlarge-an-image) supports both a browser model and the local GPU.

In **Image Extender**, choose **Generate on my computer** under **Fill** to expand a photo with an installed model. See the [verified local extension](real-runs/README.md#extending-the-teapot). Browser fills also support blur, transparency and solid colors.

On the five named video pages, **Model options and cost estimate** holds the engine selector, notebook and Playground review controls. Grok requires a starting picture. The other four accept an optional first frame. The three general video editors have a model selector and a review button. UGC also has a carousel, a photo input and a downloadable caption preview.

Each video editor shares its prompt with [browser and local video tools](creator-workflows.md#make-a-video). The browser can encode captions with photos and a soundtrack. The [Wan panel](../web/src/tools/wan-panel.js) accepts up to one reference image and can check the computer before download. The [LTX panel](../web/src/tools/video.js) supports a first and last frame. The Colab handoff passes text and a starting-image flag. The user supplies that picture in the notebook.

## Implemented screens

29 December 2026 · [Compare models, edit a workflow, export a notebook and set up MCP](creator-workflows.md). The public connection guide uses `#connectors`. The paired console uses `#mcp`.

See [directory, browser tools and queue](verification.md#directory-browser-tools-and-queue) for the current public comparison. The [capture index](local-screen-check.md) includes named filters for every curated collection and lab. The [model modules guide](model-modules.md) explains how to change each data source or widget.

## From discovery to request

[Public layout measurements](public-screen-inventory.md) · [Module plan](reuse-research.md) · [Sources](reuse-sources.md) · [Execution options](runtime-options.md)

The discovery and operator tables below record design targets based on public views and official screenshots. Private account views and their error handling remain unverified.

```text
Explore → model + operation → Playground | API | Examples | MCP
                               Input form  | Preview / JSON
                               Settings    | Status / request ID
                               Reset · Run | Download / reuse
                                              ↓
                         History → inspect request → repeat / create workflow
```

Public desktop pages and first-party guide screenshots supplied the observations below. Some pages only exposed their initial loading structure. Names and visibility of tabs vary between signed-out and account views.

| Screen | Visible structure | Behavior to reproduce |
|---|---|---|
| [Explore](https://fal.ai/explore) | Top product navigation, wide featured model with two actions and slide indicators, then full-width search and task shortcuts. Model tiles were placeholders. | Search by task or endpoint, filter by execution source, preserve query and scroll position when returning from a model. |
| [Model detail](https://fal.ai/models/fal-ai/flux/schnell) | Endpoint identifier with copy icon, operation selector, short summary, tags, schema and agent actions. Tabs divide the page below. | Changing operation replaces the schema, validates retained inputs and updates the shareable URL. Keep API examples and playground on the same revision. |
| [Playground](https://fal.ai/docs/documentation/model-apis/playground) | Light two-column view. Form selector, prompt, settings, Reset and Run on left. Status, preview/JSON toggle and download on right. Signed-out live view asks for sign-in. | Let local demos run without credentials. Validate an edited JSON request against the same schema. Keep the last successful result visible through a failed retry. |
| [API tab](https://fal.ai/models/fal-ai/flux/schnell/api) | Same endpoint header, table-of-contents column and larger documentation region. Only partial loading state was visible. | Generate examples from the selected endpoint and engine configuration. Copy placeholders for credentials. Include auth, queue, upload and error examples. |
| [Examples](https://fal.ai/models/fal-ai/flux/schnell/examples) | A prompt-example heading and four-column card skeleton under the endpoint header. | A licensed sample should prefill the form with settings and inputs, leaving execution to the user. |
| [Sandbox](https://fal.ai/sandbox) | Public loading state suggests a left section, multiple result columns and a floating lower composer. | Compare the same prompt across engines, mark unsupported fields, show each run’s state and total estimate. A failed tile must not clear successful outputs. |
| [Agent](https://fal.ai/docs/documentation/agent/quickstart) | Dark empty conversation with distributed task suggestions, small example images and a bottom composer with project and model controls. | Select a suggestion, attach a reference, edit the planned steps, approve expensive work and reuse the result as an asset. |
| [Spend controls](https://fal.ai/docs/documentation/organizations/spending-controls) | Dark dashboard with add-alert and lock actions, summary counts, status strip and expandable subjects table. | Distinguish a warning from a blocked subject. Show last update, inherited policy and whether existing requests continue. |
| [New alert](https://fal.ai/docs/documentation/organizations/spending-controls) | Stacked dialog. Subject type and picker above period selector, amount and optional lock switch. | Reject invalid amounts and duplicate periods. Display reset time, concurrent jobs and enforcement delay. |
| [Serverless overview](https://fal.ai/serverless) | Light blue introduction followed by a dashboard preview with stacked GPU-use chart and smaller request cards. | Link the demo to a local app, its deployments and individual runs. Mark sample metrics explicitly. |
| [Compute documentation](https://fal.ai/docs/documentation/compute) | Left guide navigation, center article, right topic outline and top links to SDK and API references. | Keep machine types, billing assumptions and launch instructions discoverable from the deployment picker. |
| [Pricing](https://fal.ai/pricing) | Colored hero above sections for infrastructure pricing. | Separate raw GPU time, per-output provider rates and local costs. Include source date and mark unknown amounts before a run. |

## Operator screens

These are recommended layouts derived from the [official interface inventory](reuse-sources.md). No private dashboard was accessed.

| View | Layout | Behavior and edge case |
|---|---|---|
| Requests | Filters above request ID, endpoint, state, timestamps and cost. Side drawer for events, logs and media. | Search by ID, inspect retries, cancel queued work and distinguish expired output from failed inference. |
| Workflow builder | Node library, graph, selected node inspector and per-step run strip. | Reject invalid ports and cycles, pin versions and replay only changed descendants. Publish a callable schema after validation. |
| Asset library | Folders and tags left, grid in center, selected metadata, lineage and access right. | Move or share a collection without duplicating bytes. Handle revoked access and deleted inputs. |
| Endpoint publication | Definition and schema, sample request, docs preview, visibility and revision controls. | Validate the build and sample before publication. Roll back the serving target without silently rewriting old examples. |
| Deployments | Environment and revision switchers above health, replicas, rollout and logs. | Show build, warm-up, ready, degraded and drained states. Retain the previous working revision during a failed rollout. |
| Runners | App filter, machine table, GPU occupancy, active requests and failure diagnostics. | Drain gracefully and show stalled work. A missing heartbeat triggers reconciliation before reassignment. |
| Compute | Hardware selector and capacity, rate, region, storage and estimated runtime before confirmation. | Distinguish requested from allocated hardware. Warn on idle instances and confirm teardown of ephemeral storage. |
| Usage and analytics | Date and group selectors above latency, queue delay, throughput, failure and cost charts. | Drill into a request and reconcile estimates with final charges. Show no data and partial telemetry states separately. |
| Access and billing | Team switcher, scoped keys, model access, budgets, audit events and exports. | Show a secret only when created. Surface last use and revocation. Restrict exports to authorized roles. |
| Hooks and integrations | Delivery log, event selection, configuration and test panel. | Expose retries and replay without double-processing. On Pages explain that receiving a callback requires a reachable host. |
| MCP and SDK setup | Client chooser, generated configuration, tool list and connection status. | Validate local versus hosted target and permissions before an agent can submit work. Never embed a personal key in a public example. |

See the [module plan](reuse-research.md) for execution boundaries, concrete repository choices and compatibility tests.

## Screen review checklist

- Compare desktop and narrow layouts using the same fixture. Record viewport, product version, account role, entry action, screenshot reference and expected destination. Keep a separate row per modal and tab.
- Test a fresh project, a restored project, missing permissions, missing models, active work, partial failure, cancel, reconnect and export. Keep input edits across recoverable errors.
- On a narrow viewport, collapse secondary navigation and inspectors before shrinking the primary preview. Preserve keyboard order, named controls, visible focus and status announcements.
- Track layout, actions, persisted data, output quality and rights independently. Mark an inaccessible state unverified. A visible control alone cannot close a workflow gap.

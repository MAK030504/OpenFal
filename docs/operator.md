# Running the console

With Node 22.23 or later in the 22.x series, run `npm ci`, `npm ci --prefix runtime` and `npm start` from the repository root. In a second terminal run `node runtime/server.mjs`. Open the URL printed by Vite and select **Dashboard** in Products. Use **Choose model → Advanced connection settings** to pair with the private session token. The static build works under a Pages project path with hash navigation. The runner binds only to 127.0.0.1 on port 8789.

![Usage after a browser render](screens/ops-dashboard.jpg)

## Try an end-to-end run

1. Choose **Deployments**, keep the Landscape Studio CPU engine, give the endpoint a name such as `my-studio` and deploy. This renderer uses procedural graphics. Select ComfyUI instead to run an installed image checkpoint on a GPU.
2. Submit a prompt. Inspect the job in Local queue and save the resulting image to Assets. Pausing blocks new submissions and holds waiting jobs until resume. Only waiting jobs can be cancelled.
3. Deploy the same name with a different prefix. The old revision remains available for rollback. Jobs retain their original revision. An interrupted job requires a manual retry.
4. To let another local process submit to the endpoint, issue a scoped key. Keep it outside source control. Revoke it in API keys or restart the runner. Inspect jobs using the owner session.

```sh
curl http://127.0.0.1:8789/control \
  -H "Authorization: Bearer $SUBMISSION_KEY" -H 'Content-Type: application/json' \
  -d '{"action":"submit","name":"my-studio","input":{"prompt":"Sunset over a mountain lake"}}'
```

## Screen map

| Route | Controls and data | Execution |
|---|---|---|
| [#dashboard](screens/ops-dashboard.jpg) | Filter the period, examine requests, download JSON | Browser |
| #requests | Search IDs, filter status, inspect errors, delete logs, reopen supported inputs or recover a hosted job | Browser, optional runner |
| [#assets](screens/ops-assets.jpg) | Import, organize, tag, reuse, edit, download and export images | Browser |
| [#agent](screens/ops-agent.jpg) | Projects, suggestions, prompt review, optional local Ollama refinement and approved render | Browser or runner |
| [#editor](asset-editor/README.md) | Upload, resize, crop, adjust contrast, compare, save a linked copy or download a PNG | Browser, optional Google model download for portrait cutout |
| [#training](screens/ops-training.jpg) | Select images, label a dataset, export ZIP or confirm paid submission and retrieve weights by ID | Browser preparation, paid fal training requires manual submission |
| #serverless | Configure and submit to local endpoints | Runner |
| [#deployments](screens/ops-deployments.jpg) | Create revisions, activate earlier revisions and pause or resume | Runner |
| #local | Inspect and manage the queue, retry, review outputs and save to Assets | Runner, one worker |
| #compute | Inspect machine capacity and ComfyUI models, open setup | Runner |
| #usage | Provider breakdown, request timings, status totals and estimates | Browser records |
| [#pricing](screens/ops-pricing.jpg) | Estimate an endpoint with sample input using the [fal pricing API](https://fal.ai/docs/documentation/model-apis/pricing) | Runner with FAL_KEY |
| [#spending](screens/ops-spending.jpg) | Set a per-provider reserve, period, threshold and optional lock | Browser only |
| #keys | Issue, copy once and revoke submit-only endpoint credentials | Runner memory |
| #hooks | Review delivery and replay events | Runner |
| #mcp | Configure a local MCP client to list endpoints, submit, retrieve results | Runner and stdio process |

## Module boundaries and sources

The router in [console/index.js](../web/src/console/index.js) accepts overrides keyed by route. Each replacement supplies a version, contract 1 and a mount function receiving the scoped renderer, abort signal and runner. The data store is independent of views. To replace a runner adapter, inject it through [selectModules](../runtime/modules.mjs) with the same contract and methods, then run the adapter and browser tests. Update the two lockfiles independently. The registries accept trusted installed code only.

| Component | Upstream | Role |
|---|---|---|
| Console | [Lit](https://github.com/lit/lit), [Lucide](https://github.com/lucide-icons/lucide), [Chart.js](https://github.com/chartjs/Chart.js) | Rendering, icons and charts |
| Storage and export | [Dexie](https://github.com/dexie/Dexie.js), [fflate](https://github.com/101arrowz/fflate) | IndexedDB and dataset ZIPs |
| Editor | [Pica](https://github.com/nodeca/pica), [MediaPipe](https://github.com/google-ai-edge/mediapipe) | Resampling and portrait segmentation |
| CPU renderer | [Canvas](https://github.com/Brooooooklyn/canvas), [simplex-noise](https://github.com/jwagner/simplex-noise.js) | Shared landscape algorithm in Node and the browser |
| Control service | Node SQLite, [Zod](https://github.com/colinhacks/zod), [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) | Queue, schemas and stdio tools |
| Providers | [fal JS](https://github.com/fal-ai/fal-js), [Ollama](https://github.com/ollama/ollama), [ComfyUI](https://github.com/Comfy-Org/ComfyUI) | Hosted operations, local prompt refinement and GPU rendering |

The npm lockfiles identify exact packages and versions. See the [browser notices](../web/public/third-party-notices.txt) and the licenses shipped with installed packages. The wrapper code, route contracts and local job service live here.

## Data and operational limits

* Browser records include prompts, previews and generated assets. Deleting a request leaves saved assets and project copies intact. Clear site data to erase IndexedDB. The playground's quick list resets on reload. Hosted results can expire.
* The runner uses `~/.openfal/control.sqlite` unless `OPENFAL_DB` is set. Protect it like your prompts and images. Stop the runner before backing up the database directory. The queue holds up to 32 waiting jobs. The console shows the latest 200 jobs. There is no automatic retention policy.
* The local spending lock uses user-supplied estimates for recorded requests in this browser. Failed attempts count. Deleting records changes the calculation. OpenFal training submissions use the fal reserve. Other clients and direct API calls are outside that lock. Check provider billing before retrying.
* For optional notifications set `OPENFAL_HOOK` to a trusted HTTPS receiver or HTTP on 127.0.0.1. Open **Webhooks** to select events, inspect attempts and retry delivery. The receiver gets only identifiers, time and state. Set `OPENFAL_HOOK_SECRET` to a shared base64 secret of 32 random bytes to sign deliveries with [Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks). Without it, outgoing messages remain unsigned. Deduplicate by `webhook-id` and review interrupted sends before replay. No destination can be set by an incoming job.
* For [signed fal queue callbacks](https://fal.ai/docs/documentation/model-apis/inference/webhooks), set `OPENFAL_HOOK_USER` to your fal user ID. Forward only `POST /webhooks/fal` on your own public HTTPS receiver to the loopback runner with its local Host header. Set `OPENFAL_CALLBACK` to that public URL, restart and submit a queued request. The [Sokosumi verifier](https://github.com/masumi-network/sokosumi/blob/bfaf8fca1eefd57dd401318cd9452594c4498d9c/apps/core/src/lib/image-studio/fal-webhook.ts) checks signatures before SQLite records a response. The first signed JSON result up to 2 MiB is saved per account and original request ID until you delete it. Delivery history retains IDs after deletion to ignore repeats. For larger results use Queue recovery. Hosted notifications are excluded from outbound delivery until selected.
* For MCP, configure your client to launch Node with the absolute path to `runtime/mcp.mjs`. Supply the owner token through the host's `STUDIO_TOKEN` environment. Never publish it. Use `endpoints`, `submit` and `result` for local jobs. The offline `search_models` tool works without pairing. The [connection guide](creator-workflows.md#use-a-local-agent) covers configuration and examples.
* The optional `/agent` adapter uses Ollama on port 11434. The shared `/media` adapter has nine fixed fal jobs and requires confirmation. Paid API behavior and real GPU quality require separate credentials and weights. Local deployments run on one machine and have no cloud autoscaling, hosted tenancy or provider-side billing controls.

## Queue HTTP interface

Each local deployment also supports a subset of the [fal queue protocol](https://fal.ai/docs/documentation/model-apis/inference/queue). Use a private Node process on this computer with the owner pairing token in `STUDIO_TOKEN`. The [local client](../runtime/local-client.mjs) routes the [fal JavaScript SDK](https://github.com/fal-ai/fal-js) to loopback and rejects cloud endpoints. It uses the same deployments, revision pins and SQLite jobs as the console.

After deploying `my-studio`, run this from the repository root.

```sh
node --input-type=module <<'JS'
import { localClient } from './runtime/local-client.mjs'
import { writeFile } from 'node:fs/promises'
const studio = localClient()
const { data, requestId } = await studio.subscribe('local/my-studio', {
  input: { prompt: 'Evening at the lake', seed: 27 }
})
const image = data.images[0]
await writeFile(requestId + '.png', Buffer.from(image.url.split(',')[1], 'base64'))
console.log(requestId, data.revision)
JS
```

| Method and path | Behavior |
| --- | --- |
| `POST /local/{name}` | Submit a prompt and optional seed. Returns a request ID and three URLs. |
| `GET /local/{name}/requests/{id}/status?logs=1` | Read state, position while waiting, timestamps and completed processing time. |
| `GET /local/{name}/requests/{id}` | Retrieve the image data URL and pinned revision after completion. |
| `PUT /local/{name}/requests/{id}/cancel` | Cancel a waiting job. A running or finished job returns HTTP 409. |

These four paths accept `Authorization: Bearer <owner>` or `Authorization: Key <owner>`. Use the limited submission keys with `/control` only. Keep owner tokens out of browser bundles. This adapter supports polling. Streaming, remote hosting, SDK file uploads to local deployments and cloud scheduling are outside this interface. Images returned by the CPU renderer are procedural.

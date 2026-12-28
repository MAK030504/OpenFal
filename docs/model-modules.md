# Hosted model modules

The gallery composes four independent adapters in [models/index.js](../web/src/models/index.js). Each adapter declares a numeric `contract` major and its own `version` string such as `1.2.0`. The [contract check](../web/src/models/contracts.js) rejects unsupported majors and missing methods at initialization. Implementations ship in the static web bundle. Rebuild to deploy a change.

| Slot | Contract 1 |
| --- | --- |
| `catalog` | Provide `name`, an `initial` list of `{ id, title, category, image }`, optional `featured` indexes and `initialCursor`. Async `page({ query, cursor })` returns `{ items, nextCursor }`. Return a null cursor at the end. `variants(id, items)` returns other selectable items. |
| `schema` | Async `load(id)` returns `{ url, description, category, license, input, output, examples }`. Input and output use JSON Schema objects. Examples are input objects. |
| `operations` | Provide `name`, `ready()` and `connect()`. Async `submit(endpoint, input)` returns a request ID. Async `status(endpoint, id)` returns `{ label, pending, complete, data }`. Async `result(endpoint, id)` returns the output. Async `cancel(endpoint, id)` requests cancellation. Keep credentials on the paired runner. |
| `reference` | Provide a list of `languages`. `describe(id)` returns `{ method, setup, examples, mcp }` with the request line, setup instructions and two public URLs. `snippet(id, input, language)` returns source text. |

## Endpoint names and shortcuts

The [fal adapter](../web/src/models/fal.js) prefers the requested OpenAPI path, then the deployment ID in the provider metadata. A single unambiguous POST with a request body is the fallback. Ambiguous operations fail closed. Queue calls keep the public endpoint ID. See the [schema tests](../tests/model-modules.unit.mjs).

The [generator catalog](../web/src/tools/generator-catalog.js) supplies the two operations, initial settings and example prompts for each shortcut. The [composer](../web/src/tools/generator.js) uses the shared [Sandbox engine](../web/src/sandbox/engine.js) to bind a schema, estimate, submit and poll. Change model descriptors independently from the layout and request transport.

The [API guide](../web/src/models/api-guide.js) renders schema fields, nested types and first requests using public inputs. It excludes the active Playground draft and attachments from clipboard and text exports. The queue examples use the [fal queue protocol](https://fal.ai/docs/documentation/model-apis/inference/queue). A different queue protocol requires replacing those examples as well as the operations adapter.

## Replace one adapter

Pass overrides as the third argument to the existing gallery initialization in `web/src/app.js`. For example, to load endpoint schemas from a static directory under the site base, use the following replacement call. Supply a normalized JSON file per encoded endpoint.

```js
const schema = {
  contract: 1,
  version: '1.0.0',
  async load(id) {
    const response = await fetch('./schemas/' + encodeURIComponent(id) + '.json')
    if (!response.ok) throw Error('No cached schema for ' + id)
    return response.json()
  },
}
init(runner, artwork.browser, { schema })
```

This example keeps the hosted queue and its paid request confirmation. For a different provider, supply matching adapters for every slot whose endpoint identifiers, credentials or links differ.

The fal catalog derives variants from parent, child and sibling endpoint paths among already loaded records. This can miss related operations or include a sibling model version. Switching operations updates the hash and carries over compatible fields from the form. Selecting an example fills the playground without submitting.

The schema reader handles local references, common object compositions, typed options and structured JSON fields. The validator checks required fields, supported types, enum membership, array items and numeric bounds. It does not implement the full JSON Schema standard. The provider makes the final validation decision.

## Verify locally

Run `node --test tests/model-modules.unit.mjs` from the repository root. The tests inject a fake fetch and runner. They require no provider credentials. The browser test in `tests/playground.spec.js` exercises the default composition with intercepted requests via `npm test`.

## Search and collections

The optional `catalog.index()` method reads the [compact snapshot](../web/public/model-index.json) relative to the site root. The directory falls back to `catalog.initial` when the method is omitted. Run `node scripts/snapshot.mjs` to refresh the file from the [public endpoint registry](https://api.fal.ai/v1/models?limit=100). The script follows cursors to the last page, de-duplicates IDs and writes the new file only after a complete pass. Refresh the featured [slides](../web/src/models/slides.json) and [curated endpoint lists](../web/src/models/collections.json) independently when [Explore](https://fal.ai/explore) changes.

| Module | Inputs and outputs | Replace independently |
| --- | --- | --- |
| [Directory](../web/src/models/directory.js) | Search, category, capability, tag, lab, type, license and order operate on index rows. Selection loads the input and output schemas for two to four endpoints. | Supply a new `createDirectory(catalog, schema)` with `index()` and `show(host, query)`. |
| [Collections](../web/src/models/collections.js) | Slugs map to ordered endpoint IDs or provider prefixes. Cards open the schema form. | Replace the curated JSON or change the provider alias matcher independently of the queue. |
| [Attachment controls](../web/src/models/attachments.js) | Local file picker, drag and drop, paste, saved images and editable URL fields. | Produces data URLs for supported string fields and string arrays. The [runner conversion](../runtime/control/attachments.mjs) creates SDK Blob inputs once submission is confirmed. |
| [Tool screens](../web/src/tools/index.js) | The tools module mounts inside the public navigation and sends video prompts to the selected model. | The [image module](../web/src/tools/image.js) uses the existing editor's Pica and MediaPipe code. Replace its transform without changing the browser form. |

Cloud input drafts live in memory for up to four models. Browser storage records request IDs and timestamps for manual recovery. Queued requests can finish after a tab is closed. Avoid submitting again while checking an existing request. Image downloads and saving hosted results require the media host to allow browser access. Use the direct result link if it blocks access.

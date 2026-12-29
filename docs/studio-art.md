# Catalog illustrations

OpenFal pairs the endpoint directory with 46 original studio illustrations, bundled locally for offline browsing. These are illustrations of the catalog, separate from a model’s output or example inputs. A submitted job replaces the illustration with its own result.

The images were rendered by our [browser studio scene renderer](https://github.com/imagine-art/OpenHiggsfield/blob/39432a2/browser-studio/scripts/render-previews.mjs). The [manifest](studio-art.json) retains scene settings, camera poses, dimensions and file hashes. The [art selector](../web/src/models/art.js) maps each ID to the same illustration in the downloaded index and live results. Refreshing the catalog ignores external thumbnails.

Run `node --test tests/catalog-art.unit.mjs` to check every image against its original hash, check every endpoint and exercise a snapshot refresh.

# Catalog illustrations

OpenFal pairs the endpoint directory with 46 pictures of our own, bundled locally for offline browsing. They illustrate the catalog. They are not a model's output or example inputs, and a submitted job replaces the picture with its own result.

We wrote the prompts and made the pictures with [ImagineArt](https://www.imagine.art/) through its API on 29 December 2026. The objects and people in them do not exist. The app shows AVIF files. The scenes that API examples and tool samples use also have a JPEG copy, because many model providers cannot read AVIF. The [manifest](studio-art.json) keeps the model, the full prompt, the size and the checksum of each file. The [art selector](../web/src/models/art.js) maps each ID to the same picture in the downloaded index and live results. Refreshing the catalog ignores external thumbnails.

Run `node --test tests/catalog-art.unit.mjs` to check every picture against its checksum, check every endpoint and exercise a snapshot refresh.

# 3D model viewer

The browser loads [google/model-viewer](https://github.com/google/model-viewer/tree/adc877c66f97e1498d8b19a8850976aee3d0197f/packages/model-viewer) through the unmodified npm package `@google/model-viewer` 4.4.0. Its tag and npm gitHead are both `adc877c66f97e1498d8b19a8850976aee3d0197f`. Three.js 0.183.2 matches its peer range. See [Apache 2.0 and dependency notices](../../web/public/LICENSE-model-viewer.txt).

Only [the viewer adapter](../../web/src/media/model-viewer.js) uses the element. It accepts local file blobs after checking for embedded resources. Camera controls, animation, rendering, materials and snapshots come from the element. Its scene access is pinned for wireframe, layer geometry, texture extraction and saving the camera in an exported GLB. OpenFal retains photo relief generation, depth estimation, provider requests and its local project format.

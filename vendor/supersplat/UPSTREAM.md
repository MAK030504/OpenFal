# SuperSplat editor

[playcanvas/supersplat](https://github.com/playcanvas/supersplat/tree/ad944eb8aca6eb0eff8c8e9f0e1848b269761b13)
version 3.10.2, commit `ad944eb8aca6eb0eff8c8e9f0e1848b269761b13`.
The [MIT license](LICENSE) and copyright belong to PlayCanvas Ltd.

Copied the editor sources in `src/` and the translations in `static/locales/`.
Omitted the upstream web entry, manifest, branding, publishing and account UI,
iframe API, WebMCP, GSAF decoder and wrapper, documentation, tests and build tooling.
The separate GSAF binary has its own version and no accompanying license in that folder.

OpenFal builds the pinned sources with `vite.js` and applies `openfal.patch.js` in memory.
The patch removes URL imports, hosted services, outbound links and the standalone HTML
viewer export, which embeds external XR resources. It also connects the project writer,
sequence files and native document reader to `web/src/media/splat.js`.
`entry.js` provides the shared page path and version. `frame.js` loads the editor in
a same-origin frame, applies the OpenFal theme and gives the adapter access to the
native commands. The editor requires WebGPU over HTTPS or localhost.

The project shelf stores a native SSPROJ archive, PLY sequence files and editor state
in IndexedDB. A downloaded SSPROJ contains the current sequence frame. Undo and redo
history are scoped to the open session.

## Distribution notices

The repository lockfile pins the runtime packages. Vite emits their installed license
and notice files with the editor and codec notices at `splat/LICENSE.txt`.
The unmodified [Mediabunny source](https://github.com/Vanilagy/mediabunny/tree/52ca0157194bad6ae3f2a4238cf7cffaa7b8449a)
is distributed under MPL-2.0. The WebP binary comes from the pinned splat-transform
package. Additional notices cover [libwebp](https://github.com/webmproject/libwebp/blob/981454afd696cebdfc80d104812e3f3d1dd48cb5/COPYING),
[Emscripten](LICENSE.emscripten), [Zstandard](https://github.com/facebook/zstd/blob/v1.5.7/LICENSE)
and [zlib](https://github.com/madler/zlib/blob/v1.3.1/LICENSE).

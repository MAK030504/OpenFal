# Assets on your computer

[Open Assets](https://imagine-art.github.io/OpenFal/#assets) to upload PNG, JPEG or WebP files and see completed images. The browser stores pictures on this device. Clearing its site data removes them. Download a ZIP first.

| Desktop | Phone |
| --- | --- |
| ![Two pictures in one folder](grid-1440.jpg) | ![Two-column picture library](grid-390.jpg) |
| ![Image detail with folder and tags](details-1440.jpg) | ![Image detail in a narrow window](details-390.jpg) |

- **Select** marks pictures for a move or ZIP. **Select visible** replaces the selection with the filtered results. Without a selection, **Download ZIP** includes the filtered set. File names in the archive are numbered. Image bytes stay unchanged.
- **Move** accepts a new folder or an existing folder. Capitalization alone cannot create duplicate folders. Nested paths are unsupported. Uploads go to the current folder. One damaged file leaves the entire batch unsaved.
- Search matches words across names, folders, tags and workflow names. Open **Filters** for comma-separated tags or a creation source. Select **Match all tags** to narrow the results. Dates use this computer's time zone.
- Open a picture to review its source request, related images and saved edits. **Reuse settings** restores available parameters in the Playground for review. The model starts only after you choose Run. If an older job used a reference, attach it again.
- **Create local link** shares one picture with other browsers on the same computer. The paired app holds a copy in memory. Choose five, fifteen or sixty minutes. Revoke it early or close the local app to expire all links. The link cannot reach someone on a different computer. Use the original download to send them a file. Revoking a link cannot take back an existing copy.

## Verification

The public [asset guide](https://fal.ai/docs/platform-apis/v1/assets) describes browsing and source and tag filters. The hosted dashboard showed sign-in in the desktop and phone comparisons. This local screen follows the guide. The authenticated account layout could not be inspected. The phone drawer now leaves space above its Close button for confirmation and error messages. On desktop the detail panel opens alongside the grid. Gallery thumbnails keep the full image in view, including small pixel art.

[Dexie](https://github.com/dexie/Dexie.js) supplies live storage and transactions. [fflate](https://github.com/101arrowz/fflate) packs downloads. The paired service checks image headers with [image-size](https://github.com/image-size/image-size) and validates message fields with [Zod](https://github.com/colinhacks/zod). The local preview uses the existing authenticated runner and in-memory expiry. A separate public upload service would require a second host and send files off the device.

Run these checks from the repository after installing dependencies.

```sh
npm run build
node --test tests/assets.unit.mjs runtime/tests/asset-links.test.mjs
npx playwright test tests/asset-library.spec.js
```

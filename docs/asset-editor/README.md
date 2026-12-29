# Edit a saved picture

Open [Image tools](https://imagine-art.github.io/OpenFal/#editor), drop in a PNG, JPEG or WebP, or choose **Edit** on a picture in [Assets](../asset-library/README.md). Uploads stay in this browser. A picture can be up to 8 MB and 24 megapixels.

1. Choose an output width and a centered crop. Adjust the contrast. The optional portrait cutout downloads a Google model when you apply it.
2. Choose **Apply** and switch between **Original** and **Edited** to compare dimensions and framing. A change to the controls clears the old result. **Reset** restores the default settings.
3. **Download PNG** writes the edited file to your device. **Save a copy** opens a new picture in the Edits folder in Assets, linked to the original. If another tab removes the original, you can still download your preview.

| State | 1440 px | 390 px |
| --- | --- | --- |
| First visit | [Choose a file](empty-1440.jpg) | [Choose a file](empty-390.jpg) |
| A saved 768 × 768 picture cropped to 480 × 600 | [Preview and controls](edited-1440.jpg) | [Preview and controls](edited-390.jpg) |

## Screen review

The public [dashboard](https://fal.ai/dashboard) led to sign-in at both widths. The comparison used those signed-out views, the [asset reuse](https://fal.ai/docs/documentation/assets/reusing) and [history](https://fal.ai/docs/documentation/assets/library/history) guides, and the parent Assets view side by side with Image tools. The editor is a local interpretation. We could not inspect an authenticated editor.

| View | Difference found | Change and check |
| --- | --- | --- |
| [Desktop parent](../asset-library/details-1440.jpg) | Settings took the left side and pushed the image to the right. Uploading required leaving the editor. | The 226 px navigation and 32 px content margin align with Assets. A large preview sits beside right-hand adjustments. Upload, compare, save and download are visible at 1440 × 900. |
| [Phone parent](../asset-library/details-390.jpg) | Settings preceded the picture, and the export actions fell below the first viewport. | The preview comes first. Settings use a 364 px panel with paired size controls and export buttons visible at 390 × 844 with portrait cutout off. |
| Selection and history | A deleted picture link silently opened the newest asset. Changing the source did not update the link. Saving was the only route to a download. | Source selection updates the address. A missing source gives a recovery action. A second tab deleting the original blocks a detached copy and keeps PNG export available. |

## Verification

[Lit](https://github.com/lit/lit) renders the editor. [Pica](https://github.com/nodeca/pica) resamples the image, and [Dexie](https://github.com/dexie/Dexie.js) checks the source and writes the linked copy in one transaction.

Run these checks after installing project dependencies.

```sh
npm run build
node --test tests/assets.unit.mjs
npx playwright test tests/asset-editor.spec.js tests/asset-library.spec.js -g 'asset editor|atomic uploads|dropping'
```

The [browser checks](../../tests/asset-editor.spec.js) use the existing [teapot picture](../real-runs/zimage.png). They compare PNG bytes, output dimensions and the reopened copy, exercise a damaged file and a deleted source, and check that controls are reachable. The checks block external HTTPS requests. They verify the portrait download disclosure without downloading or running the model.

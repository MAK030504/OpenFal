# Compare and keep results

Open **Sandbox**. Select up to four models, set a shared prompt, shape and seed, then choose **Model settings** for individual adjustments. A repeated run increments the seed. The browser landscape renderer is procedural. A local deployment appears in the picker when its runner connects. Reusing a saved selection after reload keeps that deployment selected but requires reconnecting or removing it before the next run.

- **Save gallery** writes a ZIP with index.html, settings.json and the finished media. Unzip it and open index.html locally. The prompts and model choices are inside. Review them before sharing. The archive omits runner credentials, source attachments and result addresses. A server may block downloads or expire a link.
- **Use as input** brings a picture back into the editor without submitting a new job. **Edit** opens the image in the local editor.
- The drawer keeps twelve comparisons in this browser with Dexie. A remote result link can expire. A saved gallery is a separate copy.
- Each provider uses its own allowed fields. Unsupported custom inputs go to the Playground. Price lookups and paid submissions have separate confirmations. An unknown price stays unknown.

## Visual review

Compared [the public Sandbox](https://fal.ai/sandbox) and the built page side by side in Chrome at 1440 × 900 and 390 × 844. External artwork was blocked in the reference. Only OpenFal images are included here.

| Width | Difference observed and correction | Board | Finished local comparison |
| --- | --- | --- | --- |
| 1440 | Removed extra top padding, matched the 320 px information column, two result columns, hover actions, 768 px floating composer and 32 px submit row. Aligned the task at (354,737), ratio at (1005,737), repeat at (911,843) and Run at (983,843). | [Open](board-1440.jpg) | [Open](compare-1440.jpg) |
| 390 | The first capture showed a loading state. A fresh mobile visit showed the single result column first. Moved metadata below results, brought the composer in to 16 px edges, and moved repeat beside Run. Task begins at (34,685), ratio at (275,685), repeat at (197,787) and Run at (269,787). | [Open](board-390.jpg) | [Open](compare-390.jpg) |

The account, credits and campaign areas lead to device choice and local cost information here. There is no free hosted quota. Examples, product name, fonts, pictures and controls for connecting a computer are OpenFal's. The gallery is a file a person can send, without a public hosting service.

## Regression checks

Run `npm run build && npx playwright test sandbox`. Two cases exercise the SQLite runner with a real CPU deployment and a local browser image, inspect the ZIP contents and reconnect after reload. The schema tests intercept network calls and check the price and run payloads independently. They do not exercise a paid account. To refresh our local comparison images use `SANDBOX_CAPTURE=1 npx playwright test sandbox-local.spec.js`.

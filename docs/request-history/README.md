# Find a request

Open [Requests](https://imagine-art.github.io/OpenFal/#requests) directly, through **Details** on a saved picture or from the request link in [Assets](../asset-library/README.md). The list covers only this browser.

- Search by request ID, endpoint, model or prompt. Filter by date, provider and status. The totals and **Export JSON** use every matching page. Exports can contain prompts. Estimates use manual rates. An unpriced run has no recorded rate.
- Open a row for its recorded progress, input and saved picture. The address opens the same record after a reload. Press Escape or **Close** to return to the list.
- **Open in Playground** restores supported inputs for review. Attach any missing reference before starting a new run. **Recover in Queue** checks a supported request ID. Pending work can be cancelled from Queue with confirmation. A cancellation request can arrive after work has finished.
- **Advanced** shows the local record. **Delete log** removes this browser's record and changes local totals. It leaves the saved picture and provider job alone.

| State | 1440 px | 390 px |
| --- | --- | --- |
| Request history | [Table](history-1440.jpg) | [Cards](history-390.jpg) |
| Linked picture and recorded events | [Right drawer](details-1440.jpg) | [Phone sheet](details-390.jpg) |

## Screen review

The public [dashboard](https://fal.ai/dashboard) led to sign-in at 1440 and 390 pixels. The comparison used those signed-out views, the previous local request list and this revision side by side. Layout follows the local console. Behavior follows the public [request lifecycle](https://fal.ai/docs/documentation/deployment/requests) and [queue guide](https://fal.ai/docs/documentation/model-apis/queue). We could not inspect the authenticated account layout or provider-side retry history.

| Gap | Verified change |
| --- | --- |
| A wide table hid IDs on phones. Desktop search shrank between the menus. | The desktop search has more than 420 px. Phones use a full-width search above compact records. Both views show the start, duration, estimate and status without sideways scrolling. |
| Selecting a row left its address unchanged. The log offered raw data without a timeline or an image preview. | A reload restores the selected record. A 490 px desktop drawer and full-width phone sheet show events known to this browser, linked media and separate messages for failures, unavailable output and missing pictures. |
| A filter reset could leave an old selection visible. | Reset clears every field. Export includes filtered records beyond the current page. |

[Dexie](https://github.com/dexie/Dexie.js) follows changes to the browser's records. [Lit](https://github.com/lit/lit) renders the responsive controls. The [checks](../../tests/request-history.spec.js) use sample request records and an [existing local picture](../real-runs/zimage.png). The runner responses for recovery and cancellation are simulated. That check verifies the requested ID and exactly two actions, status and cancel. No provider or model ran.

```sh
npm run build
npx playwright test tests/request-history.spec.js
```

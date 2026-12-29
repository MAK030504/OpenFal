# Saved pictures

Use **History** to search outputs by prompt, model or request ID, choose a provider or date range, and reopen a result. **Download** saves the original. **Reopen** loads the picture and the recorded settings without generating. Reattach an original input before repeating an edit. **Details** opens the underlying request. Use **Assets** to delete the picture and **Requests** to delete the log. Clearing this tab affects only the recent-session strip.

[Desktop history](saved-1440.jpg) · [Phone history](saved-390.jpg)

The [dashboard](https://fal.ai/dashboard) redirected to a sign-in page at 1440 × 900 and 390 × 844. The side-by-side check found an authentication panel on the left of the desktop view and a full-width sign-in panel on mobile. Private history is inaccessible. This local view follows the [request lifecycle](https://fal.ai/docs/documentation/model-apis/inference/queue) and [file retention guide](https://fal.ai/docs/documentation/model-apis/media-expiration). It opens directly into work stored on this browser. There is no account or cloud sync.

Previously, this page lost its contents on reload, offered no search and had no direct path to a request or its file. The replacement has a compact heading and navigation, prompt and model search, provider, time and order controls, then a paginated grid with original aspect ratios. At 390 px search spans a row, filters share the next row and each result gets its own card. A missing file keeps its request link. Only the current page of files loads from IndexedDB. Other applications or devices cannot see these records.

Run `npm run build && npx playwright test saved-history.spec.js` to check two real browser renders, tab clearing, reload, filtering, original bytes, restoration, paging and missing media. Set `HISTORY_CAPTURE=1` to refresh the screen images.

## Recover a request

Open **Queue** and select a saved request. Search by model or ID and filter by state. The list shows twelve per page. **Find another request by ID** accepts an existing provider request or the name of a local deployment and its ID. In **Local queue**, inspect a job and choose **Track in Queue** to skip typing.

- A disconnected session asks you to connect. Checking starts when the connection is ready. Refreshing the page alone does not contact a provider.
- **Pause checks** leaves the job running. **Cancel request** asks for confirmation and sends a cancellation request. The log keeps that separate from a confirmed cancellation. Work already in progress may still finish.
- **Refresh** retries a status read. **Open model** lets you review the model and deliberately start a new run. Save downloads before provider links expire. If a link becomes unavailable, check **Assets** for any copy you saved.
- **Save log** contains the endpoint, ID and observed state changes. No credentials, prompt, source attachment or result bytes are exported in that log. The last 30 changes are retained. Removing a request log and removing an asset are separate actions.

[Desktop queue](queue-1440.jpg) · [Phone queue](queue-390.jpg)

The same side-by-side dashboard check at both widths encountered sign-in. This view implements the [published queue operations](https://fal.ai/docs/documentation/model-apis/inference/queue). The original OpenFal view placed raw identifier fields first and lost its status display on reload. The revision moves manual lookup behind a disclosure, includes navigation to local jobs and saved media, and presents status, position, controls and progress before the response. Desktop rows place model, ID, state and time across the page. Mobile rows use two columns, wrapping long IDs and result actions. Private console styling and account access remain unobserved.

Run `node --test tests/queue-history.unit.mjs runtime/tests/http-queue.test.mjs runtime/tests/inference.test.mjs`, then `npm run build && npx playwright test queue-recovery.spec.js directory.spec.js`. The local route uses the installed fal SDK against the same loopback runner. It renders a CPU picture and checks that the download matches after reconnecting, with one job on the server. Cancellation, expiry and hosted delivery tests use intercepted responses. No paid service ran. Set `HISTORY_CAPTURE=1` to refresh the screenshots.

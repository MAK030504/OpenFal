# Saved pictures

Use **History** to search outputs by prompt, model or request ID, choose a provider or date range, and reopen a result. **Download** saves the original. **Reopen** loads the picture and the recorded settings without generating. Reattach an original input before repeating an edit. **Details** opens the underlying request. Use **Assets** to delete the picture and **Requests** to delete the log. Clearing this tab affects only the recent-session strip.

[Desktop history](saved-1440.jpg) · [Phone history](saved-390.jpg)

The [dashboard](https://fal.ai/dashboard) redirected to a sign-in page at 1440 × 900 and 390 × 844. The side-by-side check found an authentication panel on the left of the desktop view and a full-width sign-in panel on mobile. Private history is inaccessible. This local view follows the [request lifecycle](https://fal.ai/docs/documentation/model-apis/inference/queue) and [file retention guide](https://fal.ai/docs/documentation/model-apis/media-expiration). It opens directly into work stored on this browser. There is no account or cloud sync.

Previously, this page lost its contents on reload, offered no search and had no direct path to a request or its file. The replacement has a compact heading and navigation, prompt and model search, provider, time and order controls, then a paginated grid with original aspect ratios. At 390 px search spans a row, filters share the next row and each result gets its own card. A missing file keeps its request link. Only the current page of files loads from IndexedDB. Other applications or devices cannot see these records.

Run `npm run build && npx playwright test saved-history.spec.js` to check two real browser renders, tab clearing, reload, filtering, original bytes, restoration, paging and missing media. Set `HISTORY_CAPTURE=1` to refresh the screen images.

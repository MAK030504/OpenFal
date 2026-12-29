# Run a custom prediction service

Open **Cluster workloads → Run a custom model** to use a Cog container on your computer or behind a trusted HTTPS gateway. This feature requires a [paired runner](operator.md). A local container works without Kubernetes or a fal account.

## Try the image blur predictor

The [included example](../vendor/cog/UPSTREAM.md) applies a blur to your picture using Pillow on CPU. It needs Docker and [Cog](https://github.com/replicate/cog/tree/97710e12d81ad2db86fd570cdd1736f4a99a9764) with support for `BaseRunner` and `cog run`. The first launch builds a container and downloads its software dependencies. It uses no model weights.

1. Install Cog on the paired computer and start Docker with a local context. Make sure the runner can find both commands. Keep the included example directory unchanged.
2. Set `OPENFAL_COG_BLUR=1` in the runner's environment. Restart the runner and pair it again.
3. Open **Cluster workloads → Run a custom model** and choose **Blur a picture · local example**. Add a PNG or JPEG up to 4 megapixels and 10 MiB, set a blur radius from 0 to 100 and select **Run prediction**. Confirm to start Cog.
4. Choose **Download**, **Save to Assets** or **Edit**. The full JSON result includes the encoded image. Docker may cache the container image between runs.

The runner uses [`cog run`](https://github.com/replicate/cog/blob/97710e12d81ad2db86fd570cdd1736f4a99a9764/docs/cli.md#cog-run) in `vendor/cog/examples/blur`. Each run uses a private temporary folder outside the build context for its input and output. The runner removes that folder after Cog exits. **Cancel prediction** interrupts the command. Check Docker for a remaining build or container after interruption.

To try the same predictor through HTTP, start `cog serve -p 5001` in the example directory. Configure `OPENFAL_COG_SERVICES` as `[{"id":"blur","url":"http://127.0.0.1:5001"}]`, restart and reconnect. Select **blur → Load model settings**. Stop the service from its terminal with Ctrl+C when finished.

## Use your own container

Use a trusted predictor that implements Cog's [HTTP API](https://github.com/replicate/cog/blob/97710e12d81ad2db86fd570cdd1736f4a99a9764/docs/http.md). For an existing image, keep the container host private. For a Kubernetes deployment, configure an approved service image by digest under **Advanced · Connect your Kubernetes cluster**. The image must support non-root execution. OpenFal can mount an existing read-only weights volume at `/models` and inject an existing Kubernetes Secret. Use a private HTTPS gateway from the runner to that service.

Add its base address to `OPENFAL_COG_SERVICES` on the runner. The example below uses a gateway that accepts a bearer token. Set the token in the named environment variable outside the browser. Omit `tokenEnv` for services without bearer authentication. Use a unique model ID and a separate credential per service. Only literal loopback addresses support plain HTTP. Redirects and credentials in URLs are rejected.

```json
[{"id":"studio-model","url":"https://models.example.org/studio","tokenEnv":"OPENFAL_COG_TOKEN_STUDIO"}]
```

The runner contacts the service when you load settings. This may start a billable worker. The runner checks `/health-check` and reads `/openapi.json` after the model reports READY. Confirming a prediction sends only the model input to `POST /predictions`. File uploads use inline data URLs. Restrict the worker's network access and review any input URLs before submitting. The service operator controls billing, storage and access to data sent to the model.

## Recovery and limits

- Return to **Run a custom model** and select the model to recover the latest request. **Refresh list** reads the paired runner's records. It never resubmits a prediction. The runner keeps one request per service and up to four requests total in memory. Completed requests expire after 30 minutes. Restarting the runner removes these records.
- For an HTTP service, **Cancel prediction** closes the synchronous request. [Cog interrupts the predictor on disconnect](https://github.com/replicate/cog/blob/97710e12d81ad2db86fd570cdd1736f4a99a9764/docs/python.md#cancellation). A gateway may buffer or keep the upstream connection open. If the screen says disconnected or unconfirmed, check the worker logs before retrying.
- Keep file inputs under 10 MiB total. The runner accepts a prediction response up to 32 MiB and waits up to 30 minutes. For larger files configure output storage on the service. Hosted links open only when selected.
- This connector runs existing predictors. Creating a predictor requires model code. The operator manages Python lifecycle hooks, credentials, networking and shared state. This feature does not provision a hosted key-value store, execute fal decorators or publish models to a marketplace.

"""Use an endpoint grant from the OpenFal MCP server screen with a Python client."""

import json
import os
import re
from dataclasses import asdict

import click
import httpx
from fal_client.client import SyncRequestHandle


class Client:
    def __init__(self):
        token = os.environ.get("OPENFAL_SDK_TOKEN")
        if not token:
            raise ValueError("Set OPENFAL_SDK_TOKEN from the MCP server screen.")
        port = int(os.environ.get("OPENFAL_SDK_PORT", 8789))
        if not 1 <= port <= 65535:
            raise ValueError("Invalid SDK port.")
        self.url = f"http://127.0.0.1:{port}/sdk/jobs"
        self.session = httpx.Client(
            headers={"Authorization": "Bearer " + token},
            trust_env=False,
            follow_redirects=False,
            timeout=180,
        )

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.session.close()

    def info(self):
        return self.session.get(self.url).raise_for_status().json()

    def handle(self, request_id):
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", request_id):
            raise ValueError("Invalid request ID.")
        # Only the runner receives the token, even if a provider supplies its own URLs.
        target = f"{self.url}/{request_id}"
        return SyncRequestHandle(
            request_id=request_id,
            response_url=target,
            status_url=target + "/status",
            cancel_url=target + "/cancel",
            client=self.session,
        )

    def submit(self, input, *, confirmed=False):
        scope = self.info()
        if not scope["local"] and not confirmed:
            raise ValueError("Review the endpoint and confirm provider charges first.")
        payload = {"endpoint": scope["endpoint"], "input": input, "confirmed": confirmed}
        # A timed-out call can have reached the provider. Never retry submissions.
        receipt = self.session.post(self.url, json=payload).raise_for_status().json()
        return self.handle(receipt["request_id"])


@click.command()
@click.argument("action", type=click.Choice(["info", "submit", "status", "result", "cancel"]))
@click.argument("request_id", required=False)
@click.option("--input", "payload", help="JSON object. Use - to read from standard input.")
@click.option("--confirm-hosted", is_flag=True, help="Allow this submission to incur provider charges.")
def cli(action, request_id, payload, confirm_hosted):
    """Use only the endpoint and request IDs authorized for this SDK token."""
    try:
        with Client() as client:
            if action == "info":
                data = client.info()
            elif action == "submit":
                if not payload:
                    raise click.UsageError("Supply --input with a JSON object.")
                args = json.loads(click.get_text_stream("stdin").read() if payload == "-" else payload)
                job = client.submit(args, confirmed=confirm_hosted)
                data = {"request_id": job.request_id}
            else:
                if not request_id:
                    raise click.UsageError("Supply the ID returned by submit.")
                job = client.handle(request_id)
                if action == "status":
                    state = job.status(with_logs=True)
                    data = {"status": type(state).__name__, **asdict(state)}
                elif action == "cancel":
                    job.cancel()
                    data = {"request_id": request_id, "cancellation_requested": True}
                else:
                    data = job.get()
            click.echo(json.dumps(data))
    except (ValueError, KeyError, httpx.HTTPStatusError) as error:
        raise click.ClickException(str(error)) from None
    except Exception:
        raise click.ClickException(
            "Check runner access and existing requests with info before trying again."
        ) from None


if __name__ == "__main__":
    cli()

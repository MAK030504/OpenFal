<h1 align="center">OpenFal</h1>

<p align="center">
  <strong>An open-source, self-hosted alternative to fal.ai for AI media inference.</strong><br>
  One API for image, video, and audio jobs on your own GPUs or hosted providers.
</p>

<p align="center">
  <a href="#how-a-job-would-run">Job lifecycle</a> ·
  <a href="#a-retry-that-should-be-safe">Retry example</a> ·
  <a href="https://github.com/imagine-art/OpenFal/issues/new">Propose a workload</a> ·
  <a href="https://discord.gg/ETFn9MzWvG">ImagineArt Discord</a>
</p>

**Project status: Design.** [ImagineArt](https://oss.imagine.art) is planning OpenFal. This repository describes the proposed architecture. There’s no server, SDK, or deployment package to install yet.

## How a job would run

A video render can outlast the connection that started it. The goal is to let an application submit work once, disconnect, and come back for the result using a job ID.

```mermaid
flowchart LR
    App[Your app] -->|Submit| API[Inference API]
    API -->|Enqueue| Q[Job queue]
    Q --> Worker[Worker]
    Worker -->|Local model| GPU[Your GPU]
    Worker -->|Provider API key| Provider[Hosted model]
    GPU --> Result[Job status and output]
    Provider --> Result
    App -->|Check job ID| Result
```

| Component | Proposed responsibility |
| --- | --- |
| Inference API | Validate model inputs, accept a job, and return an ID the client can use to check progress. |
| Queue and workers | Schedule work on a compatible worker and record each attempt. |
| Model adapters | Translate a job into the inputs expected by a local model or a hosted provider. |
| Results | Return the output location on success or an actionable error on failure. |

The first design question is how to keep the job lifecycle consistent while letting each model expose its own controls. A video model needs duration and frame rate. A speech model needs a voice and a script.

## A retry that should be safe

Imagine a client submits an image-to-video job. The provider accepts it, but the connection drops before the client receives a response.

1. The client retries with the same request key and inputs.
2. OpenFal should return the original job ID and check the existing provider job.
3. If the provider cannot confirm whether it accepted the request, the worker should flag the uncertainty before starting another billable render.

This is a proposed acceptance test. Provider support for recovery and cancellation will need to be documented individually.

## Help define the first workload

[Propose a model or deployment](https://github.com/imagine-art/OpenFal/issues/new). Include a sample input, expected output, typical job duration, and the GPU or provider you use. Leave out credentials and private media.

To follow releases, choose **Watch → Custom → Releases** on GitHub.

---

OpenFal is an independent ImagineArt project. It has no affiliation with fal.ai.

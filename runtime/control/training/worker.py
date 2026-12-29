"""Bridge to mflux 0.25.0. No network access or user-supplied launch arguments."""
import hashlib
import json
import math
import os
from importlib.metadata import version
from pathlib import Path
import shutil
import sys
from zipfile import ZipFile

# Tongyi-MAI/Z-Image, Apache-2.0, revision 04cc4abb7c5069926f75c9bfde9ef43d49423021.
BASE = {
    "text_encoder/model-00001-of-00003.safetensors": "328a91d3122359d5547f9d79521205bc0a46e1f79a792dfe650e99fc2d651223",
    "text_encoder/model-00002-of-00003.safetensors": "6cd087b316306a68c562436b5492edbcf6e16c6dba3a1308279caa5a58e21ca5",
    "text_encoder/model-00003-of-00003.safetensors": "7ca841ee75b9c61267c0c6148fd8d096d3d21b6d3e161256a9b878154f91fc52",
    "transformer/diffusion_pytorch_model-00001-of-00002.safetensors": "ecd5df7768856215812af84d5cc785ba9d84c6d8c84e6939c7ccf30a2e0d2425",
    "transformer/diffusion_pytorch_model-00002-of-00002.safetensors": "e2d5fb75ca504b2d669a33af9380b68e0c1632ecddbfca85f82631958a4b81b1",
    "vae/diffusion_pytorch_model.safetensors": "f5b59a26851551b67ae1fe58d32e76486e1e812def4696a4bea97f16604d40a3",
}


def report(stage, **values):
    Path("progress.tmp").write_text(json.dumps({"stage": stage, **values}, allow_nan=False))
    os.replace("progress.tmp", "progress.json")


def train(resume):
    from mflux.models.common.training.runner import TrainingRunner
    from mflux.models.common.training.state.training_state import TrainingState
    from mflux.models.common.training.statistics.statistics import Statistics
    from safetensors import safe_open

    # Mirror the trainer's own observations. Keep only fully written checkpoints
    # for cancellation/recovery, even if interrupted while creating the next one.
    append = Statistics.append_values
    save = TrainingState.save

    def record(self, step, loss):
        append(self, step, loss)
        report("Training", step=step, loss=list(zip(self.steps, self.losses)))

    def checkpoint(self, adapter, training_spec):
        save(self, adapter, training_spec)
        folder = Path(training_spec.checkpoint.output_path)
        step = self.iterator.num_iterations
        if not step:
            return
        path = folder / "checkpoints" / f"{step:07d}_checkpoint.zip"
        shutil.copyfile(path, "latest.tmp")
        os.replace("latest.tmp", "latest.zip")
        for old in path.parent.glob("*_checkpoint.zip"):
            if old != path:
                old.unlink()

    Statistics.append_values = record
    TrainingState.save = checkpoint
    report("Preparing pictures")
    TrainingRunner.train(config_path=None if resume else "train.json",
                         resume_path="latest.zip" if resume else None)
    with ZipFile("latest.zip") as archive:
        files = json.loads(archive.read("checkpoint.json"))["files"]
        losses = json.loads(archive.read(files["loss"]))["step_loss"]
        if not losses or not all(math.isfinite(row["loss"]) for row in losses):
            raise ValueError("Training produced no usable loss measurements.")
        with archive.open(files["lora_adapter"]) as src, open("adapter.tmp", "wb") as dest:
            shutil.copyfileobj(src, dest)
    with safe_open("adapter.tmp", framework="numpy") as weights:
        if not weights.keys() or weights.metadata().get("model") != "z-image":
            raise ValueError("Incompatible adapter.")
    os.replace("adapter.tmp", "adapter.safetensors")


def render(model_path):
    from mflux.models.common.config.model_config import ModelConfig
    from mflux.models.z_image.variants.z_image import ZImage
    from safetensors import safe_open

    report("Loading your style")
    with safe_open("adapter.safetensors", framework="numpy") as weights:
        if weights.metadata().get("model") != "z-image":
            raise ValueError("Use an adapter trained with Z-Image.")
    sample = json.loads(Path("sample.json").read_text())
    model = ZImage(model_config=ModelConfig.z_image(), model_path=model_path, quantize=4,
                   lora_paths=["adapter.safetensors"], lora_scales=[sample["scale"]])
    report("Generating a picture")
    result = model.generate_image(seed=sample["seed"], prompt=sample["prompt"],
                                  height=512, width=512, guidance=4.0, num_inference_steps=28)
    result.save("output.tmp.png", overwrite=True)
    os.replace("output.tmp.png", "output.png")


if __name__ == "__main__":
    os.umask(0o077)
    if version("mflux") != "0.25.0":
        raise ValueError("Install mflux 0.25.0.")
    config = json.loads(Path("train.json").read_text())
    action = sys.argv[1]
    if config["model"] != "z-image":
        raise ValueError("Use the Z-Image base.")
    for i, (name, expected) in enumerate(BASE.items(), 1):
        report(f"Checking model files ({i} of {len(BASE)})")
        with (Path(config["model_path"]) / name).open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
                report("Check the Z-Image installation. One of the files does not match.")
                sys.exit(2)
    from mflux.models.common.resolution.prequantized_resolution import PrequantizedResolution
    with PrequantizedResolution.disabled():
        if action == "render":
            render(config["model_path"])
        elif action in ("submit", "resume"):
            train(action == "resume")
        else:
            raise ValueError("Unknown action")

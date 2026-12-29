import { zImage } from './workflows/z-image.mjs';
import { installPack, packBytes } from './pack-install.mjs';
import { download } from './adapters/huggingface.mjs';
import { homedir, totalmem, platform, arch } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { statfs, stat, link, rm, open } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const GiB = 2 ** 30;
const exec = promisify(execFile);
export const catalog = [
  {
    id: 'sdxl', name: 'sd_xl_base_1.0.safetensors', repo: 'stabilityai/stable-diffusion-xl-base-1.0',
    revision: '462165984030d82259a11f4367a4eed129e94a7b',
    size: 6938078334, sha: '31e35c80fc4829d14f90153f4c74cd59c90b779f6afe05a74cd6120b893f7e5b',
    license: 'CreativeML Open RAIL++-M', minVRAM: 8, minUnified: 24, pixels: 1024
  },
  {
    id: 'sd15', name: 'v1-5-pruned-emaonly.safetensors', repo: 'stable-diffusion-v1-5/stable-diffusion-v1-5',
    revision: '451f4fe16113bff5a5d2269ed5ad43b0592e9a14',
    size: 4265146304, sha: '6ce0161689b3853acaa03779ec93eafe75a02f4ced659bee03f50797806fa2fa',
    license: 'CreativeML Open RAIL-M', minVRAM: 4, minUnified: 16, pixels: 512
  },
  zImage
];

export async function checkpointDir() {
  const homes = process.env.COMFYUI_DIR ? [process.env.COMFYUI_DIR] : [
    join(homedir(), 'ComfyUI'), join(homedir(), 'Documents', 'ComfyUI'), join(process.cwd(), 'ComfyUI'),
    fileURLToPath(new URL('./.local/ComfyUI', import.meta.url))
  ];
  for (const home of homes) {
    const path = join(home, 'models', 'checkpoints');
    if (await stat(path).then(s => s.isDirectory(), () => false)) return path;
  }
  return null;
}

export async function hardware(devices, directory) {
  const memoryGB = Math.round(totalmem() / GiB);
  const diskGB = directory ? await statfs(directory).then(s => Math.floor(s.bavail * s.bsize / 1e9), () => null) : null;
  const device = devices?.[0];
  const unified = device ? device.type === 'mps' : platform() === 'darwin' && arch() === 'arm64';
  let gpu = device?.type === 'mps' ? 'Apple Silicon (MPS, shared memory)' : device?.name || (unified ? 'Apple Silicon (shared memory)' : 'No GPU detected');
  let vramGB = device && !unified && device.type !== 'cpu' ? (device.vram_total || 0) / GiB : 0;
  if (!device && !unified) {
    try {
      const { stdout } = await exec('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { timeout: 2500 });
      const [name, mib] = stdout.split('\n')[0].split(',');
      if (Number(mib) > 0) { gpu = name; vramGB = Number(mib) / 1024; }
    } catch { /* Unsupported driver. Let ComfyUI report its device when it starts. */ }
  }
  return { gpu, vramGB: Math.round(vramGB * 10) / 10, memoryGB, diskGB, unified };
}

// The old ranking is available only after a manual, restricted-model choice.
export function recommendManual(hw, models, choice) {
  const { unified, memoryGB, vramGB, diskGB } = hw;
  const fits = catalog.filter(m => !m.files && (!choice || m.id === choice)).filter(m => unified ? memoryGB >= m.minUnified : vramGB >= m.minVRAM && memoryGB >= 8);
  const ready = fits.find(m => models.includes(m.name));
  const candidate = ready || fits.find(m => diskGB === null || diskGB >= Math.ceil(m.size / 1e9) + 1);
  if (!candidate) return { recommendation: null, reason: fits.length
    ? 'Insufficient free space for a compatible download plus 1 GB of headroom.'
    : 'No automatic fit. Start GPU-enabled ComfyUI, choose your own checkpoint or use a provider.' };
  const { id, name, size, license, repo } = candidate;
  const device = unified ? memoryGB + ' GB unified memory' : vramGB + ' GB VRAM';
  return {
    recommendation: { id, name, gb: Math.ceil(size / 1e8) / 10, license, url: 'https://huggingface.co/' + repo, installed: !!ready },
    reason: (ready ? 'Already available. ' : '') + device + ' · try ' + candidate.pixels + 'px, batch 1.' +
      (diskGB === null && !ready ? ' Set COMFYUI_DIR to your ComfyUI folder and restart the runner to install.' : '')
  };
}

export async function imagePackBytes(directory) {
  return directory ? packBytes(zImage, directory).catch(() => 0) : 0;
}

export function recommend(hw, models, savedBytes = 0) {
  const installed=models.includes(zImage.name);
  const fits=hw.unified ? hw.memoryGB>=zImage.minUnified : hw.memoryGB>=zImage.minRAM && hw.vramGB>=zImage.minVRAM;
  const required = Math.ceil((zImage.size - savedBytes)/1e9) + 1;
  const room=installed || hw.diskGB===null || hw.diskGB>=required;
  const manualOptions=catalog.filter(m=>!m.files).map(m=>recommendManual(hw,models,m.id).recommendation).filter(Boolean);
  const recommendation=fits && room ? {
    id:zImage.id, name:zImage.name, installed, license:zImage.license,
    url:'https://huggingface.co/'+zImage.repo, gb:Math.ceil((zImage.size - savedBytes)/1e8)/10, resume: savedBytes > 0
  } : null;
  const reason=!fits ? 'This computer may need more memory. Try a browser tool or choose a model.' :
    !room ? 'Make sure you have ' + required + ' GB free, then check again.' :
    installed ? 'Ready on this computer.' :
    hw.diskGB===null ? 'Open ComfyUI Desktop and restart the app to find your models.' :
    'Fits this computer. You can download it once and use it across the studios.';
  return {recommendation,manualOptions,reason};
}

export function installationChoice(result, input) {
  if(input.id===zImage.id) {
    return result.comfy && result.recommendation?.id===zImage.id && !result.recommendation.installed ? zImage : null;
  }
  if(input.acceptLicense!==true) return null;
  const selected=input.manual===true ? result.manualOptions.find(m=>m.id===input.id) :
    recommendManual(result,result.models).recommendation;
  return selected?.id===input.id && !selected.installed ? catalog.find(m=>m.id===input.id) : null;
}

export { download };

// Publish only verified files. A hard link fails safely if another install won the race.
export async function install(model, directory, report, source = download, signal) {
  signal?.throwIfAborted();
  if(model.files) return installPack(model,directory,report,source,signal);
  const destination = join(directory, model.name);
  const partial = join(directory, '.' + randomUUID() + '.part');
  const hash = createHash('sha256');
  let bytes = 0;
  try {
    if (await stat(destination).then(() => true, () => false)) throw Error('File already exists. Check your ComfyUI folder and refresh ComfyUI.');
    const stream = await source(model, 0, signal);
    const file = await open(partial, "wx", 0o600);
    await pipeline(stream.getReader ? Readable.fromWeb(stream, { signal }) : stream, async function* (chunks) {
      for await (const chunk of chunks) {
        bytes += chunk.length;
        if (bytes > model.size) throw Error('Download larger than expected.');
        hash.update(chunk);
        report(Math.min(99, Math.floor(bytes * 100 / model.size)));
        yield chunk;
      }
    }, file.createWriteStream(), { signal });
    if (bytes !== model.size || hash.digest('hex') !== model.sha) throw Error('Download failed size or SHA-256 verification.');
    signal?.throwIfAborted();
    await link(partial, destination);
    report(100);
  } finally { await rm(partial, { force: true }); }
}

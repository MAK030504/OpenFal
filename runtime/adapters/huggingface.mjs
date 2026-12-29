export async function download(model, offset = 0, signal) {
  const hub = await import('@huggingface/hub').catch(() => { throw Error('Run npm ci --prefix runtime, then retry.'); });
  signal?.throwIfAborted()
  const file = await hub.downloadFile({
    repo: model.repo, revision: model.revision, path: model.path || model.name, xet: false,
    // Hub uses the supplied fetch for both the metadata lookup and ranged WebBlob reads.
    fetch: signal && ((url, init) => fetch(url, {
      ...init, signal: init?.signal ? AbortSignal.any([signal, init.signal]) : signal,
    })),
  })
  if (!file || file.size !== model.size) throw Error('Unexpected model size from Hugging Face.');
  return (offset ? file.slice(offset) : file).stream();
}

export default {
  id: 'huggingface', contract: 'checkpoint/1', version: '1.0.0', download
};

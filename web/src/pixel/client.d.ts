export function makeSprite(options: {
  prompt: string;
  seed?: number;
  signal?: AbortSignal;
  onProgress?: (percent: number | null, label: string) => void;
}): Promise<Blob>;

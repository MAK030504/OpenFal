async function createQueue(credentials) {
  const { createFalClient } = await import('@fal-ai/client');
  return createFalClient({ credentials, retry: { maxRetries: 0 } }).queue;
}

export default {
  id: 'fal-queue', contract: 'queue/1', version: '1.0.0', createQueue
};

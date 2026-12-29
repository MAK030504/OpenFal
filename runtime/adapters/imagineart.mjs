import { models } from './image-routes.mjs';
import { poll } from '../transport.mjs';

export default {
  id: 'imagineart', contract: 'hosted-image/1', version: '1.0.0',
  async generate(prompt, api, pause) {
    const task = await api('/v1/image/generate', { model: models.imagineart[0], input: { prompt } });
    const job = await poll('imagineart', task.data?.id, pause,
      async id => (await api('/v1/generations/' + id + '/status')).data);
    const first = Array.isArray(job.images) ? job.images[0] : job.images;
    return first?.url || first;
  }
};

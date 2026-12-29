// @fal-ai/client 1.11.0-alpha.4, https://github.com/fal-ai/fal-js (MIT).
// The stable inference SDK is kept separate until it ships the agent surface.
import { z } from 'zod'

const id = z.string().regex(/^[a-zA-Z0-9_-][a-zA-Z0-9._:-]{0,255}$/)
const text = (n) => z.string().trim().min(1).max(n)
const positive = z.number().int().nonnegative()
const steps = z.array(z.object({
  id: id.optional(),
  label: text(500),
  endpoint_id: text(200).nullable().optional(),
  model_pinned: z.boolean(),
  requires_approval: z.boolean(),
})).min(1).max(50)
const answer = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('approval'), decision: z.enum(['approve', 'reject']) }),
  z.object({ kind: z.literal('answers'), answers: z.array(z.object({
    question_id: id, selected_option_ids: z.array(id).max(20), text: text(2000).optional(),
  }).refine((v) => v.selected_option_ids.length > 0 || !!v.text)).min(1).max(20) }),
])
const settings = z.object({
  aspect_ratio: z.enum(['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9']).optional(),
  resolution: z.enum(['720p', '1080p', '2K', '4K']).optional(),
  duration: z.number().int().min(1).max(120).optional(),
  generate_audio: z.boolean().optional(),
})
const mediaUrl = z.string().max(8192).regex(/^https:\/\/(?:[a-z0-9-]+\.)*fal\.media\//i)
const attachment = z.discriminatedUnion('type', [
  z.object({ type: z.literal('input_file'), file_url: mediaUrl,
    mime_type: z.enum(['video/mp4', 'video/webm', 'audio/wav', 'audio/x-wav', 'audio/mpeg']) }),
  z.object({ type: z.literal('fal.input_artifact'), artifact_id: id }),
  z.object({ type: z.literal('input_image'), image_url: mediaUrl }),
])

// Do not expose a generic SDK dispatcher or accept routes, credentials or
// arbitrary file URLs from the web page. Only the paired owner reaches /agent.
export async function hostedAgent(body, { agent, storage }) {
  const read = { timeoutMs: 30000 }
  const changed = () => {
    if (body.confirmed !== true) throw Error('Review the hosted action and possible charges first.')
    return read
  }
  const mutation = () => ({ ...changed(), idempotencyKey: z.uuid().parse(body.key) })
  const chat = () => id.parse(body.chat)
  const project = () => id.parse(body.project)
  const resource = () => id.parse(body.id)
  const plan = () => ({ conversation: chat(), expected_revision: positive.parse(body.revision) })
  const commands = {
    sequenceSetting: async () => {
      const preferences = body.enabled === undefined
        ? await agent.preferences.retrieve(read)
        : await agent.preferences.update('general', { sequencerEnabled: z.boolean().parse(body.enabled) }, changed())
      return { enabled: preferences.general?.sequencerEnabled }
    },
    models: () => agent.models.listAgentModels(read),
    projects: () => agent.projects.list(read),
    newProject: () => agent.projects.create({ name: text(120).parse(body.name) }, changed()),
    newChat: () => agent.projects.conversations.create(project(), { title: text(120).parse(body.name) }, changed()),
    chats: () => agent.projects.conversations.list(project(), read),
    history: () => agent.conversations.items.list(chat(), { ...read, limit: 50, cursor: text(2048).optional().parse(body.cursor) }),
    fork: () => agent.conversations.fork(chat(), { createProject: true }, changed()),
    memory: () => agent.projects.memory.retrieve(project(), read),
    addMemory: () => agent.projects.memory.create(project(), { kind: 'preference', content: text(2000).parse(body.text) }, changed()),
    updateMemory: () => agent.projects.memory.update(project(), resource(), { content: text(2000).parse(body.text) }, changed()),
    pinMemory: () => agent.projects.memory.update(project(), resource(), { pinned: z.boolean().parse(body.pinned) }, changed()),
    removeMemory: () => agent.projects.memory.update(project(), resource(), { status: 'deleted' }, changed()),
    documents: () => agent.projects.documents.list(project(), read),
    document: () => agent.projects.documents.upload(project(), new File(
      [text(500000).parse(body.text)], text(100).regex(/^[^/\\]+\.(md|txt)$/i).parse(body.name),
      { type: 'text/plain' },
    ), changed()),
    previewDocument: () => agent.projects.documents.preview(project(), resource(), read),
    retryDocument: () => agent.projects.documents.retry(project(), resource(), changed()),
    removeDocument: () => agent.projects.documents.remove(project(), resource(), changed()),
    skills: () => agent.skills.list({}, read),
    skill: () => {
      const content = { name: text(80).parse(body.name), description: text(500).parse(body.description), body: text(12000).parse(body.text) }
      return body.id ? agent.skills.save(resource(), content, changed()) : agent.skills.create(content, changed())
    },
    removeSkill: () => agent.skills.uninstall(resource(), changed()),
    queue: () => agent.queue.retrieve(chat(), read),
    edit: () => agent.queue.edit(chat(), resource(), text(6000).parse(body.text), changed()),
    remove: () => agent.queue.cancel(chat(), resource(), changed()),
    pause: () => agent.queue.setHalted(chat(), z.boolean().parse(body.halted), changed()),
    upload: async () => {
      changed()
      const source = z.string().max(13981100).regex(/^data:(image\/(png|jpeg|webp)|video\/(mp4|webm)|audio\/(wav|x-wav|mpeg));base64,[A-Za-z0-9+/]+=*$/).parse(body.source)
      const [header, encoded] = source.split(',')
      const file = new Blob([Buffer.from(encoded, 'base64')], { type: header.slice(5, -7) })
      return { url: await storage.upload(file) }
    },
    send: () => {
      const prompt = text(6000).parse(body.text)
      const files = z.array(attachment).max(8).parse(body.files || [])
      const skills = z.array(text(80)).max(12).parse(body.skills || [])
      return agent.responses.create({
        conversation: chat(),
        input: files.length ? [{ role: 'user', content: [{ type: 'input_text', text: prompt }, ...files] }] : prompt,
        ...(body.model ? { model: text(200).parse(body.model) } : {}),
        fal: {
          on_ambiguity: 'ask',
          ...(skills.length ? { skills } : {}),
          generation_settings_overrides: {
            reviewBeforeGenerating: true,
            preferences: settings.parse(body.preferences || {}),
          },
        },
      }, mutation())
    },
    check: () => agent.responses.retrieve(resource(), read),
    cancel: () => agent.responses.cancel(resource(), mutation()),
    answer: () => agent.responses.answer(resource(), {
      input_request_id: id.parse(body.request), answer: answer.parse(body.answer),
    }, mutation()),
    plan: () => agent.plans.retrieve(resource(), { conversation: chat(), ...read }),
    editPlan: () => agent.plans.update(resource(), { ...plan(), steps: steps.parse(body.steps) }, mutation()),
    runPlan: () => agent.plans.run(resource(), plan(), mutation()),
    refreshFile: () => agent.artifacts.retrieve(resource(), read),
  }
  if (!Object.hasOwn(commands, body.action)) throw Error('Choose a supported Agent action.')
  try {
    const data = await commands[body.action]()
    if (data?.fal?.conversation_id) {
      // The SDK exposes derived getter properties which JSON skips. Send
      // only the visible response; do not persist internal activity details.
      const { activities, ...fal } = data.fal
      return { data: { id: data.id, status: data.status, output: data.output, usage: data.usage,
        text: data.output_text, pending: data.pending_inputs, artifacts: data.artifacts, error: data.error, fal } }
    }
    return { data }
  } catch (error) {
    if (error instanceof z.ZodError) throw Error('Review the selected files, names and settings.')
    if (error.status === 401 || error.status === 403) throw Error('Use a provider key with Agent permission.')
    if (error.status === 409) throw Error('This plan changed. Refresh the plan before trying again.')
    if (error.status === 404) throw Error('This item cannot be found. Check the selected account.')
    if (error.status === 429) throw Error('The provider is busy. Wait a minute and retry.')
    if (error.status === 400 || error.status === 422) throw Error('The provider rejected these settings. Check the fields and try again.')
    if (body.confirmed !== true && error.message?.startsWith('Review the hosted')) throw error
    throw Error('The provider did not confirm the action. Check your chat before trying again.')
  }
}

export const editor = async (ctx) => (await import('./editor.js')).editor(ctx)
export { training } from './training.js'
export { agent } from './agent.js'

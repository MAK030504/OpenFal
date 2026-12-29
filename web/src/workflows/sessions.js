import Dexie from 'dexie'
import { copies, collectionKey } from './template-directory.js'

// Keep the graph index compatible with saved template copies. Large run outputs
// and playable blobs go to IndexedDB and never pass through localStorage.
const sessions = new Dexie('openfal-workflow-sessions')
sessions.version(1).stores({ runs: 'id' })

export async function saveWorkflow(graph, view, run) {
  const id = run ? crypto.randomUUID() : undefined
  if (id) await sessions.runs.put({ id, ...run })
  let previous
  try {
    const all = copies()
    previous = all.find((g) => g.name === graph.name)
    const rest = all.filter((g) => g.name !== graph.name)
    localStorage.setItem(collectionKey, JSON.stringify([{ ...graph, view, session: id }, ...rest]))
  } catch (error) {
    if (id) await sessions.runs.delete(id)
    throw error
  }
  if (previous?.session) await sessions.runs.delete(previous.session)
}
export const readRun = (id) => sessions.runs.get(id)

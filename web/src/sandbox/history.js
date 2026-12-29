import Dexie from 'dexie'
const store = new Dexie('openfal-comparisons-v1')
store.version(1).stores({ rounds: 'id,at' })
store.version(2).stores({ drafts: 'id' })

// Avoid writing the same full-size photo for every keypress, or keeping pictures
// the user removed from the draft. Only store states that use its current inputs.
export function draftEdits(images, journal) {
  if (!journal) return
  const states = journal.states.map(({ images: refs, ...fields }) => {
    const positions = refs.map((ref) => images.indexOf(ref))
    return positions.includes(-1) ? null : { ...fields, images: positions }
  })
  const start = states.lastIndexOf(null, journal.index) + 1
  const end = states.indexOf(null, journal.index)
  return { index: journal.index - start, states: states.slice(start, end < 0 ? undefined : end) }
}
export function restoreEdits({ images, journal }) {
  if (!journal) return
  const states = journal.states.map((state) => ({ ...state, images: state.images.map((i) => images[i]) }))
  return { index: journal.index, states }
}
export const history = {
  contract: 1,
  version: '1.0.0',
  load: () => store.rounds.orderBy('at').reverse().limit(12).toArray(),
  remove: (id) => store.rounds.delete(id),
  draft: () => store.drafts.get('composer'),
  saveDraft: (draft, changes) =>
    store.drafts.put({ ...draft, id: 'composer', journal: draftEdits(draft.images, changes) }),
  save(round) {
    return store.transaction('rw', store.rounds, async () => {
      await store.rounds.put(round)
      const expired = await store.rounds.orderBy('at').reverse().offset(12).primaryKeys()
      await store.rounds.bulkDelete(expired)
    })
  },
}

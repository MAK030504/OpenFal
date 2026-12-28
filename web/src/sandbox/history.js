import Dexie from 'dexie'
const store = new Dexie('openfal-comparisons-v1')
store.version(1).stores({ rounds: 'id,at' })
export const history = {
  contract: 1,
  version: '1.0.0',
  load: () => store.rounds.orderBy('at').reverse().limit(12).toArray(),
  remove: (id) => store.rounds.delete(id),
  save(round) {
    return store.transaction('rw', store.rounds, async () => {
      await store.rounds.put(round)
      const expired = await store.rounds.orderBy('at').reverse().offset(12).primaryKeys()
      await store.rounds.bulkDelete(expired)
    })
  },
}

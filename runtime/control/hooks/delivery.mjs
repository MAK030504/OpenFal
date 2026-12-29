import retry from 'retry'
import { setTimeout as pause } from 'node:timers/promises'

// Each attempt is a separate queue task. Waiting between attempts must not
// occupy a slot or let a manual replay race a scheduled send.
export async function deliverWithRetries(send, enabled, signal, wait = pause) {
  const delays = retry.timeouts({ retries: enabled ? 2 : 0, factor: 3 })
  let result = await send()
  for (const delay of delays) {
    if (result.outcome === 'delivered' || signal.aborted) break
    if (result.status != null && result.status < 500 && ![408, 429].includes(result.status)) break
    await wait(delay, undefined, { signal })
    signal.throwIfAborted()
    result = await send()
  }
  return result
}

export function receiptPolicy(db, account, receiver) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS hook_policy (
      account TEXT, receiver TEXT, days INTEGER, retries INTEGER, selection TEXT, PRIMARY KEY (account, receiver)
    );
    CREATE TABLE IF NOT EXISTS hook_expiry (idx INTEGER PRIMARY KEY, expires INTEGER);
    CREATE INDEX IF NOT EXISTS by_hook_expiry ON hook_expiry (expires);
  `)
  const scope = [account || '', receiver || '']
  const read = db.prepare('SELECT days, retries, selection FROM hook_policy WHERE account=? AND receiver=?')
  const expired = db.prepare(`UPDATE hook_inbox SET payload=NULL WHERE payload IS NOT NULL
    AND idx IN (SELECT idx FROM hook_expiry WHERE expires<=?)`)
  return {
    preferences() {
      const settings = read.get(...scope)
      return { days: settings?.days ?? 0, retries: !!settings?.retries }
    },
    selection() {
      const stored = read.get(...scope)?.selection
      return stored && JSON.parse(stored)
    },
    save(days, retries, kinds) {
      db.prepare('INSERT OR REPLACE INTO hook_policy VALUES(?,?,?,?,?)').run(...scope, days, Number(retries), JSON.stringify(kinds))
    },
    retain({ idx, at }, days) {
      if (days) db.prepare('INSERT INTO hook_expiry VALUES (?,?)').run(idx, at + days * 86400000)
    },
    purge(now = Date.now()) {
      // Keep the original receipt ID even after erasing its result.
      expired.run(now)
    },
    check(idx) {
      const inbox = db.prepare('SELECT account FROM hook_inbox WHERE idx=?').get(idx)
      if (inbox && inbox.account !== account) throw Error('This receipt is unavailable for this account.')
    },
    recent() {
      return db.prepare(`SELECT e.* FROM events e LEFT JOIN hook_inbox i ON e.idx=i.idx
        WHERE i.idx IS NULL OR i.account=? ORDER BY e.idx DESC LIMIT 100`).all(account ?? null)
    },
  }
}

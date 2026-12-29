import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { createMongoAbility, subject } from '@casl/ability'
import { z } from 'zod'
import { periodStart } from './period.mjs'

const label = z.string().trim().min(1).max(80)
const role = z.enum(['submitter', 'creator', 'reader'])
const allowed = { submitter: ['submit'], creator: ['submit', 'result', 'cancel'], reader: ['result'] }
const digest = secret => createHash('sha256').update(secret).digest('hex')
const expired = 'This key was revoked or expired. Ask your team owner for another one.'

// The paired owner manages one local organization. A grant applies to one
// member and one deployment. Job ownership survives revocation and key rotation.
export function teamService({ db, all, one, run }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS org_profile (id INTEGER PRIMARY KEY, owner TEXT, organization TEXT);
    CREATE TABLE IF NOT EXISTS teams (id TEXT PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE, locked INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS team_members (id TEXT PRIMARY KEY, team TEXT, name TEXT COLLATE NOCASE, role TEXT, removed INTEGER);
    CREATE UNIQUE INDEX IF NOT EXISTS active_members ON team_members(team,name) WHERE removed IS NULL;
    CREATE TABLE IF NOT EXISTS team_keys (
      id TEXT PRIMARY KEY, member TEXT, name TEXT, endpoint TEXT, digest TEXT UNIQUE, expires INTEGER, lastUsed INTEGER
    );
    CREATE TABLE IF NOT EXISTS team_usage (job TEXT PRIMARY KEY, team TEXT, member TEXT, grantId TEXT, endpoint TEXT, at INTEGER);
    CREATE INDEX IF NOT EXISTS team_period ON team_usage(team,at);
    CREATE TABLE IF NOT EXISTS team_limits (
      team TEXT, target TEXT, period TEXT, threshold INTEGER, block INTEGER, PRIMARY KEY(team,target,period)
    );
    CREATE TABLE IF NOT EXISTS team_audit (idx INTEGER PRIMARY KEY, team TEXT, actor TEXT, event TEXT, detail TEXT, at INTEGER);
    CREATE INDEX IF NOT EXISTS team_history ON team_audit(team,idx);
  `)
  const audit = (team, event, detail, actor = 'Owner') =>
    run('INSERT INTO team_audit(team,actor,event,detail,at) VALUES (?,?,?,?,?)',
      team, actor, event, detail, Date.now())
  const lookup = secret => one(`SELECT k.id, k.endpoint, m.id AS member, m.name, m.role, m.team, t.locked
    FROM team_keys k JOIN team_members m ON m.id=k.member JOIN teams t ON t.id=m.team
    WHERE k.digest=? AND k.expires>? AND m.removed IS NULL`, digest(secret), Date.now())
  const members = team => all('SELECT id,name,role FROM team_members WHERE team=? AND removed IS NULL ORDER BY name',team)
  const grants = team => all(`SELECT k.id, k.member, k.name, k.endpoint, k.expires, k.lastUsed
    FROM team_keys k JOIN team_members m ON m.id=k.member
    WHERE m.team=? AND k.digest IS NOT NULL AND k.expires>? AND m.removed IS NULL`,team,Date.now())

  function limits(team, now, grant) {
    const list = all('SELECT target,period,threshold,block FROM team_limits WHERE team=?', team)
    return list.filter(l => !grant || [team, grant.member, grant.id].includes(l.target)).map(l => ({
      ...l,
      used: one(`SELECT count(*) AS n FROM team_usage WHERE team=? AND at>=?
        AND ? IN (team,member,grantId)`,team,periodStart(l.period, now),l.target).n,
    }))
  }
  function snapshot(input) {
    const teams = all('SELECT * FROM teams ORDER BY name')
    const team = input.team || teams[0]?.id
    if (team && !teams.some(t => t.id === team)) throw Error('Choose an existing team.')
    const period = z.enum(['Daily','Weekly','Monthly','All']).parse(input.period ?? 'Monthly')
    const start = period === 'All' ? 0 : periodStart(period)
    const since = input.before ? z.number().int().positive().parse(input.before) : Number.MAX_SAFE_INTEGER
    return {
      profile: one('SELECT owner,organization FROM org_profile WHERE id=1'),
      teams, team, period, start,
      apps: all('SELECT name FROM apps ORDER BY name').map(a => a.name),
      members: team ? members(team) : [],
      grants: team ? grants(team) : [],
      limits: team ? limits(team,Date.now()) : [],
      usage: team ? all(`SELECT m.name AS member, k.name AS key, u.endpoint, u.grantId, count(*) AS requests,
        sum(CASE WHEN j.status='completed' THEN 1 ELSE 0 END) AS completed,
        sum(CASE WHEN j.status IN ('failed','interrupted') THEN 1 ELSE 0 END) AS failed,
        sum(CASE WHEN j.status='cancelled' THEN 1 ELSE 0 END) AS cancelled,
        sum(CASE WHEN j.status IS NULL THEN 1 ELSE 0 END) AS deleted
        FROM team_usage u JOIN team_members m ON u.member=m.id JOIN team_keys k ON u.grantId=k.id
        LEFT JOIN jobs j ON u.job=j.id WHERE u.team=? AND u.at>=? GROUP BY u.grantId ORDER BY requests DESC`,team,start) : [],
      audit: all(`SELECT idx,actor,event,detail,at FROM team_audit WHERE (team=? OR team IS NULL)
        AND idx<? AND at>=? ORDER BY idx DESC LIMIT 101`,team || null,since,start),
    }
  }

  function manage(input) {
    const { change, team, id } = input
    if (change === 'profile') {
      const owner = label.parse(input.owner), organization = label.parse(input.organization)
      run('INSERT OR REPLACE INTO org_profile VALUES(1,?,?)',owner,organization)
      audit(null,'Updated account',owner + ' · ' + organization)
      return {}
    }
    if (change === 'create') {
      const id = randomUUID(), name = label.parse(input.name)
      if (!run('INSERT OR IGNORE INTO teams(id,name) VALUES (?,?)', id,name).changes)
        throw Error('Choose a different team name.')
      audit(id,'Created team',name)
      return { team: id }
    }
    const selected = one('SELECT * FROM teams WHERE id=?',z.uuid().parse(team))
    if (!selected) throw Error('Choose an existing team.')
    const member = members(team).find(m => m.id === id)
    const keys = grants(team)
    if (change === 'lock') {
      const locked = Number(z.boolean().parse(input.locked))
      run('UPDATE teams SET locked=? WHERE id=?',locked,team)
      audit(team,locked ? 'Paused requests' : 'Resumed requests',selected.name)
    } else if (change === 'member') {
      const name = label.parse(input.name), access = role.parse(input.role)
      if (!run('INSERT OR IGNORE INTO team_members(id,team,name,role) VALUES (?,?,?,?)',
        randomUUID(),team,name,access).changes) throw Error('That person is already on this team.')
      audit(team,'Added member',name + ' · ' + access)
    } else if (change === 'role' && member) {
      const access = role.parse(input.role)
      run('UPDATE team_members SET role=? WHERE id=?',access,id)
      audit(team,'Changed access',member.name + ' · ' + access)
    } else if (change === 'remove' && member) {
      run('UPDATE team_members SET removed=? WHERE id=?',Date.now(),id)
      run('UPDATE team_keys SET digest=NULL WHERE member=?',id)
      run('DELETE FROM team_limits WHERE target=? OR target IN (SELECT id FROM team_keys WHERE member=?)',id,id)
      audit(team,'Removed member and revoked keys',member.name)
    } else if (change === 'issue' && member) {
      const endpoint = label.parse(input.endpoint), name = label.parse(input.name)
      if (!one('SELECT name FROM apps WHERE name=?',endpoint)) throw Error('Choose a deployed app.')
      const days = z.number().int().min(1).max(365).parse(input.days)
      const secret = 'team_' + randomBytes(32).toString('base64url')
      run('INSERT INTO team_keys(id,member,name,endpoint,digest,expires) VALUES(?,?,?,?,?,?)',
        randomUUID(),id,name,endpoint,digest(secret),Date.now()+days*86400000)
      audit(team,'Issued key',member.name + ' · ' + name + ' · ' + endpoint)
      return { secret }
    } else if (change === 'revoke' && keys.some(k => k.id === id)) {
      run('UPDATE team_keys SET digest=NULL WHERE id=?',id)
      run('DELETE FROM team_limits WHERE target=?',id)
      audit(team,'Revoked key',keys.find(k => k.id === id).name)
    } else if (change === 'limit' || change === 'unlimit') {
      const period = z.enum(['Daily','Weekly','Monthly']).parse(input.period)
      const target = id === team ? selected : member || keys.find(k => k.id === id)
      if (change === 'limit' && target) {
        const threshold = z.number().int().positive().max(10000000).parse(input.threshold)
        const block = Number(z.boolean().parse(input.block))
        run('INSERT OR REPLACE INTO team_limits VALUES (?,?,?,?,?)',team,id,period,threshold,block)
        audit(team,block ? 'Set limit' : 'Set alert',target.name + ' · ' + period + ' · ' + threshold)
      } else if (change === 'unlimit' &&
        run('DELETE FROM team_limits WHERE team=? AND target=? AND period=?',team,z.uuid().parse(id),period).changes) {
        audit(team,'Removed alert',(target?.name ?? 'Expired key') + ' · ' + period)
      } else throw Error('Select an existing alert or active key.')
    } else throw Error('Refresh the team and select an active member or key.')
    return {}
  }

  function authorize(input, secret, actions) {
    const grant = lookup(secret)
    if (!grant) throw Error(expired)
    const { team, member, endpoint, name, role } = grant
    const actor = 'Member · ' + name
    const action = input?.action
    const job = action === 'submit'
      ? { member, endpoint: z.string().parse(input.name) }
      : typeof input?.id === 'string' && one('SELECT member,endpoint FROM team_usage WHERE job=?',input.id)
    const ability = createMongoAbility([{ action: allowed[role],subject:'Job',conditions:{ member, endpoint } }])
    if (input?.rev !== undefined || !['submit', 'result', 'cancel'].includes(action) || !job || !ability.can(action,subject('Job',{ ...job }))) {
      return { denied: 'Your key cannot perform this action on that app or request.',
        log: [team,'Denied access',endpoint,actor] }
    }
    const now = Date.now()
    const rules = action === 'submit' ? limits(team,now,grant) : []
    if (action === 'submit' && (grant.locked || rules.some(l => l.block && l.used >= l.threshold))) {
      return { denied: 'New requests are paused. Ask the owner to review team limits.',
        log: [team,'Blocked request',endpoint,actor] }
    }
    const result = actions[action](input)
    run('UPDATE team_keys SET lastUsed=? WHERE id=?',now,grant.id)
    if (action === 'submit') {
      run('INSERT INTO team_usage VALUES(?,?,?,?,?,?)',result.id,team,member,grant.id,endpoint,now)
      for (const l of rules) if (l.used + 1 === l.threshold)
        audit(team,l.block ? 'Limit reached' : 'Alert triggered',l.period + ' · ' + l.threshold + ' · ' + l.target,actor)
    }
    if (action !== 'result') audit(team,action === 'submit' ? 'Submitted' : 'Cancelled',endpoint+' · '+result.id,actor)
    return result
  }
  // Reserve capacity, enqueue the job and attribute usage in one synchronous transaction.
  function write(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      if (result.denied) audit(...result.log)
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return {
    hasKey: secret => !!lookup(secret),
    manage: input => input.change === 'list' ? snapshot(input) : write(() => manage(input)),
    authorize(input, secret, actions) {
      const result = write(() => authorize(input, secret, actions))
      if (result.denied) throw Error(result.denied)
      return result
    },
  }
}

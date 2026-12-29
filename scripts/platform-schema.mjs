// Keep only protocol facts. No upstream prose, examples, defaults from sample accounts or UI assets.
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const source = 'https://fal.ai/docs/api-reference/platform-apis/openapi/v1.json'
const target = new URL('../runtime/control/platform-api.json', import.meta.url)
const file = process.argv.find(a => a.startsWith('--from='))
const schema = file
  ? JSON.parse(await readFile(file.slice(7), 'utf8'))
  : await fetch(source, { signal: AbortSignal.timeout(30000) }).then(r => r.json())
assert.equal(schema.servers[0].url, 'https://api.fal.ai/v1')
const operations = []
for (const [path, methods] of Object.entries(schema.paths)) {
  for (const [method, route] of Object.entries(methods)) {
    const statuses = Object.keys(route.responses).filter(n => n.startsWith('2'))
    assert.equal(statuses.length, 1)
    const [status] = statuses
    const type = Object.keys(route.responses[status].content ?? {})[0]
    const [content] = Object.entries(route.requestBody?.content ?? {})
    const {requires_auth, all_of = []} = route['x-fal-permissions']
    if (route.operationId === 'createApiKey')
      assert.match(route.description, /API keys cannot create keys/i, 'Review key creation permissions')
    operations.push({
      id: route.operationId, method: method.toUpperCase(), path, auth: requires_auth, scopes: all_of,
      deprecated: route.deprecated || undefined,
      params: (route.parameters ?? []).map(({name, in: place, required, schema}) =>
        ({name, place, required, schema})),
      ...(content && { input: content[0], body: content[1].schema, required: !!route.requestBody.required }),
      status: Number(status), type,
    })
  }
}
assert.equal(new Set(operations.map(x => x.id)).size, 90, 'Review new or removed operations before updating')
const fields = (key,value) => {
  if (key === 'description' && typeof value === 'string') return undefined
  if (['example', 'examples', 'title', '$comment'].includes(key) && !value?.type) return undefined
  return value
}
const json = '[\n' + operations.map(o => '  ' + JSON.stringify(o, fields)).join(',\n') + '\n]\n'
if (process.argv.includes('--check')) assert.deepEqual(JSON.parse(json),JSON.parse(await readFile(target, 'utf8')))
else await writeFile(target,json)
console.log(operations.length, 'platform operations from', source)

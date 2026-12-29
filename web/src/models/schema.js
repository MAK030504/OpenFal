import { Validator } from '@cfworker/json-schema'

const roots = new WeakMap()
// Resolve local JSON pointers only. Preserve recursive edges in the displayed schema.
export function readOperation(document, path) {
  function resolve(node, seen = new Set()) {
    if (node == null || typeof node !== 'object') return node
    if (Array.isArray(node)) return node.map((item) => resolve(item, seen))
    if (node.$ref && typeof node.$ref === 'string') {
      const { $ref, ...siblings } = node
      if (seen.has($ref)) return node
      if (!$ref.startsWith('#/')) throw Error('Unsupported external schema reference')
      let target = document
      for (const part of $ref.slice(2).split('/')) {
        const key = part.replaceAll('~1', '/').replaceAll('~0', '~')
        if (!target || !Object.hasOwn(target, key)) throw Error('Missing schema reference ' + $ref)
        target = target[key]
      }
      const next = new Set(seen).add($ref)
      return { ...resolve(target, next), ...resolve(siblings, next) }
    }
    const result = Object.fromEntries(Object.entries(node).map(([k, v]) => [k, resolve(v, seen)]))
    if (!Array.isArray(result.allOf)) return result
    const { allOf, ...rest } = result
    const parts = [...allOf, rest]
    const merged = Object.assign({}, ...parts)
    if (parts.some((p) => p.properties))
      merged.properties = Object.fromEntries(
        parts.flatMap((p) => Object.entries(p.properties || {})),
      )
    if (parts.some((p) => p.required))
      merged.required = [...new Set(parts.flatMap((p) => p.required || []))]
    return merged
  }
  const post = document?.paths?.[path]?.post
  const media = resolve(post?.requestBody)?.content?.['application/json']
  if (!media?.schema) throw Error('Missing JSON input schema for ' + path)
  // Queue APIs return an acknowledgement on POST and media from a separate GET.
  const result = document.paths[path + '/requests/{request_id}']?.get
  const responses = result?.responses?.[200]?.content?.['application/json']?.schema ? result.responses : post.responses || {}
  const success =
    responses[200] ?? Object.entries(responses).find(([code]) => /^2\d\d$/.test(code))?.[1]
  const output = resolve(success)?.content?.['application/json']?.schema
  const input = media.schema
  if (isObject(input)) roots.set(input, document)
  const examples = [
    media.example,
    ...Object.values(media.examples || {}).map((e) => e.value),
    input.example,
    ...(input.examples || []),
  ].filter(isObject)
  return { input, output, examples }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function fieldSpec(schema) {
  const choices = (schema.anyOf || schema.oneOf || []).filter((s) => s.type !== 'null')
  if (choices.length === 1) {
    const { anyOf, oneOf, ...rest } = schema
    return { ...choices[0], ...rest }
  }
  if (choices.length > 1) return { ...schema, type: 'json' }
  if (Array.isArray(schema.type)) {
    const types = schema.type.filter((t) => t !== 'null')
    return { ...schema, type: types.length === 1 ? types[0] : 'json' }
  }
  if (!schema.type && schema.properties) return { ...schema, type: 'object' }
  return schema
}

export function parseField(schema, value) {
  const spec = fieldSpec(schema)
  if (spec.enum) return spec.enum.find((option) => String(option) === value)
  if (spec.type === 'boolean') return value === 'true'
  if (['integer', 'number'].includes(spec.type)) return Number(value)
  if (['object', 'array', 'json'].includes(spec.type)) return JSON.parse(value)
  return value
}

// OpenAPI 3.0 uses nullable and boolean exclusive limits. Keep the original
// schema for controls and the API reference, and adapt only validation keywords.
const validators = new WeakMap()
function normalize(schema) {
  if (!isObject(schema)) return schema
  const out = { ...schema }
  for (const key of ['properties', 'patternProperties', 'definitions', '$defs'])
    if (schema[key]) out[key] = Object.fromEntries(Object.entries(schema[key]).map(([name, v]) => [name, normalize(v)]))
  for (const key of ['items', 'additionalProperties', 'not', 'if', 'then', 'else', 'contains', 'oneOf', 'anyOf', 'allOf'])
    if (schema[key]) out[key] = Array.isArray(schema[key]) ? schema[key].map(normalize) : normalize(schema[key])
  for (const name of ['minimum', 'maximum']) {
    const exclusive = 'exclusive' + name[0].toUpperCase() + name.slice(1)
    if (typeof out[exclusive] !== 'boolean') continue
    if (out[exclusive] && typeof out[name] === 'number') out[exclusive] = out[name]
    else delete out[exclusive]
  }
  if (out.nullable) {
    delete out.nullable
    return { anyOf: [out, { type: 'null' }] }
  }
  return out
}

function check(schema, data, key) {
  let validator = validators.get(schema)
  if (!validator) {
    const adapted = normalize(schema)
    const doc = roots.get(schema)
    // Resolve any recursive pointers left by the display adapter, without network access.
    if (doc?.components?.schemas && JSON.stringify(adapted).includes('"$ref"')) {
      adapted.components = { schemas: Object.fromEntries(
        Object.entries(doc.components.schemas).map(([name, spec]) => [name, normalize(spec)]),
      ) }
    }
    validator = new Validator(adapted)
    if (isObject(schema)) validators.set(schema, validator)
  }
  const { valid, errors } = validator.validate(data)
  if (valid) return
  const issue = errors.at(-1)
  const path = issue.instanceLocation.slice(2).replaceAll('/', '.') || key
  if (issue.keyword === 'required') throw Error('Required field: ' + (issue.error.match(/"(.+)"/)?.[1] || path))
  if (issue.keyword === 'enum') throw Error('Invalid option for ' + path)
  if (/minimum|maximum/i.test(issue.keyword)) throw Error(path + ' is out of range')
  throw Error(path + ' · ' + issue.error)
}

export function validateInput(schema, data) {
  if (!isObject(data)) throw Error('Provide a JSON input object')
  for (const name of schema.required || [])
    if (data[name] === '') throw Error('Required field: ' + name)
  check(schema, data, 'Input')
  return data
}

export function compatibleFields(schema, data) {
  return Object.fromEntries(
    Object.entries(data).filter(([key, value]) => {
      if (!Object.hasOwn(schema.properties || {}, key)) return false
      try {
        check(schema.properties[key], value, key)
        return true
      } catch {
        return false
      }
    }),
  )
}

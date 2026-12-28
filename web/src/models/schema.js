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

function check(schema, value, key) {
  if (
    value === null &&
    (schema.nullable ||
      schema.type === 'null' ||
      (schema.anyOf || schema.oneOf)?.some((option) => option.type === 'null') ||
      (Array.isArray(schema.type) && schema.type.includes('null')))
  )
    return
  const choices = schema.anyOf || schema.oneOf
  if (
    choices &&
    !choices.some((choice) => {
      try {
        check(choice, value, key)
        return true
      } catch {
        return false
      }
    })
  )
    throw Error(key + ' does not match any supported value')
  const { type, enum: allowed, minimum, maximum, items, properties, required } = fieldSpec(schema)
  if (allowed && !allowed.includes(value)) throw Error('Invalid option for ' + key)
  if (
    (type === 'integer' && !Number.isInteger(value)) ||
    (type === 'number' && !Number.isFinite(value)) ||
    (type === 'string' && typeof value !== 'string') ||
    (type === 'boolean' && typeof value !== 'boolean') ||
    (type === 'object' && !isObject(value)) ||
    (type === 'array' && !Array.isArray(value)) ||
    type === 'null'
  )
    throw Error(key + ' must be ' + type)
  if (typeof value === 'number' && (value < minimum || value > maximum))
    throw Error(key + ' is out of range')
  if (Array.isArray(value) && items)
    value.forEach((item, i) => check(items, item, key + '[' + i + ']'))
  if (isObject(value)) {
    for (const name of required || [])
      if (!Object.hasOwn(value, name) || value[name] == null || value[name] === '')
        throw Error('Required field: ' + name)
    for (const [name, child] of Object.entries(value)) {
      if (properties && Object.hasOwn(properties, name)) check(properties[name], child, name)
      else if (schema.additionalProperties === false) throw Error('Unknown field: ' + name)
    }
  }
}

export function validateInput(schema, data) {
  if (!isObject(data)) throw Error('Provide a JSON input object')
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

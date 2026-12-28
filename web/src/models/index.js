import { modelModules } from './contracts.js'
import { falCatalog, falSchema, falOperations, falReference } from './fal.js'

export function createModelModules(runner, overrides = {}) {
  return modelModules({
    catalog: falCatalog(),
    schema: falSchema(),
    operations: falOperations(runner),
    reference: falReference,
    ...overrides,
  })
}

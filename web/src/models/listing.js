// A task (for example, text-to-image) describes inputs and outputs. The
// provider's "kind" says whether an endpoint runs inference or trains a model.
export function usageKind(row) {
  if (row?.kind === 'archive') return 'Archived'
  if (row?.kind === 'training') return 'Training'
  if (row?.kind === 'inference') return 'Inference'
  return 'Unclassified'
}

export function usageNote(row) {
  switch (usageKind(row)) {
    case 'Inference':
      return ''
    case 'Training':
      return 'Training can create a new model. Review the training data and provider charges first.'
    case 'Archived':
      return 'Outside the active catalog. Check availability with the provider.'
    default:
      return 'The provider did not list a type. Check the inputs, outputs and charges before running.'
  }
}

// Include archived entries only when requested. A curated shelf already
// identifies its external links, so keep those when opening its full list.
export function visibleCatalog(rows, archived, collection) {
  return archived || collection ? rows : rows.filter((r) => r.kind !== 'archive')
}

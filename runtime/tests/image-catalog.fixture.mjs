// Match the official SDK envelopes at the fetch boundary.
export function imageCatalogResponse(url) {
  const { hostname, pathname, searchParams } = new URL(url)
  if (hostname === 'api.fal.ai' && pathname === '/v1/models') {
    const endpoint_id = searchParams.get('endpoint_id')
    const Input = { properties: {
      prompt: { type: 'string' }, ...(endpoint_id.endsWith('schnell') ? { num_images: {}, image_size: {} } : { image_url: {} }),
    } }
    const schema = { $ref: '#/components/schemas/Input' }
    const post = { requestBody: { content: { 'application/json': { schema } } } }
    return Response.json({ models: [{
      endpoint_id, metadata: { status: 'active', kind: 'inference' },
      openapi: { paths: { ['/' + endpoint_id]: { post } }, components: { schemas: { Input } } },
    }] })
  }
  if (hostname === 'api.replicate.com' && /^\/v1\/models\/black-forest-labs\/[^/]+$/.test(pathname)) {
    const name = pathname.split('/').pop()
    const Input = { properties: { prompt: {}, [name.endsWith('schnell') ? 'num_outputs' : 'input_image']: {} } }
    return Response.json({ owner: 'black-forest-labs', name, latest_version: { openapi_schema: { components: { schemas: { Input } } } } })
  }
  if (hostname === 'api.imagine.art' && pathname === '/v1/models') {
    const prompt = { name: 'prompt', kind: 'string', required: true }
    return Response.json({ status: 'success', data: [
      { id: 'imagineart-1.5', type: 'image', inputs: [prompt] },
      { id: 'imagineart-2.0-edit', type: 'image', inputs: [prompt, { name: 'image_urls', required: true, kind: 'array' }] },
    ] })
  }
}

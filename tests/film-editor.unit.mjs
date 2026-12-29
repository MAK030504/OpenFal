import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encode, openPhoto, sceneLines } from '../web/src/tools/clip.js'

test('film preview and export agree on the lines that become scenes', () => {
  assert.deepEqual(sceneLines('  Sunrise  \r\n\r\n Shoreline '), ['Sunrise', 'Shoreline'])
  assert.equal(sceneLines(('a'.repeat(160) + '\n').repeat(12)).length, 12)
  for (const script of ['\r\n ', 'a'.repeat(161), 'Take\n'.repeat(13)])
    assert.throws(() => sceneLines(script), /one to twelve/)
})

test('invalid scene counts and pictures fail before any encoding work', async () => {
  const photo = { type: 'image/png', size: 100 }
  await assert.rejects(encode({ script: 'First', files: [photo, photo] }), /at most one/)
  for (const file of [{ type: 'video/webm', size: 10 }, { ...photo, size: 8388609 }]) {
    await assert.rejects(openPhoto(file), /JPEG, PNG or WebP/)
    await assert.rejects(encode({ script: 'First', files: [file] }), /JPEG, PNG or WebP/)
  }
})
